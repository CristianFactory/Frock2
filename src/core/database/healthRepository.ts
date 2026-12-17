import { AsyncStorage, createRuntimeBackendProxy } from "../platform/webStorage";
import type {
  EntityId,
  HealthAlertsSummary,
  HealthRecord,
  HealthRecordStatus,
  HealthRecordType,
  HealthSeverity,
  HealthTargetType,
  MedicineKitItem,
  MedicineUnit,
  MedicineUsageLog,
  Reminder,
} from "../models";
import type { DatabaseDriver } from "./driver";
import { isoDateOffset } from "./eggRepository";
import type { KeyValueStore } from "./flockRepository";
import { runMigrations } from "./migrations";
import { ExpoSqliteDriver } from "./sqliteDriver";

export interface CreateHealthRecordInput {
  targetType: HealthTargetType;
  targetId: EntityId;
  type: HealthRecordType;
  title: string;
  symptoms?: string | null;
  severity: HealthSeverity;
  medication?: string | null;
  dosage?: string | null;
  status: HealthRecordStatus;
  recordedAt: string;
  startDate?: string | null;
  endDate?: string | null;
  nextDueAt?: string | null;
  notes?: string | null;
  createReminder?: boolean;
}

export interface UpdateHealthRecordInput {
  targetType?: HealthTargetType;
  targetId?: EntityId;
  type?: HealthRecordType;
  title?: string;
  symptoms?: string | null;
  severity?: HealthSeverity;
  medication?: string | null;
  dosage?: string | null;
  status?: HealthRecordStatus;
  recordedAt?: string;
  startDate?: string | null;
  endDate?: string | null;
  nextDueAt?: string | null;
  notes?: string | null;
}

export interface CreateMedicineItemInput {
  name: string;
  quantity: number;
  unit: MedicineUnit;
  lowStockThreshold?: number;
  expiresAt?: string | null;
  notes?: string | null;
}

export interface UpdateMedicineItemInput {
  name?: string;
  quantity?: number;
  unit?: MedicineUnit;
  lowStockThreshold?: number;
  expiresAt?: string | null;
  notes?: string | null;
}

export class HealthValidationError extends Error {
  public readonly code:
    | "HEALTH_TITLE_REQUIRED"
    | "HEALTH_TARGET_REQUIRED"
    | "HEALTH_DATE_REQUIRED"
    | "KIT_NAME_REQUIRED"
    | "KIT_QUANTITY_INVALID"
    | "KIT_INSUFFICIENT_STOCK"
    | "NOT_FOUND";

