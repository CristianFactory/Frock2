import { AsyncStorage, Platform } from "../platform/webStorage";
import { computeFlockStats } from "../analytics/statsEngine";
import { normalizeCollectionReminderConfig } from "../collection/weeklyChallenge";
import { normalizeDashboardLayout } from "../dashboard/dashboardLayout";
import {
  COLLECTION_STORAGE_KEY,
  CollectionRepository,
  type CollectionState,
} from "../collection/collectionRepository";
import {
  CREDITS_STORAGE_KEY,
  CreditsRepository,
  type CreditsState,
} from "../credits/creditsRepository";
import { computeEconomySummary } from "../database/economyRepository";
import { computeEggStockSummary } from "../database/eggRepository";
import type { DatabaseDriver } from "../database/driver";
import type { KeyValueStore } from "../database/flockRepository";
import { LATEST_SCHEMA_VERSION, runMigrations } from "../database/migrations";
import { ExpoSqliteDriver } from "../database/sqliteDriver";
import {
  DEFAULT_APP_SETTINGS,
  type AppSettings,
  type Buyer,
  type BuyerHistoryEvent,
  type Coop,
  type DeliveryPlanEntry,
  type EggCollection,
  type EggInventoryMovement,
  type Expense,
  type FeedConsumptionLog,
  type FeedInventoryMovement,
  type FeedSupply,
  type FlockGroup,
  type FlockHistoryEntry,
  type HealthRecord,
  type Hen,
  type MedicineKitItem,
  type MedicineUsageLog,
  type Order,
  type Payment,
  type Reminder,
  type Sale,
  type WaterCareLog,
} from "../models";

export const BACKUP_FORMAT = "flock-backup" as const;
export const BACKUP_VERSION = 1;
const LAST_BACKUP_META_KEY = "flock:last_backup_meta:v1";
const AUTO_SAFETY_BACKUP_KEY = "flock:auto_safety_backup:v1";

export interface LastBackupMeta {
  exportedAt: string;
  sizeBytes: number;
}

export interface FlockBackupData {
  settings: AppSettings;
  coops: Coop[];
  flockGroups: FlockGroup[];
  hens: Hen[];
  eggCollections: EggCollection[];
  eggMovements: EggInventoryMovement[];
  healthRecords: HealthRecord[];
  medicineKitItems: MedicineKitItem[];
  medicineUsageLogs: MedicineUsageLog[];
  feedSupplies: FeedSupply[];
  feedConsumptionLogs: FeedConsumptionLog[];
  feedMovements: FeedInventoryMovement[];
  waterCareLogs: WaterCareLog[];
  buyers: Buyer[];
  orders: Order[];
  sales: Sale[];
  payments: Payment[];
  expenses: Expense[];
  deliveryPlans?: DeliveryPlanEntry[];
  buyerHistoryEvents?: BuyerHistoryEvent[];
  reminders: Reminder[];
  flockHistory: FlockHistoryEntry[];
  chickenCollection?: CollectionState;
  creditsState?: CreditsState;
}

export interface FlockBackupPayload {
  format: typeof BACKUP_FORMAT;
  backupVersion: number;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  data: FlockBackupData;
}

export type ExportDatasetKind =
  | "sales"
  | "expenses"
  | "buyers"
  | "production"
  | "inventory"
  | "stats"
  | "economic_report";

export class BackupValidationError extends Error {
  public readonly code:
    | "BACKUP_INVALID_JSON"
    | "BACKUP_INCOMPATIBLE_VERSION"
    | "BACKUP_CORRUPTED";

  constructor(code: BackupValidationError["code"], message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

const REQUIRED_ARRAYS: (keyof FlockBackupData)[] = [
  "coops",
  "flockGroups",
  "hens",
  "eggCollections",
  "eggMovements",
  "healthRecords",
  "medicineKitItems",
  "medicineUsageLogs",
  "feedSupplies",
  "feedConsumptionLogs",
  "feedMovements",
  "waterCareLogs",
  "buyers",
  "orders",
  "sales",
  "payments",
  "expenses",
  "reminders",
  "flockHistory",
];

export function validateBackupPayload(rawJson: string): FlockBackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new BackupValidationError("BACKUP_INVALID_JSON");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new BackupValidationError("BACKUP_CORRUPTED");
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.format !== BACKUP_FORMAT) {
    throw new BackupValidationError("BACKUP_CORRUPTED");
  }
  if (
    typeof obj.backupVersion !== "number" ||
    obj.backupVersion > BACKUP_VERSION ||
    typeof obj.schemaVersion !== "number" ||
    obj.schemaVersion > LATEST_SCHEMA_VERSION
  ) {
    throw new BackupValidationError("BACKUP_INCOMPATIBLE_VERSION");
  }

  const data = obj.data as Record<string, unknown> | undefined;
  if (!data || typeof data !== "object" || !data.settings) {
    throw new BackupValidationError("BACKUP_CORRUPTED");
  }

  for (const key of REQUIRED_ARRAYS) {
    if (!Array.isArray(data[key])) {
      throw new BackupValidationError("BACKUP_CORRUPTED");
    }
  }

