import { AsyncStorage, createRuntimeBackendProxy } from "../platform/webStorage";
import type {
  EntityId,
  Expense,
  FeedCategory,
  FeedConsumptionLog,
  FeedInventoryMovement,
  FeedMovementType,
  FeedSupply,
  FeedUnit,
  Reminder,
  ReminderFrequency,
  WaterCareLog,
  WaterCareType,
} from "../models";
import type { DatabaseDriver } from "./driver";
import type { KeyValueStore } from "./flockRepository";
import { runMigrations } from "./migrations";
import { ExpoSqliteDriver } from "./sqliteDriver";

export interface CreateFeedSupplyInput {
  name: string;
  category: FeedCategory;
  quantity: number;
  unit: FeedUnit;
  lowStockThreshold?: number;
  costPerUnitCents?: number;
  initialPurchaseCostCents?: number;
  supplier?: string | null;
  notes?: string | null;
}

export interface UpdateFeedSupplyInput {
  name?: string;
  category?: FeedCategory;
  unit?: FeedUnit;
  lowStockThreshold?: number;
  costPerUnitCents?: number;
  notes?: string | null;
}

export interface RecordPurchaseInput {
  supplyId: EntityId;
  quantityAdded: number;
  totalCostCents: number;
  supplier?: string | null;
  occurredAt: string;
  notes?: string | null;
}

export interface RecordConsumptionInput {
  supplyId: EntityId;
  coopId?: EntityId | null;
  groupId?: EntityId | null;
  henId?: EntityId | null;
  quantityUsed: number;
  loggedAt: string;
  notes?: string | null;
}

export interface RecordAdjustmentInput {
  supplyId: EntityId;
  newQuantity: number;
  occurredAt: string;
  notes?: string | null;
}

export interface CreateWaterCareInput {
  coopId?: EntityId | null;
  careType: WaterCareType;
  loggedAt: string;
  loggedTime?: string | null;
  notes?: string | null;
}

export interface CreateCareReminderInput {
  title: string;
  category: "feeding" | "cleaning";
  dueAt: string;
  frequency: ReminderFrequency;
  notes?: string | null;
}

export class FeedValidationError extends Error {
  public readonly code:
    | "FEED_NAME_REQUIRED"
    | "FEED_QUANTITY_INVALID"
    | "FEED_COST_INVALID"
    | "FEED_INSUFFICIENT_STOCK"
    | "FEED_DATE_REQUIRED"
    | "CARE_TITLE_REQUIRED"
    | "NOT_FOUND";