  constructor(code: HealthValidationError["code"], message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

export type KitItemAlertType =
  | "expired"
  | "expiring_soon"
  | "out_of_stock"
  | "low_stock";

export function getKitItemAlert(
  item: MedicineKitItem,
  referenceDate = new Date()
): KitItemAlertType | null {
  const today = isoDateOffset(0, referenceDate);
  const soon = isoDateOffset(30, referenceDate);

  if (item.expiresAt) {
    if (item.expiresAt < today) return "expired";
    if (item.expiresAt <= soon) return "expiring_soon";
  }
  if (item.quantity <= 0) return "out_of_stock";
  if (item.lowStockThreshold > 0 && item.quantity <= item.lowStockThreshold) {
    return "low_stock";
  }
  return null;
}

export function computeHealthAlerts(
  records: HealthRecord[],
  kitItems: MedicineKitItem[],
  referenceDate = new Date()
): HealthAlertsSummary {
  const active = records.filter((r) => !r.deletedAt);
  const soonEnd = isoDateOffset(3, referenceDate);
  const preventionHorizon = isoDateOffset(14, referenceDate);

  const activeIssues = active.filter(
    (r) =>
      (r.type === "illness" || r.type === "injury" || r.type === "checkup") &&
      r.status !== "resolved"
  );

  const activeTreatments = active.filter(
    (r) => r.type === "treatment" && r.status !== "resolved"
  );

  const endingSoonTreatmentsCount = activeTreatments.filter(
    (r) => r.endDate && r.endDate <= soonEnd
  ).length;

  const upcomingPreventions = active.filter(
    (r) =>
      (r.type === "vaccination" ||
        r.type === "deworming" ||
        r.type === "prevention") &&
      r.status !== "resolved" &&
      Boolean(r.nextDueAt) &&
      (r.nextDueAt as string) <= preventionHorizon
  );

  const kitAlertsCount = kitItems.filter(
    (item) => !item.deletedAt && getKitItemAlert(item, referenceDate) !== null
  ).length;

  return {
    activeIssuesCount: activeIssues.length,
    activeTreatmentsCount: activeTreatments.length,
    endingSoonTreatmentsCount,
    upcomingPreventionCount: upcomingPreventions.length,
    kitAlertsCount,
    activeIssues,
    activeTreatments,
    upcomingPreventions,
  };
}

export interface HealthRepository {
  listRecords(options?: {
    targetType?: HealthTargetType;
    targetId?: EntityId;
    type?: HealthRecordType;
    status?: HealthRecordStatus;
  }): Promise<HealthRecord[]>;
  getRecordById(id: EntityId): Promise<HealthRecord | null>;
  createRecord(input: CreateHealthRecordInput): Promise<HealthRecord>;
  updateRecord(id: EntityId, input: UpdateHealthRecordInput): Promise<HealthRecord>;
  deleteRecord(id: EntityId): Promise<void>;

  listMedicineItems(): Promise<MedicineKitItem[]>;
  getMedicineItemById(id: EntityId): Promise<MedicineKitItem | null>;
  createMedicineItem(input: CreateMedicineItemInput): Promise<MedicineKitItem>;
  updateMedicineItem(
    id: EntityId,
    input: UpdateMedicineItemInput
  ): Promise<MedicineKitItem>;
  deleteMedicineItem(id: EntityId): Promise<void>;
  recordMedicineUsage(
    itemId: EntityId,
    quantityUsed: number,
    usedAt: string,
    healthRecordId?: EntityId | null,
    notes?: string | null
  ): Promise<MedicineUsageLog>;
  listMedicineUsage(itemId?: EntityId): Promise<MedicineUsageLog[]>;

  listHealthReminders(): Promise<Reminder[]>;
  toggleReminderCompleted(id: EntityId, completed: boolean): Promise<void>;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export class SqliteHealthRepository implements HealthRepository {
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

  private mapRecord(row: Record<string, unknown>): HealthRecord {
    return {
      id: String(row.id),
      targetType: String(row.target_type) as HealthTargetType,
      targetId: String(row.target_id),
      type: String(row.type) as HealthRecordType,
      title: String(row.title),
      symptoms: row.symptoms ? String(row.symptoms) : null,
      severity: (row.severity ? String(row.severity) : "medium") as HealthSeverity,
      medication: row.medication ? String(row.medication) : null,
      dosage: row.dosage ? String(row.dosage) : null,
      withdrawalDays:
        row.withdrawal_days !== null && row.withdrawal_days !== undefined
          ? Number(row.withdrawal_days)
          : null,
      status: String(row.status) as HealthRecordStatus,
      recordedAt: String(row.recorded_at),
      startDate: row.start_date ? String(row.start_date) : null,
      endDate: row.end_date ? String(row.end_date) : null,
      nextDueAt: row.next_due_at ? String(row.next_due_at) : null,
      notes: row.notes ? String(row.notes) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      deletedAt: row.deleted_at ? String(row.deleted_at) : null,
    };
  }

  private mapKitItem(row: Record<string, unknown>): MedicineKitItem {
    return {
      id: String(row.id),
      name: String(row.name),
      quantity: Number(row.quantity),
      unit: String(row.unit) as MedicineUnit,
      lowStockThreshold: Number(row.low_stock_threshold),
      expiresAt: row.expires_at ? String(row.expires_at) : null,
      notes: row.notes ? String(row.notes) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      deletedAt: row.deleted_at ? String(row.deleted_at) : null,
    };
  }

  async listRecords(options?: {
    targetType?: HealthTargetType;
    targetId?: EntityId;
    type?: HealthRecordType;
    status?: HealthRecordStatus;
  }): Promise<HealthRecord[]> {
    const driver = await this.ensureDriver();
    const conditions = ["deleted_at IS NULL", "id NOT LIKE 'demo-%'"];
    const params: string[] = [];

    if (options?.targetType) {
      conditions.push("target_type = ?");
      params.push(options.targetType);
    }
    if (options?.targetId) {
      conditions.push("target_id = ?");
      params.push(options.targetId);
    }
    if (options?.type) {
      conditions.push("type = ?");
      params.push(options.type);
    }
    if (options?.status) {
      conditions.push("status = ?");
      params.push(options.status);
    }

    const rows = await driver.getAllAsync<Record<string, unknown>>(
      `SELECT * FROM health_records WHERE ${conditions.join(" AND ")}
       ORDER BY recorded_at DESC, created_at DESC`,
      params
    );
    return rows.map((r) => this.mapRecord(r));
  }

  async getRecordById(id: EntityId): Promise<HealthRecord | null> {
    const driver = await this.ensureDriver();
    const row = await driver.getFirstAsync<Record<string, unknown>>(
      "SELECT * FROM health_records WHERE id = ? AND deleted_at IS NULL",
      [id]
    );
    return row ? this.mapRecord(row) : null;
  }

  async createRecord(input: CreateHealthRecordInput): Promise<HealthRecord> {
    const title = input.title.trim();
    if (!title) throw new HealthValidationError("HEALTH_TITLE_REQUIRED");
    if (!input.targetId.trim()) throw new HealthValidationError("HEALTH_TARGET_REQUIRED");
    const recordedAt = input.recordedAt.trim();
    if (!recordedAt) throw new HealthValidationError("HEALTH_DATE_REQUIRED");

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const record: HealthRecord = {
      id: generateId("hlth"),
      targetType: input.targetType,
      targetId: input.targetId,
      type: input.type,
      title,
      symptoms: input.symptoms?.trim() || null,
      severity: input.severity,
      medication: input.medication?.trim() || null,
      dosage: input.dosage?.trim() || null,
      withdrawalDays: null,
      status: input.status,
      recordedAt,
      startDate: input.startDate?.trim() || null,
      endDate: input.endDate?.trim() || null,
      nextDueAt: input.nextDueAt?.trim() || null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        `INSERT INTO health_records
         (id, target_type, target_id, type, title, symptoms, severity, medication, dosage, status, recorded_at, start_date, end_date, next_due_at, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          record.id,
          record.targetType,
          record.targetId,
          record.type,
          record.title,
          record.symptoms ?? null,
          record.severity,
          record.medication ?? null,
          record.dosage ?? null,
          record.status,
          record.recordedAt,
          record.startDate ?? null,
          record.endDate ?? null,
          record.nextDueAt ?? null,
          record.notes ?? null,
          record.createdAt,
          record.updatedAt,
        ]
      );

      if (input.createReminder && record.nextDueAt) {
        const remId = generateId("rem");
        await driver.runAsync(
          `INSERT INTO reminders (id, title, category, due_at, frequency, is_completed, notes, created_at, updated_at)
           VALUES (?, ?, 'health', ?, 'once', 0, ?, ?, ?)`,
          [remId, record.title, record.nextDueAt, record.id, now, now]
        );
      }
    });

    return record;
  }

  async updateRecord(
    id: EntityId,
    input: UpdateHealthRecordInput
  ): Promise<HealthRecord> {
    const current = await this.getRecordById(id);
    if (!current) throw new HealthValidationError("NOT_FOUND");

    const title = input.title !== undefined ? input.title.trim() : current.title;
    if (!title) throw new HealthValidationError("HEALTH_TITLE_REQUIRED");

    const updated: HealthRecord = {
      ...current,
      targetType: input.targetType ?? current.targetType,
      targetId: input.targetId ?? current.targetId,
      type: input.type ?? current.type,
      title,
      symptoms:
        input.symptoms !== undefined ? input.symptoms?.trim() || null : current.symptoms,
      severity: input.severity ?? current.severity,
      medication:
        input.medication !== undefined
          ? input.medication?.trim() || null
          : current.medication,
      dosage:
        input.dosage !== undefined ? input.dosage?.trim() || null : current.dosage,
      status: input.status ?? current.status,
      recordedAt: input.recordedAt?.trim() || current.recordedAt,
      startDate:
        input.startDate !== undefined
          ? input.startDate?.trim() || null
          : current.startDate,
      endDate:
        input.endDate !== undefined ? input.endDate?.trim() || null : current.endDate,
      nextDueAt:
        input.nextDueAt !== undefined
          ? input.nextDueAt?.trim() || null
          : current.nextDueAt,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: new Date().toISOString(),
    };

    const driver = await this.ensureDriver();
    await driver.runAsync(
      `UPDATE health_records
       SET target_type = ?, target_id = ?, type = ?, title = ?, symptoms = ?, severity = ?,
           medication = ?, dosage = ?, status = ?, recorded_at = ?, start_date = ?, end_date = ?,
           next_due_at = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        updated.targetType,
        updated.targetId,
        updated.type,
        updated.title,
        updated.symptoms ?? null,
        updated.severity,
        updated.medication ?? null,
        updated.dosage ?? null,
        updated.status,
        updated.recordedAt,
        updated.startDate ?? null,
        updated.endDate ?? null,
        updated.nextDueAt ?? null,
        updated.notes ?? null,
        updated.updatedAt,
        id,
      ]
    );

    return updated;
  }

  async deleteRecord(id: EntityId): Promise<void> {
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    await driver.runAsync(
      "UPDATE health_records SET deleted_at = ?, updated_at = ? WHERE id = ?",
      [now, now, id]
    );
  }

  async listMedicineItems(): Promise<MedicineKitItem[]> {
    const driver = await this.ensureDriver();
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      "SELECT * FROM medicine_kit_items WHERE deleted_at IS NULL ORDER BY name ASC"
    );
    return rows.map((r) => this.mapKitItem(r));
  }

  async getMedicineItemById(id: EntityId): Promise<MedicineKitItem | null> {
    const driver = await this.ensureDriver();
    const row = await driver.getFirstAsync<Record<string, unknown>>(
      "SELECT * FROM medicine_kit_items WHERE id = ? AND deleted_at IS NULL",
      [id]
    );
    return row ? this.mapKitItem(row) : null;
  }

  async createMedicineItem(input: CreateMedicineItemInput): Promise<MedicineKitItem> {
    const name = input.name.trim();
    if (!name) throw new HealthValidationError("KIT_NAME_REQUIRED");
    if (!Number.isFinite(input.quantity) || input.quantity < 0) {
      throw new HealthValidationError("KIT_QUANTITY_INVALID");
    }

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const item: MedicineKitItem = {
      id: generateId("kit"),
      name,
      quantity: input.quantity,
      unit: input.unit,
      lowStockThreshold: Math.max(0, input.lowStockThreshold ?? 0),
      expiresAt: input.expiresAt?.trim() || null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await driver.runAsync(
      `INSERT INTO medicine_kit_items
       (id, name, quantity, unit, low_stock_threshold, expires_at, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        item.id,
        item.name,
        item.quantity,
        item.unit,
        item.lowStockThreshold,
        item.expiresAt ?? null,
        item.notes ?? null,
        item.createdAt,
        item.updatedAt,
      ]
    );

    return item;
  }

  async updateMedicineItem(
    id: EntityId,
    input: UpdateMedicineItemInput
  ): Promise<MedicineKitItem> {
    const current = await this.getMedicineItemById(id);
    if (!current) throw new HealthValidationError("NOT_FOUND");

    const name = input.name !== undefined ? input.name.trim() : current.name;
    if (!name) throw new HealthValidationError("KIT_NAME_REQUIRED");
    const quantity = input.quantity !== undefined ? input.quantity : current.quantity;
    if (!Number.isFinite(quantity) || quantity < 0) {
      throw new HealthValidationError("KIT_QUANTITY_INVALID");
    }

    const updated: MedicineKitItem = {
      ...current,
      name,
      quantity,
      unit: input.unit ?? current.unit,
      lowStockThreshold:
        input.lowStockThreshold !== undefined
          ? Math.max(0, input.lowStockThreshold)
          : current.lowStockThreshold,
      expiresAt:
        input.expiresAt !== undefined
          ? input.expiresAt?.trim() || null
          : current.expiresAt,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: new Date().toISOString(),
    };

    const driver = await this.ensureDriver();
    await driver.runAsync(
      `UPDATE medicine_kit_items
       SET name = ?, quantity = ?, unit = ?, low_stock_threshold = ?, expires_at = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        updated.name,
        updated.quantity,
        updated.unit,
        updated.lowStockThreshold,
        updated.expiresAt ?? null,
        updated.notes ?? null,
        updated.updatedAt,
        id,
      ]
    );

    return updated;
  }

  async deleteMedicineItem(id: EntityId): Promise<void> {
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    await driver.runAsync(
      "UPDATE medicine_kit_items SET deleted_at = ?, updated_at = ? WHERE id = ?",
      [now, now, id]
    );
  }

  async recordMedicineUsage(
    itemId: EntityId,
    quantityUsed: number,
    usedAt: string,
    healthRecordId?: EntityId | null,
    notes?: string | null
  ): Promise<MedicineUsageLog> {
    if (!Number.isFinite(quantityUsed) || quantityUsed <= 0) {
      throw new HealthValidationError("KIT_QUANTITY_INVALID");
    }
    const item = await this.getMedicineItemById(itemId);
    if (!item) throw new HealthValidationError("NOT_FOUND");
    if (quantityUsed > item.quantity) {
      throw new HealthValidationError("KIT_INSUFFICIENT_STOCK");
    }

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const log: MedicineUsageLog = {
      id: generateId("use"),
      itemId,
      quantityUsed,
      usedAt: usedAt.trim() || now.slice(0, 10),
      healthRecordId: healthRecordId ?? null,
      notes: notes?.trim() || null,
      createdAt: now,
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        "UPDATE medicine_kit_items SET quantity = ?, updated_at = ? WHERE id = ?",
        [item.quantity - quantityUsed, now, itemId]
      );
      await driver.runAsync(
        `INSERT INTO medicine_kit_usage (id, item_id, quantity_used, used_at, health_record_id, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          log.id,
          log.itemId,
          log.quantityUsed,
          log.usedAt,
          log.healthRecordId ?? null,
          log.notes ?? null,
          log.createdAt,
        ]
      );
    });

    return log;
  }

  async listMedicineUsage(itemId?: EntityId): Promise<MedicineUsageLog[]> {
    const driver = await this.ensureDriver();
    const sql = itemId
      ? "SELECT * FROM medicine_kit_usage WHERE item_id = ? ORDER BY used_at DESC, created_at DESC"
      : "SELECT * FROM medicine_kit_usage ORDER BY used_at DESC, created_at DESC LIMIT 50";
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      sql,
      itemId ? [itemId] : []
    );
    return rows.map((r) => ({
      id: String(r.id),
      itemId: String(r.item_id),
      quantityUsed: Number(r.quantity_used),
      usedAt: String(r.used_at),
      healthRecordId: r.health_record_id ? String(r.health_record_id) : null,
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
    }));
  }

  async listHealthReminders(): Promise<Reminder[]> {
    const driver = await this.ensureDriver();
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      "SELECT * FROM reminders WHERE deleted_at IS NULL AND category = 'health' AND id NOT LIKE 'demo-%' ORDER BY due_at ASC"
    );
    return rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      category: "health",
      dueAt: String(r.due_at),
      dueTime: r.due_time ? String(r.due_time) : null,
      frequency: String(r.frequency) as Reminder["frequency"],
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

  async toggleReminderCompleted(id: EntityId, completed: boolean): Promise<void> {
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    await driver.runAsync(
      "UPDATE reminders SET is_completed = ?, completed_at = ?, updated_at = ? WHERE id = ?",
      [completed ? 1 : 0, completed ? now : null, now, id]
    );
  }
}

interface StoredHealthState {
  records: HealthRecord[];
  kitItems: MedicineKitItem[];
  usageLogs: MedicineUsageLog[];
  reminders: Reminder[];
}

const WEB_HEALTH_KEY = "flock:health:v4";

export class KeyValueHealthRepository implements HealthRepository {
  private store: KeyValueStore;

  constructor(store: KeyValueStore = AsyncStorage) {
    this.store = store;
  }

  private async readState(): Promise<StoredHealthState> {
    const raw = await this.store.getItem(WEB_HEALTH_KEY);
    if (!raw) return { records: [], kitItems: [], usageLogs: [], reminders: [] };
    try {
      const parsed = JSON.parse(raw) as Partial<StoredHealthState>;
      return {
        records: parsed.records ?? [],
        kitItems: parsed.kitItems ?? [],
        usageLogs: parsed.usageLogs ?? [],
        reminders: parsed.reminders ?? [],
      };
    } catch {
      return { records: [], kitItems: [], usageLogs: [], reminders: [] };
    }
  }

  private async writeState(state: StoredHealthState): Promise<void> {
    await this.store.setItem(WEB_HEALTH_KEY, JSON.stringify(state));
  }

  async listRecords(options?: {
    targetType?: HealthTargetType;
    targetId?: EntityId;
    type?: HealthRecordType;
    status?: HealthRecordStatus;
  }): Promise<HealthRecord[]> {
    const state = await this.readState();
    return state.records
      .filter((r) => {
        if (r.deletedAt) return false;
        if (options?.targetType && r.targetType !== options.targetType) return false;
        if (options?.targetId && r.targetId !== options.targetId) return false;
        if (options?.type && r.type !== options.type) return false;
        if (options?.status && r.status !== options.status) return false;
        return true;
      })
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  }

  async getRecordById(id: EntityId): Promise<HealthRecord | null> {
    const state = await this.readState();
    return state.records.find((r) => r.id === id && !r.deletedAt) ?? null;
  }

  async createRecord(input: CreateHealthRecordInput): Promise<HealthRecord> {
    const title = input.title.trim();
    if (!title) throw new HealthValidationError("HEALTH_TITLE_REQUIRED");
    if (!input.targetId.trim()) throw new HealthValidationError("HEALTH_TARGET_REQUIRED");
    const recordedAt = input.recordedAt.trim();
    if (!recordedAt) throw new HealthValidationError("HEALTH_DATE_REQUIRED");

    const state = await this.readState();
    const now = new Date().toISOString();
    const record: HealthRecord = {
      id: generateId("hlth"),
      targetType: input.targetType,
      targetId: input.targetId,
      type: input.type,
      title,
      symptoms: input.symptoms?.trim() || null,
      severity: input.severity,
      medication: input.medication?.trim() || null,
      dosage: input.dosage?.trim() || null,
      withdrawalDays: null,
      status: input.status,
      recordedAt,
      startDate: input.startDate?.trim() || null,
      endDate: input.endDate?.trim() || null,
      nextDueAt: input.nextDueAt?.trim() || null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.records.unshift(record);

    if (input.createReminder && record.nextDueAt) {
      state.reminders.push({
        id: generateId("rem"),
        title: record.title,
        category: "health",
        dueAt: record.nextDueAt,
        frequency: "once",
        isCompleted: false,
        notes: record.id,
        createdAt: now,
        updatedAt: now,
      });
    }

    await this.writeState(state);
    return record;
  }

  async updateRecord(
    id: EntityId,
    input: UpdateHealthRecordInput
  ): Promise<HealthRecord> {
    const state = await this.readState();
    const idx = state.records.findIndex((r) => r.id === id && !r.deletedAt);
    if (idx === -1) throw new HealthValidationError("NOT_FOUND");

    const current = state.records[idx];
    const title = input.title !== undefined ? input.title.trim() : current.title;
    if (!title) throw new HealthValidationError("HEALTH_TITLE_REQUIRED");

    const updated: HealthRecord = {
      ...current,
      targetType: input.targetType ?? current.targetType,
      targetId: input.targetId ?? current.targetId,
      type: input.type ?? current.type,
      title,
      symptoms:
        input.symptoms !== undefined ? input.symptoms?.trim() || null : current.symptoms,
      severity: input.severity ?? current.severity,
      medication:
        input.medication !== undefined
          ? input.medication?.trim() || null
          : current.medication,
      dosage:
        input.dosage !== undefined ? input.dosage?.trim() || null : current.dosage,
      status: input.status ?? current.status,
      recordedAt: input.recordedAt?.trim() || current.recordedAt,
      startDate:
        input.startDate !== undefined
          ? input.startDate?.trim() || null
          : current.startDate,
      endDate:
        input.endDate !== undefined ? input.endDate?.trim() || null : current.endDate,
      nextDueAt:
        input.nextDueAt !== undefined
          ? input.nextDueAt?.trim() || null
          : current.nextDueAt,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: new Date().toISOString(),
    };
    state.records[idx] = updated;
    await this.writeState(state);
    return updated;
  }

  async deleteRecord(id: EntityId): Promise<void> {
    const state = await this.readState();
    const idx = state.records.findIndex((r) => r.id === id && !r.deletedAt);
    if (idx === -1) return;
    const now = new Date().toISOString();
    state.records[idx] = { ...state.records[idx], deletedAt: now, updatedAt: now };
    await this.writeState(state);
  }

  async listMedicineItems(): Promise<MedicineKitItem[]> {
    const state = await this.readState();
    return state.kitItems
      .filter((i) => !i.deletedAt)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async getMedicineItemById(id: EntityId): Promise<MedicineKitItem | null> {
    const state = await this.readState();
    return state.kitItems.find((i) => i.id === id && !i.deletedAt) ?? null;
  }

  async createMedicineItem(input: CreateMedicineItemInput): Promise<MedicineKitItem> {
    const name = input.name.trim();
    if (!name) throw new HealthValidationError("KIT_NAME_REQUIRED");
    if (!Number.isFinite(input.quantity) || input.quantity < 0) {
      throw new HealthValidationError("KIT_QUANTITY_INVALID");
    }

    const state = await this.readState();
    const now = new Date().toISOString();
    const item: MedicineKitItem = {
      id: generateId("kit"),
      name,
      quantity: input.quantity,
      unit: input.unit,
      lowStockThreshold: Math.max(0, input.lowStockThreshold ?? 0),
      expiresAt: input.expiresAt?.trim() || null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.kitItems.push(item);
    await this.writeState(state);
    return item;
  }

  async updateMedicineItem(
    id: EntityId,
    input: UpdateMedicineItemInput
  ): Promise<MedicineKitItem> {
    const state = await this.readState();
    const idx = state.kitItems.findIndex((i) => i.id === id && !i.deletedAt);
    if (idx === -1) throw new HealthValidationError("NOT_FOUND");

    const current = state.kitItems[idx];
    const name = input.name !== undefined ? input.name.trim() : current.name;
    if (!name) throw new HealthValidationError("KIT_NAME_REQUIRED");
    const quantity = input.quantity !== undefined ? input.quantity : current.quantity;
    if (!Number.isFinite(quantity) || quantity < 0) {
      throw new HealthValidationError("KIT_QUANTITY_INVALID");
    }

    const updated: MedicineKitItem = {
      ...current,
      name,
      quantity,
      unit: input.unit ?? current.unit,
      lowStockThreshold:
        input.lowStockThreshold !== undefined
          ? Math.max(0, input.lowStockThreshold)
          : current.lowStockThreshold,
      expiresAt:
        input.expiresAt !== undefined
          ? input.expiresAt?.trim() || null
          : current.expiresAt,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: new Date().toISOString(),
    };
    state.kitItems[idx] = updated;
    await this.writeState(state);
    return updated;
  }

  async deleteMedicineItem(id: EntityId): Promise<void> {
    const state = await this.readState();
    const idx = state.kitItems.findIndex((i) => i.id === id && !i.deletedAt);
    if (idx === -1) return;
    const now = new Date().toISOString();
    state.kitItems[idx] = { ...state.kitItems[idx], deletedAt: now, updatedAt: now };
    await this.writeState(state);
  }

  async recordMedicineUsage(
    itemId: EntityId,
    quantityUsed: number,
    usedAt: string,
    healthRecordId?: EntityId | null,
    notes?: string | null
  ): Promise<MedicineUsageLog> {
    if (!Number.isFinite(quantityUsed) || quantityUsed <= 0) {
      throw new HealthValidationError("KIT_QUANTITY_INVALID");
    }
    const state = await this.readState();
    const idx = state.kitItems.findIndex((i) => i.id === itemId && !i.deletedAt);
    if (idx === -1) throw new HealthValidationError("NOT_FOUND");
    if (quantityUsed > state.kitItems[idx].quantity) {
      throw new HealthValidationError("KIT_INSUFFICIENT_STOCK");
    }

    const now = new Date().toISOString();
    state.kitItems[idx] = {
      ...state.kitItems[idx],
      quantity: state.kitItems[idx].quantity - quantityUsed,
      updatedAt: now,
    };
    const log: MedicineUsageLog = {
      id: generateId("use"),
      itemId,
      quantityUsed,
      usedAt: usedAt.trim() || now.slice(0, 10),
      healthRecordId: healthRecordId ?? null,
      notes: notes?.trim() || null,
      createdAt: now,
    };
    state.usageLogs.unshift(log);
    await this.writeState(state);
    return log;
  }

  async listMedicineUsage(itemId?: EntityId): Promise<MedicineUsageLog[]> {
    const state = await this.readState();
    return itemId
      ? state.usageLogs.filter((u) => u.itemId === itemId)
      : state.usageLogs;
  }

  async listHealthReminders(): Promise<Reminder[]> {
    const state = await this.readState();
    return state.reminders
      .filter((r) => !r.deletedAt && r.category === "health")
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  }

  async toggleReminderCompleted(id: EntityId, completed: boolean): Promise<void> {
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

export const healthRepository: HealthRepository = createRuntimeBackendProxy<HealthRepository>(
  () => new KeyValueHealthRepository(),
  () => new SqliteHealthRepository()
);