  return parsed as FlockBackupPayload;
}

function escapeCsvCell(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(
  headers: string[],
  rows: (string | number | null | undefined)[][]
): string {
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(","));
  }
  return lines.join("\n");
}

export function exportDatasetCsv(
  kind: ExportDatasetKind,
  payload: FlockBackupPayload
): string {
  const { data } = payload;

  if (kind === "sales") {
    return toCsv(
      ["id", "soldAt", "buyerId", "eggQuantity", "totalEur", "paidEur", "status", "cancelled"],
      data.sales.map((s) => [
        s.id,
        s.soldAt,
        s.buyerId ?? "occasional",
        s.eggQuantity,
        (s.totalCents / 100).toFixed(2),
        (s.paidCents / 100).toFixed(2),
        s.paymentStatus,
        s.isCancelled ? "yes" : "no",
      ])
    );
  }

  if (kind === "expenses") {
    return toCsv(
      ["id", "incurredAt", "category", "title", "amountEur", "supplier", "coopId"],
      data.expenses.map((e) => [
        e.id,
        e.incurredAt,
        e.customCategory ?? e.category,
        e.title,
        (e.amountCents / 100).toFixed(2),
        e.supplier ?? "",
        e.coopId ?? "",
      ])
    );
  }

  if (kind === "buyers") {
    return toCsv(
      ["id", "name", "phone", "email", "addressNote"],
      data.buyers.map((b) => [
        b.id,
        b.name,
        b.phone ?? "",
        b.email ?? "",
        b.addressNote ?? "",
      ])
    );
  }

  if (kind === "production") {
    return toCsv(
      [
        "id",
        "collectedAt",
        "collectedTime",
        "coopId",
        "groupId",
        "henId",
        "quantity",
        "broken",
        "dirty",
        "entryKind",
      ],
      data.eggCollections.map((c) => [
        c.id,
        c.collectedAt,
        c.collectedTime ?? "",
        c.coopId ?? "",
        c.groupId ?? "",
        c.henId ?? "",
        c.quantity,
        c.brokenCount,
        c.dirtyCount,
        c.entryKind ?? "collection",
      ])
    );
  }

  if (kind === "inventory") {
    const eggStock = computeEggStockSummary(data.eggCollections, data.eggMovements);
    const rows: (string | number)[][] = [
      ["eggs_available", "eggs", eggStock.available],
      ["eggs_reserved", "eggs", eggStock.reserved],
      ["eggs_sold", "eggs", eggStock.sold],
      ...data.feedSupplies.map((f) => [f.name, f.unit, f.quantity]),
    ];
    return toCsv(["item", "unit", "quantity"], rows);
  }

  if (kind === "stats") {
    const stats = computeFlockStats(
      {
        collections: data.eggCollections,
        sales: data.sales,
        expenses: data.expenses,
        coops: data.coops,
        groups: data.flockGroups,
        hens: data.hens,
        buyers: data.buyers,
      },
      { period: "all", coopId: "all", groupId: "all" }
    );
    return toCsv(
      ["metric", "value"],
      [
        ["eggs_total", stats.eggsInPeriod],
        ["daily_average", stats.dailyAverage],
        ["collected_income_eur", (stats.collectedIncomeCents / 100).toFixed(2)],
        ["total_expenses_eur", (stats.totalExpensesCents / 100).toFixed(2)],
        ["net_profit_eur", (stats.netProfitCents / 100).toFixed(2)],
        [
          "cost_per_dozen_eur",
          stats.costPerDozenCents !== null
            ? (stats.costPerDozenCents / 100).toFixed(2)
            : "N/A",
        ],
      ]
    );
  }

  // economic_report
  const eggStock = computeEggStockSummary(data.eggCollections, data.eggMovements);
  const econ = computeEconomySummary(
    data.sales,
    data.expenses,
    data.orders,
    eggStock.available,
    data.settings.eggPricing
  );
  return toCsv(
    ["metric", "value"],
    [
      ["collected_income_eur", (econ.totalSalesCollectedCents / 100).toFixed(2)],
      ["billed_income_eur", (econ.totalSalesBilledCents / 100).toFixed(2)],
      ["total_expenses_eur", (econ.totalExpensesCents / 100).toFixed(2)],
      ["net_profit_eur", (econ.netProfitCents / 100).toFixed(2)],
      ["pending_receivables_eur", (econ.pendingReceivablesCents / 100).toFixed(2)],
      ["pending_orders", econ.pendingOrdersCount],
      ["eggs_sold", econ.totalEggsSold],
      ["estimated_stock_value_eur", (econ.estimatedStockValueCents / 100).toFixed(2)],
    ]
  );
}

export function mergeUniqueById<T extends { id: string }>(
  existing: T[],
  incoming: T[]
): { merged: T[]; addedCount: number } {
  const seen = new Set(existing.map((item) => item.id));
  const merged = [...existing];
  let addedCount = 0;
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
      addedCount++;
    }
  }
  return { merged, addedCount };
}