  constructor(code: FeedValidationError["code"], message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

export function isLowFeedStock(supply: FeedSupply): boolean {
  if (supply.quantity <= 0) return true;
  return supply.lowStockThreshold > 0 && supply.quantity <= supply.lowStockThreshold;
}

export interface FeedRepository {
  listSupplies(): Promise<FeedSupply[]>;
  getSupplyById(id: EntityId): Promise<FeedSupply | null>;
  createSupply(input: CreateFeedSupplyInput): Promise<FeedSupply>;
  updateSupply(id: EntityId, input: UpdateFeedSupplyInput): Promise<FeedSupply>;
  deleteSupply(id: EntityId): Promise<void>;

  recordPurchase(input: RecordPurchaseInput): Promise<FeedInventoryMovement>;
  recordConsumption(input: RecordConsumptionInput): Promise<FeedConsumptionLog>;
  recordAdjustment(input: RecordAdjustmentInput): Promise<FeedInventoryMovement>;

  listConsumptionLogs(supplyId?: EntityId): Promise<FeedConsumptionLog[]>;
  listInventoryMovements(supplyId?: EntityId): Promise<FeedInventoryMovement[]>;
  listFeedExpenses(): Promise<Expense[]>;

  listWaterCareLogs(): Promise<WaterCareLog[]>;
  createWaterCareLog(input: CreateWaterCareInput): Promise<WaterCareLog>;
  deleteWaterCareLog(id: EntityId): Promise<void>;

  listCareReminders(): Promise<Reminder[]>;
  createCareReminder(input: CreateCareReminderInput): Promise<Reminder>;
  toggleCareReminder(id: EntityId, completed: boolean): Promise<void>;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export class SqliteFeedRepository implements FeedRepository {
  private driver: DatabaseDriver | null = null;

  constructor(driver?: DatabaseDriver) {
    if (driver) this.driver = driver;
  }

  private async ensureDriver(): Promise<DatabaseDriver> {
    if (!this.driver) {
      this.driver = await ExpoSqliteDriver.open("flock.db");
      await runMigrations(this.driver);
    }
    return this.driver;
  }

  private mapSupply(row: Record<string, unknown>): FeedSupply {
    return {
      id: String(row.id),
      name: String(row.name),
      category: String(row.category) as FeedCategory,
      quantity: Number(row.quantity),
      unit: String(row.unit) as FeedUnit,
      lowStockThreshold: Number(row.low_stock_threshold),
      costPerUnitCents: Number(row.cost_per_unit_cents),
      lastRestockedAt: row.last_restocked_at ? String(row.last_restocked_at) : null,
      notes: row.notes ? String(row.notes) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      deletedAt: row.deleted_at ? String(row.deleted_at) : null,
    };
  }

  async listSupplies(): Promise<FeedSupply[]> {
    const driver = await this.ensureDriver();
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      "SELECT * FROM feed_supplies WHERE deleted_at IS NULL ORDER BY name ASC"
    );
    return rows.map((r) => this.mapSupply(r));
  }

  async getSupplyById(id: EntityId): Promise<FeedSupply | null> {
    const driver = await this.ensureDriver();
    const row = await driver.getFirstAsync<Record<string, unknown>>(
      "SELECT * FROM feed_supplies WHERE id = ? AND deleted_at IS NULL",
      [id]
    );
    return row ? this.mapSupply(row) : null;
  }

  async createSupply(input: CreateFeedSupplyInput): Promise<FeedSupply> {
    const name = input.name.trim();
    if (!name) throw new FeedValidationError("FEED_NAME_REQUIRED");
    if (!Number.isFinite(input.quantity) || input.quantity < 0) {
      throw new FeedValidationError("FEED_QUANTITY_INVALID");
    }
    const costPerUnitCents = Math.max(0, Math.round(input.costPerUnitCents ?? 0));
    const initialCost = Math.max(0, Math.round(input.initialPurchaseCostCents ?? 0));

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const derivedUnitCost =
      costPerUnitCents > 0
        ? costPerUnitCents
        : input.quantity > 0 && initialCost > 0
          ? Math.round(initialCost / input.quantity)
          : 0;

    const supply: FeedSupply = {
      id: generateId("feed"),
      name,
      category: input.category,
      quantity: input.quantity,
      unit: input.unit,
      lowStockThreshold: Math.max(0, input.lowStockThreshold ?? 0),
      costPerUnitCents: derivedUnitCost,
      lastRestockedAt: input.quantity > 0 ? today : null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        `INSERT INTO feed_supplies
         (id, name, category, quantity, unit, low_stock_threshold, cost_per_unit_cents, last_restocked_at, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          supply.id,
          supply.name,
          supply.category,
          supply.quantity,
          supply.unit,
          supply.lowStockThreshold,
          supply.costPerUnitCents,
          supply.lastRestockedAt ?? null,
          supply.notes ?? null,
          supply.createdAt,
          supply.updatedAt,
        ]
      );

      if (supply.quantity > 0) {
        const movId = generateId("fmov");
        await driver.runAsync(
          `INSERT INTO feed_inventory_movements
           (id, supply_id, movement_type, quantity_delta, total_cost_cents, supplier, occurred_at, notes, created_at)
           VALUES (?, ?, 'purchase', ?, ?, ?, ?, ?, ?)`,
          [
            movId,
            supply.id,
            supply.quantity,
            initialCost,
            input.supplier?.trim() || null,
            today,
            supply.notes ?? null,
            now,
          ]
        );
        if (initialCost > 0) {
          await driver.runAsync(
            `INSERT OR IGNORE INTO expenses
             (id, category, title, amount_cents, incurred_at, supplier, source_movement_id, created_at, updated_at)
             VALUES (?, 'feed', ?, ?, ?, ?, ?, ?, ?)`,
            [
              generateId("exp"),
              supply.name,
              initialCost,
              today,
              input.supplier?.trim() || null,
              movId,
              now,
              now,
            ]
          );
        }
      }
    });

    return supply;
  }

  async updateSupply(id: EntityId, input: UpdateFeedSupplyInput): Promise<FeedSupply> {
    const current = await this.getSupplyById(id);
    if (!current) throw new FeedValidationError("NOT_FOUND");
    const name = input.name !== undefined ? input.name.trim() : current.name;
    if (!name) throw new FeedValidationError("FEED_NAME_REQUIRED");

    const updated: FeedSupply = {
      ...current,
      name,
      category: input.category ?? current.category,
      unit: input.unit ?? current.unit,
      lowStockThreshold:
        input.lowStockThreshold !== undefined
          ? Math.max(0, input.lowStockThreshold)
          : current.lowStockThreshold,
      costPerUnitCents:
        input.costPerUnitCents !== undefined
          ? Math.max(0, Math.round(input.costPerUnitCents))
          : current.costPerUnitCents,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: new Date().toISOString(),
    };

    const driver = await this.ensureDriver();
    await driver.runAsync(
      `UPDATE feed_supplies
       SET name = ?, category = ?, unit = ?, low_stock_threshold = ?, cost_per_unit_cents = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        updated.name,
        updated.category,
        updated.unit,
        updated.lowStockThreshold,
        updated.costPerUnitCents,
        updated.notes ?? null,
        updated.updatedAt,
        id,
      ]
    );
    return updated;
  }

  async deleteSupply(id: EntityId): Promise<void> {
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    await driver.runAsync(
      "UPDATE feed_supplies SET deleted_at = ?, updated_at = ? WHERE id = ?",
      [now, now, id]
    );
  }

  async recordPurchase(input: RecordPurchaseInput): Promise<FeedInventoryMovement> {
    if (!Number.isFinite(input.quantityAdded) || input.quantityAdded <= 0) {
      throw new FeedValidationError("FEED_QUANTITY_INVALID");
    }
    if (!Number.isFinite(input.totalCostCents) || input.totalCostCents < 0) {
      throw new FeedValidationError("FEED_COST_INVALID");
    }
    const occurredAt = input.occurredAt.trim();
    if (!occurredAt) throw new FeedValidationError("FEED_DATE_REQUIRED");

    const supply = await this.getSupplyById(input.supplyId);
    if (!supply) throw new FeedValidationError("NOT_FOUND");

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const totalCostCents = Math.round(input.totalCostCents);
    const nextQty = supply.quantity + input.quantityAdded;
    const nextUnitCost =
      totalCostCents > 0
        ? Math.round(totalCostCents / input.quantityAdded)
        : supply.costPerUnitCents;

    const movement: FeedInventoryMovement = {
      id: generateId("fmov"),
      supplyId: supply.id,
      movementType: "purchase",
      quantityDelta: input.quantityAdded,
      totalCostCents,
      supplier: input.supplier?.trim() || null,
      occurredAt,
      notes: input.notes?.trim() || null,
      createdAt: now,
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        `UPDATE feed_supplies
         SET quantity = ?, cost_per_unit_cents = ?, last_restocked_at = ?, updated_at = ?
         WHERE id = ?`,
        [nextQty, nextUnitCost, occurredAt, now, supply.id]
      );
      await driver.runAsync(
        `INSERT INTO feed_inventory_movements
         (id, supply_id, movement_type, quantity_delta, total_cost_cents, supplier, occurred_at, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          movement.id,
          movement.supplyId,
          movement.movementType,
          movement.quantityDelta,
          movement.totalCostCents,
          movement.supplier ?? null,
          movement.occurredAt,
          movement.notes ?? null,
          movement.createdAt,
        ]
      );
      if (totalCostCents > 0) {
        await driver.runAsync(
          `INSERT OR IGNORE INTO expenses
           (id, category, title, amount_cents, incurred_at, supplier, source_movement_id, created_at, updated_at)
           VALUES (?, 'feed', ?, ?, ?, ?, ?, ?, ?)`,
          [
            generateId("exp"),
            supply.name,
            totalCostCents,
            occurredAt,
            movement.supplier ?? null,
            movement.id,
            now,
            now,
          ]
        );
      }
    });

    return movement;
  }

  async recordConsumption(input: RecordConsumptionInput): Promise<FeedConsumptionLog> {
    if (!Number.isFinite(input.quantityUsed) || input.quantityUsed <= 0) {
      throw new FeedValidationError("FEED_QUANTITY_INVALID");
    }
    const loggedAt = input.loggedAt.trim();
    if (!loggedAt) throw new FeedValidationError("FEED_DATE_REQUIRED");

    const supply = await this.getSupplyById(input.supplyId);
    if (!supply) throw new FeedValidationError("NOT_FOUND");
    if (input.quantityUsed > supply.quantity) {
      throw new FeedValidationError("FEED_INSUFFICIENT_STOCK");
    }

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const estimatedCostCents = Math.round(input.quantityUsed * supply.costPerUnitCents);

    const log: FeedConsumptionLog = {
      id: generateId("fcon"),
      supplyId: supply.id,
      coopId: input.coopId ?? null,
      groupId: input.groupId ?? null,
      henId: input.henId ?? null,
      quantityUsed: input.quantityUsed,
      estimatedCostCents,
      loggedAt,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        "UPDATE feed_supplies SET quantity = ?, updated_at = ? WHERE id = ?",
        [Math.max(0, supply.quantity - input.quantityUsed), now, supply.id]
      );
      await driver.runAsync(
        `INSERT INTO feed_consumption_logs
         (id, supply_id, coop_id, group_id, hen_id, quantity_used, estimated_cost_cents, logged_at, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          log.id,
          log.supplyId,
          log.coopId ?? null,
          log.groupId ?? null,
          log.henId ?? null,
          log.quantityUsed,
          log.estimatedCostCents,
          log.loggedAt,
          log.notes ?? null,
          log.createdAt,
          log.updatedAt,
        ]
      );
      await driver.runAsync(
        `INSERT INTO feed_inventory_movements
         (id, supply_id, movement_type, quantity_delta, total_cost_cents, occurred_at, notes, created_at)
         VALUES (?, ?, 'consumption', ?, ?, ?, ?, ?)`,
        [
          generateId("fmov"),
          supply.id,
          -input.quantityUsed,
          estimatedCostCents,
          loggedAt,
          log.notes ?? null,
          now,
        ]
      );
    });