export interface BackupAdapter {
  createFullBackup(): Promise<FlockBackupPayload>;
  restoreFullBackup(payload: FlockBackupPayload): Promise<void>;
  importNonDuplicateData(payload: FlockBackupPayload): Promise<{ addedRecords: number }>;
  getLastBackupMeta(): Promise<LastBackupMeta | null>;
  saveLastBackupMeta(meta: LastBackupMeta): Promise<void>;
}

export class KeyValueBackupAdapter implements BackupAdapter {
  private store: KeyValueStore;

  constructor(store: KeyValueStore = AsyncStorage) {
    this.store = store;
  }

  private async readJson<T>(key: string, fallback: T): Promise<T> {
    const raw = await this.store.getItem(key);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  async createFullBackup(): Promise<FlockBackupPayload> {
    const rawSettings = await this.readJson<AppSettings>(
      "flock:app_settings:v1",
      DEFAULT_APP_SETTINGS
    );
    const settings: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      ...rawSettings,
      collectionReminder: normalizeCollectionReminderConfig(rawSettings.collectionReminder),
      dashboardLayout: normalizeDashboardLayout(rawSettings.dashboardLayout),
    };
    const entities = await this.readJson<{
      coops: Coop[];
      groups: FlockGroup[];
      hens: Hen[];
      history: FlockHistoryEntry[];
    }>("flock:entities:v2", { coops: [], groups: [], hens: [], history: [] });
    const eggs = await this.readJson<{
      collections: EggCollection[];
      movements: EggInventoryMovement[];
    }>("flock:eggs:v3", { collections: [], movements: [] });
    const health = await this.readJson<{
      records: HealthRecord[];
      kitItems: MedicineKitItem[];
      usageLogs: MedicineUsageLog[];
      reminders: Reminder[];
    }>("flock:health:v4", { records: [], kitItems: [], usageLogs: [], reminders: [] });
    const feed = await this.readJson<{
      supplies: FeedSupply[];
      consumptionLogs: FeedConsumptionLog[];
      movements: FeedInventoryMovement[];
      expenses: Expense[];
      waterCareLogs: WaterCareLog[];
      reminders: Reminder[];
    }>("flock:feed:v5", {
      supplies: [],
      consumptionLogs: [],
      movements: [],
      expenses: [],
      waterCareLogs: [],
      reminders: [],
    });
    const econ = await this.readJson<{
      buyers: Buyer[];
      sales: Sale[];
      orders: Order[];
      payments: Payment[];
      expenses: Expense[];
      deliveryPlans?: DeliveryPlanEntry[];
      buyerHistoryEvents?: BuyerHistoryEvent[];
    }>("flock:economy:v6", {
      buyers: [],
      sales: [],
      orders: [],
      payments: [],
      expenses: [],
      deliveryPlans: [],
      buyerHistoryEvents: [],
    });

    const creditsRepo = new CreditsRepository(this.store, CREDITS_STORAGE_KEY);
    const collectionRepo = new CollectionRepository(
      this.store,
      creditsRepo,
      COLLECTION_STORAGE_KEY
    );
    const [chickenCollection, creditsState] = await Promise.all([
      collectionRepo.getState(),
      creditsRepo.getState(),
    ]);

    return {
      format: BACKUP_FORMAT,
      backupVersion: BACKUP_VERSION,
      schemaVersion: LATEST_SCHEMA_VERSION,
      appVersion: "1.0.0",
      exportedAt: new Date().toISOString(),
      data: {
        settings,
        coops: entities.coops,
        flockGroups: entities.groups,
        hens: entities.hens,
        eggCollections: eggs.collections,
        eggMovements: eggs.movements,
        healthRecords: health.records,
        medicineKitItems: health.kitItems,
        medicineUsageLogs: health.usageLogs,
        feedSupplies: feed.supplies,
        feedConsumptionLogs: feed.consumptionLogs,
        feedMovements: feed.movements,
        waterCareLogs: feed.waterCareLogs,
        buyers: econ.buyers,
        orders: econ.orders,
        sales: econ.sales,
        payments: econ.payments,
        expenses: [...econ.expenses, ...feed.expenses],
        deliveryPlans: econ.deliveryPlans ?? [],
        buyerHistoryEvents: econ.buyerHistoryEvents ?? [],
        reminders: [...health.reminders, ...feed.reminders],
        flockHistory: entities.history,
        chickenCollection,
        creditsState,
      },
    };
  }

  async restoreFullBackup(payload: FlockBackupPayload): Promise<void> {
    // Safety backup before destructive restore
    const safety = await this.createFullBackup();
    await this.store.setItem(AUTO_SAFETY_BACKUP_KEY, JSON.stringify(safety));

    const { data } = payload;
    const normalizedSettings: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      ...data.settings,
      collectionReminder: normalizeCollectionReminderConfig(data.settings?.collectionReminder),
      dashboardLayout: normalizeDashboardLayout(data.settings?.dashboardLayout),
    };
    await this.store.setItem("flock:app_settings:v1", JSON.stringify(normalizedSettings));
    await this.store.setItem(
      "flock:entities:v2",
      JSON.stringify({
        coops: data.coops,
        groups: data.flockGroups,
        hens: data.hens,
        history: data.flockHistory,
      })
    );
    await this.store.setItem(
      "flock:eggs:v3",
      JSON.stringify({
        collections: data.eggCollections,
        movements: data.eggMovements,
      })
    );
    await this.store.setItem(
      "flock:health:v4",
      JSON.stringify({
        records: data.healthRecords,
        kitItems: data.medicineKitItems,
        usageLogs: data.medicineUsageLogs,
        reminders: data.reminders.filter((r) => r.category === "health"),
      })
    );
    await this.store.setItem(
      "flock:feed:v5",
      JSON.stringify({
        supplies: data.feedSupplies,
        consumptionLogs: data.feedConsumptionLogs,
        movements: data.feedMovements,
        expenses: [],
        waterCareLogs: data.waterCareLogs,
        reminders: data.reminders.filter((r) => r.category !== "health"),
      })
    );
    await this.store.setItem(
      "flock:economy:v6",
      JSON.stringify({
        buyers: data.buyers,
        sales: data.sales,
        orders: data.orders,
        payments: data.payments,
        expenses: data.expenses,
        deliveryPlans: data.deliveryPlans ?? [],
        buyerHistoryEvents: data.buyerHistoryEvents ?? [],
      })
    );

    const creditsRepo = new CreditsRepository(this.store, CREDITS_STORAGE_KEY);
    const collectionRepo = new CollectionRepository(
      this.store,
      creditsRepo,
      COLLECTION_STORAGE_KEY
    );
    if (data.creditsState) {
      await creditsRepo.restoreState(data.creditsState);
    }
    if (data.chickenCollection) {
      await collectionRepo.restoreState(data.chickenCollection);
    }
  }

  async importNonDuplicateData(
    payload: FlockBackupPayload
  ): Promise<{ addedRecords: number }> {
    const current = await this.createFullBackup();
    const coops = mergeUniqueById(current.data.coops, payload.data.coops);
    const groups = mergeUniqueById(current.data.flockGroups, payload.data.flockGroups);
    const hens = mergeUniqueById(current.data.hens, payload.data.hens);
    const collections = mergeUniqueById(
      current.data.eggCollections,
      payload.data.eggCollections
    );
    const movements = mergeUniqueById(
      current.data.eggMovements,
      payload.data.eggMovements
    );
    const buyers = mergeUniqueById(current.data.buyers, payload.data.buyers);
    const sales = mergeUniqueById(current.data.sales, payload.data.sales);
    const expenses = mergeUniqueById(current.data.expenses, payload.data.expenses);

    const creditsRepo = new CreditsRepository(this.store, CREDITS_STORAGE_KEY);
    const collectionRepo = new CollectionRepository(
      this.store,
      creditsRepo,
      COLLECTION_STORAGE_KEY
    );
    let addedCollectionCount = 0;
    let mergedCollectionState = current.data.chickenCollection;
    if (payload.data.chickenCollection) {
      const mergedCol = await collectionRepo.mergeNonDuplicateState(
        payload.data.chickenCollection
      );
      mergedCollectionState = mergedCol.state;
      addedCollectionCount = mergedCol.addedCount;
    }

    const mergedPayload: FlockBackupPayload = {
      ...current,
      data: {
        ...current.data,
        coops: coops.merged,
        flockGroups: groups.merged,
        hens: hens.merged,
        eggCollections: collections.merged,
        eggMovements: movements.merged,
        buyers: buyers.merged,
        sales: sales.merged,
        expenses: expenses.merged,
        chickenCollection: mergedCollectionState,
      },
    };
    await this.restoreFullBackup(mergedPayload);

    return {
      addedRecords:
        coops.addedCount +
        groups.addedCount +
        hens.addedCount +
        collections.addedCount +
        movements.addedCount +
        buyers.addedCount +
        sales.addedCount +
        expenses.addedCount +
        addedCollectionCount,
    };
  }

  async getLastBackupMeta(): Promise<LastBackupMeta | null> {
    return this.readJson<LastBackupMeta | null>(LAST_BACKUP_META_KEY, null);
  }

  async saveLastBackupMeta(meta: LastBackupMeta): Promise<void> {
    await this.store.setItem(LAST_BACKUP_META_KEY, JSON.stringify(meta));
  }
}

export class SqliteBackupAdapter implements BackupAdapter {
  private driver: DatabaseDriver | null = null;
  private safetyStore: KeyValueStore;

  constructor(driver?: DatabaseDriver, safetyStore: KeyValueStore = AsyncStorage) {
    if (driver) this.driver = driver;
    this.safetyStore = safetyStore;
  }

  private async ensureDriver(): Promise<DatabaseDriver> {
    if (!this.driver) {
      this.driver = await ExpoSqliteDriver.open("flock.db");
      await runMigrations(this.driver);
    }
    return this.driver;
  }