    return log;
  }

  async recordAdjustment(input: RecordAdjustmentInput): Promise<FeedInventoryMovement> {
    if (!Number.isFinite(input.newQuantity) || input.newQuantity < 0) {
      throw new FeedValidationError("FEED_QUANTITY_INVALID");
    }
    const occurredAt = input.occurredAt.trim();
    if (!occurredAt) throw new FeedValidationError("FEED_DATE_REQUIRED");

    const supply = await this.getSupplyById(input.supplyId);
    if (!supply) throw new FeedValidationError("NOT_FOUND");

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const delta = input.newQuantity - supply.quantity;
    const movement: FeedInventoryMovement = {
      id: generateId("fmov"),
      supplyId: supply.id,
      movementType: "adjustment",
      quantityDelta: delta,
      totalCostCents: 0,
      supplier: null,
      occurredAt,
      notes: input.notes?.trim() || null,
      createdAt: now,
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        "UPDATE feed_supplies SET quantity = ?, updated_at = ? WHERE id = ?",
        [input.newQuantity, now, supply.id]
      );
      await driver.runAsync(
        `INSERT INTO feed_inventory_movements
         (id, supply_id, movement_type, quantity_delta, total_cost_cents, occurred_at, notes, created_at)
         VALUES (?, ?, 'adjustment', ?, 0, ?, ?, ?)`,
        [
          movement.id,
          movement.supplyId,
          movement.quantityDelta,
          movement.occurredAt,
          movement.notes ?? null,
          movement.createdAt,
        ]
      );
    });

    return movement;
  }

  async listConsumptionLogs(supplyId?: EntityId): Promise<FeedConsumptionLog[]> {
    const driver = await this.ensureDriver();
    const sql = supplyId
      ? "SELECT * FROM feed_consumption_logs WHERE deleted_at IS NULL AND supply_id = ? ORDER BY logged_at DESC, created_at DESC"
      : "SELECT * FROM feed_consumption_logs WHERE deleted_at IS NULL ORDER BY logged_at DESC, created_at DESC LIMIT 60";
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      sql,
      supplyId ? [supplyId] : []
    );
    return rows.map((r) => ({
      id: String(r.id),
      supplyId: String(r.supply_id),
      coopId: r.coop_id ? String(r.coop_id) : null,
      groupId: r.group_id ? String(r.group_id) : null,
      henId: r.hen_id ? String(r.hen_id) : null,
      quantityUsed: Number(r.quantity_used),
      estimatedCostCents: Number(r.estimated_cost_cents ?? 0),
      loggedAt: String(r.logged_at),
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      deletedAt: r.deleted_at ? String(r.deleted_at) : null,
    }));
  }

  async listInventoryMovements(supplyId?: EntityId): Promise<FeedInventoryMovement[]> {
    const driver = await this.ensureDriver();
    const sql = supplyId
      ? "SELECT * FROM feed_inventory_movements WHERE supply_id = ? ORDER BY occurred_at DESC, created_at DESC"
      : "SELECT * FROM feed_inventory_movements ORDER BY occurred_at DESC, created_at DESC LIMIT 60";
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      sql,
      supplyId ? [supplyId] : []
    );
    return rows.map((r) => ({
      id: String(r.id),
      supplyId: String(r.supply_id),
      movementType: String(r.movement_type) as FeedMovementType,
      quantityDelta: Number(r.quantity_delta),
      totalCostCents: Number(r.total_cost_cents ?? 0),
      supplier: r.supplier ? String(r.supplier) : null,
      occurredAt: String(r.occurred_at),
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
    }));
  }

  async listFeedExpenses(): Promise<Expense[]> {
    const driver = await this.ensureDriver();
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      "SELECT * FROM expenses WHERE deleted_at IS NULL AND category = 'feed' AND id NOT LIKE 'demo-%' ORDER BY incurred_at DESC"
    );
    return rows.map((r) => ({
      id: String(r.id),
      category: "feed",
      title: String(r.title),
      amountCents: Number(r.amount_cents),
      incurredAt: String(r.incurred_at),
      supplier: r.supplier ? String(r.supplier) : null,
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      deletedAt: r.deleted_at ? String(r.deleted_at) : null,
    }));
  }

  async listWaterCareLogs(): Promise<WaterCareLog[]> {
    const driver = await this.ensureDriver();
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      "SELECT * FROM water_care_logs ORDER BY logged_at DESC, created_at DESC LIMIT 60"
    );
    return rows.map((r) => ({
      id: String(r.id),
      coopId: r.coop_id ? String(r.coop_id) : null,
      careType: String(r.care_type) as WaterCareType,
      loggedAt: String(r.logged_at),
      loggedTime: r.logged_time ? String(r.logged_time) : null,
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
    }));
  }

  async createWaterCareLog(input: CreateWaterCareInput): Promise<WaterCareLog> {
    const loggedAt = input.loggedAt.trim();
    if (!loggedAt) throw new FeedValidationError("FEED_DATE_REQUIRED");
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const log: WaterCareLog = {
      id: generateId("wcare"),
      coopId: input.coopId ?? null,
      careType: input.careType,
      loggedAt,
      loggedTime: input.loggedTime?.trim() || now.slice(11, 16),
      notes: input.notes?.trim() || null,
      createdAt: now,
    };
    await driver.runAsync(
      `INSERT INTO water_care_logs (id, coop_id, care_type, logged_at, logged_time, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        log.id,
        log.coopId ?? null,
        log.careType,
        log.loggedAt,
        log.loggedTime ?? null,
        log.notes ?? null,
        log.createdAt,
      ]
    );
    return log;
  }

  async deleteWaterCareLog(id: EntityId): Promise<void> {
    const driver = await this.ensureDriver();
    await driver.runAsync("DELETE FROM water_care_logs WHERE id = ?", [id]);
  }

  async listCareReminders(): Promise<Reminder[]> {
    const driver = await this.ensureDriver();
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      "SELECT * FROM reminders WHERE deleted_at IS NULL AND category IN ('feeding', 'cleaning') AND id NOT LIKE 'demo-%' ORDER BY due_at ASC"
    );
    return rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      category: String(r.category) as "feeding" | "cleaning",
      dueAt: String(r.due_at),
      dueTime: r.due_time ? String(r.due_time) : null,
      frequency: String(r.frequency) as ReminderFrequency,
      customIntervalDays:
        r.custom_interval_days !== null && r.custom_interval_days !== undefined
          ? Number(r.custom_interval_days)
          : null,
      targetType: r.target_type ? (String(r.target_type) as Reminder["targetType"]) : null,
      targetId: r.target_id ? String(r.target_id) : null,
      notificationId: r.notification_id ? String(r.notification_id) : null,
      isCompleted: Number(r.is_completed) === 1,
      isCancelled: Number(r.is_cancelled ?? 0) === 1,
      completedAt: r.completed_at ? String(r.completed_at) : null,
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      deletedAt: r.deleted_at ? String(r.deleted_at) : null,
    }));
  }

  async createCareReminder(input: CreateCareReminderInput): Promise<Reminder> {
    const title = input.title.trim();
    if (!title) throw new FeedValidationError("CARE_TITLE_REQUIRED");
    const dueAt = input.dueAt.trim();
    if (!dueAt) throw new FeedValidationError("FEED_DATE_REQUIRED");

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const rem: Reminder = {
      id: generateId("rem"),
      title,
      category: input.category,
      dueAt,
      frequency: input.frequency,
      isCompleted: false,
      completedAt: null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
    };

    await driver.runAsync(
      `INSERT INTO reminders (id, title, category, due_at, frequency, is_completed, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`,
      [rem.id, rem.title, rem.category, rem.dueAt, rem.frequency, rem.notes ?? null, now, now]
    );
    return rem;
  }

  async toggleCareReminder(id: EntityId, completed: boolean): Promise<void> {
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    await driver.runAsync(
      "UPDATE reminders SET is_completed = ?, completed_at = ?, updated_at = ? WHERE id = ?",
      [completed ? 1 : 0, completed ? now : null, now, id]
    );
  }
}

interface StoredExpenseWithRef extends Expense {
  sourceMovementId?: string | null;
}

interface StoredFeedState {
  supplies: FeedSupply[];
  consumptionLogs: FeedConsumptionLog[];
  movements: FeedInventoryMovement[];
  expenses: StoredExpenseWithRef[];
  waterCareLogs: WaterCareLog[];
  reminders: Reminder[];
}

const WEB_FEED_KEY = "flock:feed:v5";

export class KeyValueFeedRepository implements FeedRepository {
  private store: KeyValueStore;

  constructor(store: KeyValueStore = AsyncStorage) {
    this.store = store;
  }

  private async readState(): Promise<StoredFeedState> {
    const raw = await this.store.getItem(WEB_FEED_KEY);
    if (!raw) {
      return {
        supplies: [],
        consumptionLogs: [],
        movements: [],
        expenses: [],
        waterCareLogs: [],
        reminders: [],
      };
    }
    try {
      const parsed = JSON.parse(raw) as Partial<StoredFeedState>;
      return {
        supplies: parsed.supplies ?? [],
        consumptionLogs: parsed.consumptionLogs ?? [],
        movements: parsed.movements ?? [],
        expenses: parsed.expenses ?? [],
        waterCareLogs: parsed.waterCareLogs ?? [],
        reminders: parsed.reminders ?? [],
      };
    } catch {
      return {
        supplies: [],
        consumptionLogs: [],
        movements: [],
        expenses: [],
        waterCareLogs: [],
        reminders: [],
      };
    }
  }

  private async writeState(state: StoredFeedState): Promise<void> {
    await this.store.setItem(WEB_FEED_KEY, JSON.stringify(state));
  }

  private addExpenseOnce(
    state: StoredFeedState,
    movementId: string,
    title: string,
    amountCents: number,
    incurredAt: string,
    supplier?: string | null
  ) {
    if (amountCents <= 0) return;
    if (state.expenses.some((e) => e.sourceMovementId === movementId)) return;
    const now = new Date().toISOString();
    state.expenses.unshift({
      id: generateId("exp"),
      category: "feed",
      title,
      amountCents,
      incurredAt,
      supplier: supplier ?? null,
      notes: null,
      sourceMovementId: movementId,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
  }

  async listSupplies(): Promise<FeedSupply[]> {
    const state = await this.readState();
    return state.supplies
      .filter((s) => !s.deletedAt)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async getSupplyById(id: EntityId): Promise<FeedSupply | null> {
    const state = await this.readState();
    return state.supplies.find((s) => s.id === id && !s.deletedAt) ?? null;
  }

  async createSupply(input: CreateFeedSupplyInput): Promise<FeedSupply> {
    const name = input.name.trim();
    if (!name) throw new FeedValidationError("FEED_NAME_REQUIRED");
    if (!Number.isFinite(input.quantity) || input.quantity < 0) {
      throw new FeedValidationError("FEED_QUANTITY_INVALID");
    }

    const state = await this.readState();
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const costPerUnitCents = Math.max(0, Math.round(input.costPerUnitCents ?? 0));
    const initialCost = Math.max(0, Math.round(input.initialPurchaseCostCents ?? 0));
    const derivedUnitCost =
      costPerUnitCents > 0
        ? costPerUnitCents
        : input.quantity > 0 && initialCost > 0
          ? Math.round(initialCost / input.quantity)
          : 0;

    const supply: FeedSupply = {
      id: generateId("feed"),
      name,
      category: input.category,
      quantity: input.quantity,
      unit: input.unit,
      lowStockThreshold: Math.max(0, input.lowStockThreshold ?? 0),
      costPerUnitCents: derivedUnitCost,
      lastRestockedAt: input.quantity > 0 ? today : null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.supplies.push(supply);

    if (supply.quantity > 0) {
      const movId = generateId("fmov");
      state.movements.unshift({
        id: movId,
        supplyId: supply.id,
        movementType: "purchase",
        quantityDelta: supply.quantity,
        totalCostCents: initialCost,
        supplier: input.supplier?.trim() || null,
        occurredAt: today,
        notes: supply.notes ?? null,
        createdAt: now,
      });
      this.addExpenseOnce(
        state,
        movId,
        supply.name,
        initialCost,
        today,
        input.supplier?.trim() || null
      );
    }

    await this.writeState(state);
    return supply;
  }

  async updateSupply(id: EntityId, input: UpdateFeedSupplyInput): Promise<FeedSupply> {
    const state = await this.readState();
    const idx = state.supplies.findIndex((s) => s.id === id && !s.deletedAt);
    if (idx === -1) throw new FeedValidationError("NOT_FOUND");
    const current = state.supplies[idx];
    const name = input.name !== undefined ? input.name.trim() : current.name;
    if (!name) throw new FeedValidationError("FEED_NAME_REQUIRED");

    const updated: FeedSupply = {
      ...current,
      name,
      category: input.category ?? current.category,
      unit: input.unit ?? current.unit,
      lowStockThreshold:
        input.lowStockThreshold !== undefined
          ? Math.max(0, input.lowStockThreshold)
          : current.lowStockThreshold,
      costPerUnitCents:
        input.costPerUnitCents !== undefined
          ? Math.max(0, Math.round(input.costPerUnitCents))
          : current.costPerUnitCents,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: new Date().toISOString(),
    };
    state.supplies[idx] = updated;
    await this.writeState(state);
    return updated;
  }

  async deleteSupply(id: EntityId): Promise<void> {
    const state = await this.readState();
    const idx = state.supplies.findIndex((s) => s.id === id && !s.deletedAt);
    if (idx === -1) return;
    const now = new Date().toISOString();
    state.supplies[idx] = { ...state.supplies[idx], deletedAt: now, updatedAt: now };
    await this.writeState(state);
  }

  async recordPurchase(input: RecordPurchaseInput): Promise<FeedInventoryMovement> {
    if (!Number.isFinite(input.quantityAdded) || input.quantityAdded <= 0) {
      throw new FeedValidationError("FEED_QUANTITY_INVALID");
    }
    if (!Number.isFinite(input.totalCostCents) || input.totalCostCents < 0) {
      throw new FeedValidationError("FEED_COST_INVALID");
    }
    const occurredAt = input.occurredAt.trim();
    if (!occurredAt) throw new FeedValidationError("FEED_DATE_REQUIRED");

    const state = await this.readState();
    const idx = state.supplies.findIndex((s) => s.id === input.supplyId && !s.deletedAt);
    if (idx === -1) throw new FeedValidationError("NOT_FOUND");

    const supply = state.supplies[idx];
    const now = new Date().toISOString();
    const totalCostCents = Math.round(input.totalCostCents);
    const nextUnitCost =
      totalCostCents > 0
        ? Math.round(totalCostCents / input.quantityAdded)
        : supply.costPerUnitCents;

    state.supplies[idx] = {
      ...supply,
      quantity: supply.quantity + input.quantityAdded,
      costPerUnitCents: nextUnitCost,
      lastRestockedAt: occurredAt,
      updatedAt: now,
    };

    const movement: FeedInventoryMovement = {
      id: generateId("fmov"),
      supplyId: supply.id,
      movementType: "purchase",
      quantityDelta: input.quantityAdded,
      totalCostCents,
      supplier: input.supplier?.trim() || null,
      occurredAt,
      notes: input.notes?.trim() || null,
      createdAt: now,
    };
    state.movements.unshift(movement);
    this.addExpenseOnce(
      state,
      movement.id,
      supply.name,
      totalCostCents,
      occurredAt,
      movement.supplier
    );
    await this.writeState(state);
    return movement;
  }

  async recordConsumption(input: RecordConsumptionInput): Promise<FeedConsumptionLog> {
    if (!Number.isFinite(input.quantityUsed) || input.quantityUsed <= 0) {
      throw new FeedValidationError("FEED_QUANTITY_INVALID");
    }
    const loggedAt = input.loggedAt.trim();
    if (!loggedAt) throw new FeedValidationError("FEED_DATE_REQUIRED");

    const state = await this.readState();
    const idx = state.supplies.findIndex((s) => s.id === input.supplyId && !s.deletedAt);
    if (idx === -1) throw new FeedValidationError("NOT_FOUND");
    const supply = state.supplies[idx];
    if (input.quantityUsed > supply.quantity) {
      throw new FeedValidationError("FEED_INSUFFICIENT_STOCK");
    }

    const now = new Date().toISOString();
    const estimatedCostCents = Math.round(input.quantityUsed * supply.costPerUnitCents);

    state.supplies[idx] = {
      ...supply,
      quantity: Math.max(0, supply.quantity - input.quantityUsed),
      updatedAt: now,
    };

    const log: FeedConsumptionLog = {
      id: generateId("fcon"),
      supplyId: supply.id,
      coopId: input.coopId ?? null,
      groupId: input.groupId ?? null,
      henId: input.henId ?? null,
      quantityUsed: input.quantityUsed,
      estimatedCostCents,
      loggedAt,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.consumptionLogs.unshift(log);
    state.movements.unshift({
      id: generateId("fmov"),
      supplyId: supply.id,
      movementType: "consumption",
      quantityDelta: -input.quantityUsed,
      totalCostCents: estimatedCostCents,
      supplier: null,
      occurredAt: loggedAt,
      notes: log.notes ?? null,
      createdAt: now,
    });

    await this.writeState(state);
    return log;
  }

  async recordAdjustment(input: RecordAdjustmentInput): Promise<FeedInventoryMovement> {
    if (!Number.isFinite(input.newQuantity) || input.newQuantity < 0) {
      throw new FeedValidationError("FEED_QUANTITY_INVALID");
    }
    const occurredAt = input.occurredAt.trim();
    if (!occurredAt) throw new FeedValidationError("FEED_DATE_REQUIRED");

    const state = await this.readState();
    const idx = state.supplies.findIndex((s) => s.id === input.supplyId && !s.deletedAt);
    if (idx === -1) throw new FeedValidationError("NOT_FOUND");

    const supply = state.supplies[idx];
    const now = new Date().toISOString();
    const delta = input.newQuantity - supply.quantity;
    state.supplies[idx] = { ...supply, quantity: input.newQuantity, updatedAt: now };

    const movement: FeedInventoryMovement = {
      id: generateId("fmov"),
      supplyId: supply.id,
      movementType: "adjustment",
      quantityDelta: delta,
      totalCostCents: 0,
      supplier: null,
      occurredAt,
      notes: input.notes?.trim() || null,
      createdAt: now,
    };
    state.movements.unshift(movement);
    await this.writeState(state);
    return movement;
  }

  async listConsumptionLogs(supplyId?: EntityId): Promise<FeedConsumptionLog[]> {
    const state = await this.readState();
    return state.consumptionLogs.filter(
      (c) => !c.deletedAt && (!supplyId || c.supplyId === supplyId)
    );
  }

  async listInventoryMovements(supplyId?: EntityId): Promise<FeedInventoryMovement[]> {
    const state = await this.readState();
    return supplyId
      ? state.movements.filter((m) => m.supplyId === supplyId)
      : state.movements;
  }

  async listFeedExpenses(): Promise<Expense[]> {
    const state = await this.readState();
    return state.expenses.filter((e) => !e.deletedAt);
  }

  async listWaterCareLogs(): Promise<WaterCareLog[]> {
    const state = await this.readState();
    return state.waterCareLogs;
  }

  async createWaterCareLog(input: CreateWaterCareInput): Promise<WaterCareLog> {
    const loggedAt = input.loggedAt.trim();
    if (!loggedAt) throw new FeedValidationError("FEED_DATE_REQUIRED");
    const state = await this.readState();
    const now = new Date().toISOString();
    const log: WaterCareLog = {
      id: generateId("wcare"),
      coopId: input.coopId ?? null,
      careType: input.careType,
      loggedAt,
      loggedTime: input.loggedTime?.trim() || now.slice(11, 16),
      notes: input.notes?.trim() || null,
      createdAt: now,
    };
    state.waterCareLogs.unshift(log);
    await this.writeState(state);
    return log;
  }

  async deleteWaterCareLog(id: EntityId): Promise<void> {
    const state = await this.readState();
    state.waterCareLogs = state.waterCareLogs.filter((w) => w.id !== id);
    await this.writeState(state);
  }

  async listCareReminders(): Promise<Reminder[]> {
    const state = await this.readState();
    return state.reminders
      .filter((r) => !r.deletedAt)
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  }

  async createCareReminder(input: CreateCareReminderInput): Promise<Reminder> {
    const title = input.title.trim();
    if (!title) throw new FeedValidationError("CARE_TITLE_REQUIRED");
    const dueAt = input.dueAt.trim();
    if (!dueAt) throw new FeedValidationError("FEED_DATE_REQUIRED");

    const state = await this.readState();
    const now = new Date().toISOString();
    const rem: Reminder = {
      id: generateId("rem"),
      title,
      category: input.category,
      dueAt,
      frequency: input.frequency,
      isCompleted: false,
      completedAt: null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
    };
    state.reminders.push(rem);
    await this.writeState(state);
    return rem;
  }

  async toggleCareReminder(id: EntityId, completed: boolean): Promise<void> {
    const state = await this.readState();
    const idx = state.reminders.findIndex((r) => r.id === id);
    if (idx === -1) return;
    const now = new Date().toISOString();
    state.reminders[idx] = {
      ...state.reminders[idx],
      isCompleted: completed,
      completedAt: completed ? now : null,
      updatedAt: now,
    };
    await this.writeState(state);
  }
}

export const feedRepository: FeedRepository = createRuntimeBackendProxy<FeedRepository>(
  () => new KeyValueFeedRepository(),
  () => new SqliteFeedRepository()
);