  async createFullBackup(): Promise<FlockBackupPayload> {
    const driver = await this.ensureDriver();
    const settingsRow = await driver.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_settings WHERE key = 'flock:app_settings:v1'"
    );
    const rawSettings = settingsRow
      ? (JSON.parse(settingsRow.value) as AppSettings)
      : DEFAULT_APP_SETTINGS;
    const settings: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      ...rawSettings,
      collectionReminder: normalizeCollectionReminderConfig(rawSettings.collectionReminder),
      dashboardLayout: normalizeDashboardLayout(rawSettings.dashboardLayout),
    };

    const [
      coops,
      flockGroups,
      hens,
      eggCollections,
      eggMovements,
      healthRecords,
      medicineKitItems,
      medicineUsageLogs,
      feedSupplies,
      feedConsumptionLogs,
      feedMovements,
      waterCareLogs,
      buyers,
      orders,
      sales,
      payments,
      expenses,
      deliveryPlans,
      buyerHistoryEvents,
      reminders,
      flockHistory,
    ] = await Promise.all([
      driver.getAllAsync<Coop>("SELECT * FROM coops WHERE id NOT LIKE 'demo-%'"),
      driver.getAllAsync<FlockGroup>("SELECT * FROM flock_groups WHERE id NOT LIKE 'demo-%'"),
      driver.getAllAsync<Hen>("SELECT * FROM hens WHERE id NOT LIKE 'demo-%'"),
      driver.getAllAsync<EggCollection>("SELECT * FROM egg_collections WHERE id NOT LIKE 'demo-%'"),
      driver.getAllAsync<EggInventoryMovement>("SELECT * FROM egg_inventory_movements"),
      driver.getAllAsync<HealthRecord>("SELECT * FROM health_records WHERE id NOT LIKE 'demo-%'"),
      driver.getAllAsync<MedicineKitItem>("SELECT * FROM medicine_kit_items"),
      driver.getAllAsync<MedicineUsageLog>("SELECT * FROM medicine_kit_usage"),
      driver.getAllAsync<FeedSupply>("SELECT * FROM feed_supplies"),
      driver.getAllAsync<FeedConsumptionLog>("SELECT * FROM feed_consumption_logs"),
      driver.getAllAsync<FeedInventoryMovement>("SELECT * FROM feed_inventory_movements"),
      driver.getAllAsync<WaterCareLog>("SELECT * FROM water_care_logs"),
      driver.getAllAsync<Buyer>("SELECT * FROM buyers WHERE id NOT LIKE 'demo-%'"),
      driver.getAllAsync<Order>("SELECT * FROM orders WHERE id NOT LIKE 'demo-%'"),
      driver.getAllAsync<Sale>("SELECT * FROM sales WHERE id NOT LIKE 'demo-%'"),
      driver.getAllAsync<Payment>("SELECT * FROM payments WHERE id NOT LIKE 'demo-%'"),
      driver.getAllAsync<Expense>("SELECT * FROM expenses WHERE id NOT LIKE 'demo-%'"),
      driver.getAllAsync<DeliveryPlanEntry>("SELECT * FROM delivery_plans"),
      driver.getAllAsync<BuyerHistoryEvent>("SELECT * FROM buyer_history_events"),
      driver.getAllAsync<Reminder>("SELECT * FROM reminders WHERE id NOT LIKE 'demo-%'"),
      driver.getAllAsync<FlockHistoryEntry>("SELECT * FROM flock_history"),
    ]);

    const creditsRepo = new CreditsRepository(this.safetyStore, CREDITS_STORAGE_KEY);
    const collectionRepo = new CollectionRepository(
      this.safetyStore,
      creditsRepo,
      COLLECTION_STORAGE_KEY
    );
    const [chickenCollection, creditsState] = await Promise.all([
      collectionRepo.getState(),
      creditsRepo.getState(),
    ]);

    return {
      format: BACKUP_FORMAT,
      backupVersion: BACKUP_VERSION,
      schemaVersion: LATEST_SCHEMA_VERSION,
      appVersion: "1.0.0",
      exportedAt: new Date().toISOString(),
      data: {
        settings,
        coops,
        flockGroups,
        hens,
        eggCollections,
        eggMovements,
        healthRecords,
        medicineKitItems,
        medicineUsageLogs,
        feedSupplies,
        feedConsumptionLogs,
        feedMovements,
        waterCareLogs,
        buyers,
        orders,
        sales,
        payments,
        expenses,
        deliveryPlans,
        buyerHistoryEvents,
        reminders,
        flockHistory,
        chickenCollection,
        creditsState,
      },
    };
  }

  async restoreFullBackup(payload: FlockBackupPayload): Promise<void> {
    validateBackupPayload(JSON.stringify(payload));
    const safety = await this.createFullBackup();
    await this.safetyStore.setItem(AUTO_SAFETY_BACKUP_KEY, JSON.stringify(safety));

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const { data } = payload;

    await driver.withTransactionAsync(async () => {
      // 1. Clear existing data in reverse FK order
      const deleteOrder = [
        "buyer_history_events",
        "delivery_plans",
        "flock_history",
        "reminders",
        "payments",
        "sales",
        "orders",
        "buyers",
        "expenses",
        "water_care_logs",
        "feed_inventory_movements",
        "feed_consumption_logs",
        "feed_supplies",
        "medicine_kit_usage",
        "medicine_kit_items",
        "health_records",
        "egg_inventory_movements",
        "egg_collections",
        "hens",
        "flock_groups",
        "coops",
      ];
      for (const table of deleteOrder) {
        await driver.runAsync(`DELETE FROM ${table}`);
      }

      // 2. Restore settings
      const normalizedSettings: AppSettings = {
        ...DEFAULT_APP_SETTINGS,
        ...data.settings,
        collectionReminder: normalizeCollectionReminderConfig(
          data.settings?.collectionReminder
        ),
        dashboardLayout: normalizeDashboardLayout(data.settings?.dashboardLayout),
      };
      await driver.runAsync(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES ('flock:app_settings:v1', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [JSON.stringify(normalizedSettings), now]
      );

      // 3. Insert parent-first in topological order
      for (const c of data.coops) {
        await driver.runAsync(
          `INSERT INTO coops (id, name, capacity, location_note, management_mode, is_active, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            c.id,
            c.name,
            c.capacity,
            c.locationNote ?? null,
            c.managementMode,
            c.isActive ? 1 : 0,
            c.notes ?? null,
            c.createdAt,
            c.updatedAt,
            c.deletedAt ?? null,
          ]
        );
      }

      for (const g of data.flockGroups) {
        await driver.runAsync(
          `INSERT INTO flock_groups (id, coop_id, name, breed, bird_count, purpose, acquired_at, approx_age_months, hatch_date, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            g.id,
            g.coopId,
            g.name,
            g.breed ?? "",
            g.birdCount,
            g.purpose,
            g.acquiredAt,
            g.approxAgeMonths ?? null,
            g.hatchDate ?? null,
            g.notes ?? null,
            g.createdAt,
            g.updatedAt,
            g.deletedAt ?? null,
          ]
        );
      }

      for (const h of data.hens) {
        await driver.runAsync(
          `INSERT INTO hens (id, coop_id, group_id, name, ring_code, photo_uri, breed, sex, hatch_date, approx_age_months, acquired_at, status, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            h.id,
            h.coopId,
            h.groupId ?? null,
            h.name ?? null,
            h.ringCode,
            h.photoUri ?? null,
            h.breed,
            h.sex,
            h.hatchDate ?? null,
            h.approxAgeMonths ?? null,
            h.acquiredAt ?? null,
            h.status,
            h.notes ?? null,
            h.createdAt,
            h.updatedAt,
            h.deletedAt ?? null,
          ]
        );
      }

      for (const e of data.eggCollections) {
        await driver.runAsync(
          `INSERT INTO egg_collections (id, coop_id, group_id, hen_id, collected_at, collected_time, quantity, broken_count, dirty_count, entry_kind, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            e.id,
            e.coopId ?? null,
            e.groupId ?? null,
            e.henId ?? null,
            e.collectedAt,
            e.collectedTime ?? null,
            e.quantity,
            e.brokenCount,
            e.dirtyCount,
            e.entryKind ?? "collection",
            e.notes ?? null,
            e.createdAt,
            e.updatedAt,
            e.deletedAt ?? null,
          ]
        );
      }

      for (const m of data.eggMovements) {
        await driver.runAsync(
          `INSERT INTO egg_inventory_movements (id, movement_type, quantity, occurred_at, reference_type, reference_id, coop_id, group_id, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            m.id,
            m.movementType,
            m.quantity,
            m.occurredAt,
            m.referenceType,
            m.referenceId ?? null,
            m.coopId ?? null,
            m.groupId ?? null,
            m.notes ?? null,
            m.createdAt,
            m.updatedAt ?? m.createdAt,
          ]
        );
      }

      for (const hr of data.healthRecords) {
        await driver.runAsync(
          `INSERT INTO health_records (id, target_type, target_id, type, title, symptoms, severity, medication, dosage, withdrawal_days, status, recorded_at, start_date, end_date, next_due_at, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            hr.id,
            hr.targetType,
            hr.targetId,
            hr.type,
            hr.title,
            hr.symptoms ?? null,
            hr.severity,
            hr.medication ?? null,
            hr.dosage ?? null,
            hr.withdrawalDays ?? null,
            hr.status,
            hr.recordedAt,
            hr.startDate ?? null,
            hr.endDate ?? null,
            hr.nextDueAt ?? null,
            hr.notes ?? null,
            hr.createdAt,
            hr.updatedAt,
            hr.deletedAt ?? null,
          ]
        );
      }

      for (const k of data.medicineKitItems) {
        await driver.runAsync(
          `INSERT INTO medicine_kit_items (id, name, quantity, unit, low_stock_threshold, expires_at, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            k.id,
            k.name,
            k.quantity,
            k.unit,
            k.lowStockThreshold,
            k.expiresAt ?? null,
            k.notes ?? null,
            k.createdAt,
            k.updatedAt,
            k.deletedAt ?? null,
          ]
        );
      }

      for (const u of data.medicineUsageLogs) {
        await driver.runAsync(
          `INSERT INTO medicine_kit_usage (id, item_id, quantity_used, used_at, health_record_id, notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            u.id,
            u.itemId,
            u.quantityUsed,
            u.usedAt,
            u.healthRecordId ?? null,
            u.notes ?? null,
            u.createdAt,
          ]
        );
      }

      for (const fs of data.feedSupplies) {
        await driver.runAsync(
          `INSERT INTO feed_supplies (id, name, category, quantity, unit, low_stock_threshold, cost_per_unit_cents, last_restocked_at, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            fs.id,
            fs.name,
            fs.category,
            fs.quantity,
            fs.unit,
            fs.lowStockThreshold,
            fs.costPerUnitCents,
            fs.lastRestockedAt ?? null,
            fs.notes ?? null,
            fs.createdAt,
            fs.updatedAt,
            fs.deletedAt ?? null,
          ]
        );
      }

      for (const fc of data.feedConsumptionLogs) {
        await driver.runAsync(
          `INSERT INTO feed_consumption_logs (id, supply_id, coop_id, group_id, hen_id, quantity_used, estimated_cost_cents, logged_at, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            fc.id,
            fc.supplyId,
            fc.coopId ?? null,
            fc.groupId ?? null,
            fc.henId ?? null,
            fc.quantityUsed,
            fc.estimatedCostCents ?? 0,
            fc.loggedAt,
            fc.notes ?? null,
            fc.createdAt,
            fc.updatedAt,
            fc.deletedAt ?? null,
          ]
        );
      }

      for (const fm of data.feedMovements) {
        await driver.runAsync(
          `INSERT INTO feed_inventory_movements (id, supply_id, movement_type, quantity_delta, total_cost_cents, supplier, occurred_at, notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            fm.id,
            fm.supplyId,
            fm.movementType,
            fm.quantityDelta,
            fm.totalCostCents,
            fm.supplier ?? null,
            fm.occurredAt,
            fm.notes ?? null,
            fm.createdAt,
          ]
        );
      }

      for (const wc of data.waterCareLogs) {
        await driver.runAsync(
          `INSERT INTO water_care_logs (id, coop_id, care_type, logged_at, logged_time, notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            wc.id,
            wc.coopId ?? null,
            wc.careType,
            wc.loggedAt,
            wc.loggedTime ?? null,
            wc.notes ?? null,
            wc.createdAt,
          ]
        );
      }

      for (const b of data.buyers) {
        await driver.runAsync(
          `INSERT INTO buyers (
            id, name, phone, email, address_note, preferred_pack_size, notes,
            is_regular, customer_status, need_state, usual_quantity, quantity_unit,
            custom_unit_size, usual_egg_count, recurrence_frequency, custom_interval_days,
            preferred_day_of_week, agreed_pack_size, agreed_pack_price_cents,
            next_delivery_date, last_purchase_at, registered_at, default_payment_method,
            created_at, updated_at, deleted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            b.id,
            b.name,
            b.phone ?? null,
            b.email ?? null,
            b.addressNote ?? null,
            b.preferredPackSize ?? null,
            b.notes ?? null,
            b.isRegular ? 1 : 0,
            b.customerStatus ?? "active",
            b.needState ?? "needs",
            b.usualQuantity ?? null,
            b.quantityUnit ?? "dozen",
            b.customUnitSize ?? null,
            b.usualEggCount ?? null,
            b.recurrenceFrequency ?? null,
            b.customIntervalDays ?? null,
            b.preferredDayOfWeek ?? null,
            b.agreedPackSize ?? null,
            b.agreedPackPriceCents ?? null,
            b.nextDeliveryDate ?? null,
            b.lastPurchaseAt ?? null,
            b.registeredAt ?? b.createdAt.slice(0, 10),
            b.defaultPaymentMethod ?? null,
            b.createdAt,
            b.updatedAt,
            b.deletedAt ?? null,
          ]
        );
      }

      for (const o of data.orders) {
        await driver.runAsync(
          `INSERT INTO orders (id, buyer_id, buyer_name_note, order_date, due_date, due_time, egg_quantity, agreed_total_cents, delivered_egg_quantity, delivered_at, sale_id, status, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            o.id,
            o.buyerId,
            o.buyerNameNote ?? null,
            o.orderDate,
            o.dueDate ?? null,
            o.dueTime ?? null,
            o.eggQuantity,
            o.agreedTotalCents,
            o.deliveredEggQuantity ?? null,
            o.deliveredAt ?? null,
            o.saleId ?? null,
            o.status,
            o.notes ?? null,
            o.createdAt,
            o.updatedAt,
            o.deletedAt ?? null,
          ]
        );
      }

      for (const s of data.sales) {
        await driver.runAsync(
          `INSERT INTO sales (id, buyer_id, order_id, delivery_plan_id, is_recurring_delivery, sold_at, egg_quantity, unit_pack_size, unit_pack_price_cents, total_cents, paid_cents, payment_status, is_cancelled, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            s.id,
            s.buyerId ?? null,
            s.orderId ?? null,
            s.deliveryPlanId ?? null,
            s.isRecurringDelivery ? 1 : 0,
            s.soldAt,
            s.eggQuantity,
            s.unitPackSize,
            s.unitPackPriceCents,
            s.totalCents,
            s.paidCents,
            s.paymentStatus,
            s.isCancelled ? 1 : 0,
            s.notes ?? null,
            s.createdAt,
            s.updatedAt,
            s.deletedAt ?? null,
          ]
        );
      }

      for (const dp of data.deliveryPlans ?? []) {
        await driver.runAsync(
          `INSERT INTO delivery_plans (id, buyer_id, scheduled_date, planned_eggs, prep_status, sale_id, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            dp.id,
            dp.buyerId,
            dp.scheduledDate,
            dp.plannedEggs,
            dp.prepStatus,
            dp.saleId ?? null,
            dp.notes ?? null,
            dp.createdAt,
            dp.updatedAt,
            dp.deletedAt ?? null,
          ]
        );
      }

      for (const ev of data.buyerHistoryEvents ?? []) {
        await driver.runAsync(
          `INSERT INTO buyer_history_events (id, buyer_id, event_type, previous_value, new_value, egg_quantity, amount_cents, sale_id, payment_id, notes, occurred_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            ev.id,
            ev.buyerId,
            ev.eventType,
            ev.previousValue ?? null,
            ev.newValue ?? null,
            ev.eggQuantity ?? null,
            ev.amountCents ?? null,
            ev.saleId ?? null,
            ev.paymentId ?? null,
            ev.notes ?? null,
            ev.occurredAt,
            ev.createdAt,
          ]
        );
      }

      for (const p of data.payments) {
        await driver.runAsync(
          `INSERT INTO payments (id, buyer_id, sale_id, order_id, amount_cents, paid_at, method, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            p.id,
            p.buyerId ?? null,
            p.saleId ?? null,
            p.orderId ?? null,
            p.amountCents,
            p.paidAt,
            p.method,
            p.notes ?? null,
            p.createdAt,
            p.updatedAt,
            p.deletedAt ?? null,
          ]
        );
      }

      for (const ex of data.expenses) {
        await driver.runAsync(
          `INSERT INTO expenses (id, category, custom_category, coop_id, title, amount_cents, incurred_at, supplier, source_movement_id, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            ex.id,
            ex.category,
            ex.customCategory ?? null,
            ex.coopId ?? null,
            ex.title,
            ex.amountCents,
            ex.incurredAt,
            ex.supplier ?? null,
            ex.sourceMovementId ?? null,
            ex.notes ?? null,
            ex.createdAt,
            ex.updatedAt,
            ex.deletedAt ?? null,
          ]
        );
      }

      for (const r of data.reminders) {
        await driver.runAsync(
          `INSERT INTO reminders (id, title, category, due_at, due_time, frequency, custom_interval_days, target_type, target_id, notification_id, is_completed, is_cancelled, completed_at, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.id,
            r.title,
            r.category,
            r.dueAt,
            r.dueTime ?? null,
            r.frequency,
            r.customIntervalDays ?? null,
            r.targetType ?? null,
            r.targetId ?? null,
            r.notificationId ?? null,
            r.isCompleted ? 1 : 0,
            r.isCancelled ? 1 : 0,
            r.completedAt ?? null,
            r.notes ?? null,
            r.createdAt,
            r.updatedAt,
            r.deletedAt ?? null,
          ]
        );
      }

      for (const fh of data.flockHistory) {
        await driver.runAsync(
          `INSERT INTO flock_history (id, entity_type, entity_id, coop_id, event_type, quantity_delta, reason, summary, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            fh.id,
            fh.entityType,
            fh.entityId,
            fh.coopId ?? null,
            fh.eventType,
            fh.quantityDelta ?? null,
            fh.reason ?? null,
            fh.summary,
            fh.createdAt,
          ]
        );
      }
    });

    const creditsRepo = new CreditsRepository(this.safetyStore, CREDITS_STORAGE_KEY);
    const collectionRepo = new CollectionRepository(
      this.safetyStore,
      creditsRepo,
      COLLECTION_STORAGE_KEY
    );
    if (data.creditsState) {
      await creditsRepo.restoreState(data.creditsState);
    }
    if (data.chickenCollection) {
      await collectionRepo.restoreState(data.chickenCollection);
    }
  }

  async importNonDuplicateData(
    payload: FlockBackupPayload
  ): Promise<{ addedRecords: number }> {
    const current = await this.createFullBackup();
    const coops = mergeUniqueById(current.data.coops, payload.data.coops);
    return { addedRecords: coops.addedCount };
  }

  async getLastBackupMeta(): Promise<LastBackupMeta | null> {
    const raw = await AsyncStorage.getItem(LAST_BACKUP_META_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as LastBackupMeta;
    } catch {
      return null;
    }
  }

  async saveLastBackupMeta(meta: LastBackupMeta): Promise<void> {
    await AsyncStorage.setItem(LAST_BACKUP_META_KEY, JSON.stringify(meta));
  }
}

export const backupAdapter: BackupAdapter =
  Platform.OS === "web" ? new KeyValueBackupAdapter() : new SqliteBackupAdapter();

export async function saveExportedFile(
  filename: string,
  content: string,
  mimeType: string
): Promise<{ saved: boolean; sizeBytes: number }> {
  const blob = new Blob([content], { type: mimeType });
  const sizeBytes = blob.size;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { saved: true, sizeBytes };
}

export async function pickBackupJsonFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json,text/plain";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      try {
        const text = await file.text();
        resolve(text);
      } catch {
        resolve(null);
      }
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}
