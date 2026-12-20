import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import {
  inlinePhotoForBackup,
  persistHenPhoto,
  type PhotoRuntimeDeps,
} from "../platform/photoStorage";
import {
  AsyncStorage,
  createRuntimeBackendProxy,
  isNativePlatformRuntime,
} from "../platform/webStorage";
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
  normalizeUiScalePreference,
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
      uiScale: normalizeUiScalePreference(data.settings?.uiScale),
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

function mapCoopRow(r: Record<string, unknown>): Coop {
  return {
    id: String(r.id),
    name: String(r.name),
    capacity: Number(r.capacity ?? 0),
    locationNote: r.location_note !== null && r.location_note !== undefined ? String(r.location_note) : null,
    managementMode: String(r.management_mode) as Coop["managementMode"],
    isActive: Number(r.is_active ?? 1) === 1,
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at !== null && r.deleted_at !== undefined ? String(r.deleted_at) : null,
  };
}

function mapFlockGroupRow(r: Record<string, unknown>): FlockGroup {
  return {
    id: String(r.id),
    coopId: String(r.coop_id),
    name: String(r.name),
    breed: String(r.breed ?? ""),
    birdCount: Number(r.bird_count ?? 0),
    purpose: String(r.purpose) as FlockGroup["purpose"],
    acquiredAt: String(r.acquired_at),
    approxAgeMonths:
      r.approx_age_months !== null && r.approx_age_months !== undefined
        ? Number(r.approx_age_months)
        : null,
    hatchDate: r.hatch_date !== null && r.hatch_date !== undefined ? String(r.hatch_date) : null,
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at !== null && r.deleted_at !== undefined ? String(r.deleted_at) : null,
  };
}

function mapHenRow(r: Record<string, unknown>): Hen {
  return {
    id: String(r.id),
    coopId: String(r.coop_id),
    groupId: r.group_id !== null && r.group_id !== undefined ? String(r.group_id) : null,
    name: r.name !== null && r.name !== undefined ? String(r.name) : null,
    ringCode: r.ring_code !== null && r.ring_code !== undefined ? String(r.ring_code) : "",
    photoUri: r.photo_uri !== null && r.photo_uri !== undefined ? String(r.photo_uri) : null,
    breed: String(r.breed ?? ""),
    sex: String(r.sex ?? "female") as Hen["sex"],
    hatchDate: r.hatch_date !== null && r.hatch_date !== undefined ? String(r.hatch_date) : null,
    approxAgeMonths:
      r.approx_age_months !== null && r.approx_age_months !== undefined
        ? Number(r.approx_age_months)
        : null,
    acquiredAt: r.acquired_at !== null && r.acquired_at !== undefined ? String(r.acquired_at) : null,
    status: String(r.status ?? "active") as Hen["status"],
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at !== null && r.deleted_at !== undefined ? String(r.deleted_at) : null,
  };
}

function mapEggCollectionRow(r: Record<string, unknown>): EggCollection {
  return {
    id: String(r.id),
    coopId: r.coop_id !== null && r.coop_id !== undefined ? String(r.coop_id) : null,
    groupId: r.group_id !== null && r.group_id !== undefined ? String(r.group_id) : null,
    henId: r.hen_id !== null && r.hen_id !== undefined ? String(r.hen_id) : null,
    collectedAt: String(r.collected_at),
    collectedTime:
      r.collected_time !== null && r.collected_time !== undefined
        ? String(r.collected_time)
        : null,
    quantity: Number(r.quantity ?? 0),
    brokenCount: Number(r.broken_count ?? 0),
    dirtyCount: Number(r.dirty_count ?? 0),
    entryKind: (r.entry_kind ? String(r.entry_kind) : "collection") as EggCollection["entryKind"],
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at !== null && r.deleted_at !== undefined ? String(r.deleted_at) : null,
  };
}

function mapEggMovementRow(r: Record<string, unknown>): EggInventoryMovement {
  return {
    id: String(r.id),
    movementType: String(r.movement_type) as EggInventoryMovement["movementType"],
    quantity: Number(r.quantity ?? 0),
    occurredAt: String(r.occurred_at),
    referenceType: String(r.reference_type ?? "manual") as EggInventoryMovement["referenceType"],
    referenceId:
      r.reference_id !== null && r.reference_id !== undefined ? String(r.reference_id) : null,
    coopId: r.coop_id !== null && r.coop_id !== undefined ? String(r.coop_id) : null,
    groupId: r.group_id !== null && r.group_id !== undefined ? String(r.group_id) : null,
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: r.updated_at !== null && r.updated_at !== undefined ? String(r.updated_at) : null,
  };
}

function mapHealthRecordRow(r: Record<string, unknown>): HealthRecord {
  return {
    id: String(r.id),
    targetType: String(r.target_type) as HealthRecord["targetType"],
    targetId: String(r.target_id),
    type: String(r.type) as HealthRecord["type"],
    title: String(r.title),
    symptoms: r.symptoms !== null && r.symptoms !== undefined ? String(r.symptoms) : null,
    severity: String(r.severity ?? "medium") as HealthRecord["severity"],
    medication: r.medication !== null && r.medication !== undefined ? String(r.medication) : null,
    dosage: r.dosage !== null && r.dosage !== undefined ? String(r.dosage) : null,
    withdrawalDays:
      r.withdrawal_days !== null && r.withdrawal_days !== undefined
        ? Number(r.withdrawal_days)
        : null,
    status: String(r.status ?? "active") as HealthRecord["status"],
    recordedAt: String(r.recorded_at),
    startDate: r.start_date !== null && r.start_date !== undefined ? String(r.start_date) : null,
    endDate: r.end_date !== null && r.end_date !== undefined ? String(r.end_date) : null,
    nextDueAt: r.next_due_at !== null && r.next_due_at !== undefined ? String(r.next_due_at) : null,
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at !== null && r.deleted_at !== undefined ? String(r.deleted_at) : null,
  };
}

function mapMedicineKitItemRow(r: Record<string, unknown>): MedicineKitItem {
  return {
    id: String(r.id),
    name: String(r.name),
    quantity: Number(r.quantity ?? 0),
    unit: String(r.unit ?? "unit") as MedicineKitItem["unit"],
    lowStockThreshold: Number(r.low_stock_threshold ?? 0),
    expiresAt: r.expires_at !== null && r.expires_at !== undefined ? String(r.expires_at) : null,
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at !== null && r.deleted_at !== undefined ? String(r.deleted_at) : null,
  };
}

function mapMedicineUsageRow(r: Record<string, unknown>): MedicineUsageLog {
  return {
    id: String(r.id),
    itemId: String(r.item_id),
    quantityUsed: Number(r.quantity_used ?? 0),
    usedAt: String(r.used_at),
    healthRecordId:
      r.health_record_id !== null && r.health_record_id !== undefined
        ? String(r.health_record_id)
        : null,
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
  };
}

function mapFeedSupplyRow(r: Record<string, unknown>): FeedSupply {
  return {
    id: String(r.id),
    name: String(r.name),
    category: String(r.category) as FeedSupply["category"],
    quantity: Number(r.quantity ?? 0),
    unit: String(r.unit ?? "kg") as FeedSupply["unit"],
    lowStockThreshold: Number(r.low_stock_threshold ?? 0),
    costPerUnitCents: Number(r.cost_per_unit_cents ?? 0),
    lastRestockedAt:
      r.last_restocked_at !== null && r.last_restocked_at !== undefined
        ? String(r.last_restocked_at)
        : null,
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at !== null && r.deleted_at !== undefined ? String(r.deleted_at) : null,
  };
}

function mapFeedConsumptionRow(r: Record<string, unknown>): FeedConsumptionLog {
  return {
    id: String(r.id),
    supplyId: String(r.supply_id),
    coopId: r.coop_id !== null && r.coop_id !== undefined ? String(r.coop_id) : null,
    groupId: r.group_id !== null && r.group_id !== undefined ? String(r.group_id) : null,
    henId: r.hen_id !== null && r.hen_id !== undefined ? String(r.hen_id) : null,
    quantityUsed: Number(r.quantity_used ?? 0),
    estimatedCostCents: Number(r.estimated_cost_cents ?? 0),
    loggedAt: String(r.logged_at),
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at !== null && r.deleted_at !== undefined ? String(r.deleted_at) : null,
  };
}

function mapFeedMovementRow(r: Record<string, unknown>): FeedInventoryMovement {
  return {
    id: String(r.id),
    supplyId: String(r.supply_id),
    movementType: String(r.movement_type) as FeedInventoryMovement["movementType"],
    quantityDelta: Number(r.quantity_delta ?? 0),
    totalCostCents: Number(r.total_cost_cents ?? 0),
    supplier: r.supplier !== null && r.supplier !== undefined ? String(r.supplier) : null,
    occurredAt: String(r.occurred_at),
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
  };
}

function mapWaterCareRow(r: Record<string, unknown>): WaterCareLog {
  return {
    id: String(r.id),
    coopId: r.coop_id !== null && r.coop_id !== undefined ? String(r.coop_id) : null,
    careType: String(r.care_type) as WaterCareLog["careType"],
    loggedAt: String(r.logged_at),
    loggedTime:
      r.logged_time !== null && r.logged_time !== undefined ? String(r.logged_time) : null,
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
  };
}

function mapBuyerRow(r: Record<string, unknown>): Buyer {
  return {
    id: String(r.id),
    name: String(r.name),
    phone: r.phone !== null && r.phone !== undefined ? String(r.phone) : null,
    email: r.email !== null && r.email !== undefined ? String(r.email) : null,
    addressNote:
      r.address_note !== null && r.address_note !== undefined ? String(r.address_note) : null,
    preferredPackSize:
      r.preferred_pack_size !== null && r.preferred_pack_size !== undefined
        ? Number(r.preferred_pack_size)
        : null,
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    isRegular: Number(r.is_regular ?? 0) === 1,
    customerStatus: (r.customer_status
      ? String(r.customer_status)
      : "active") as Buyer["customerStatus"],
    needState: (r.need_state ? String(r.need_state) : "needs") as Buyer["needState"],
    usualQuantity:
      r.usual_quantity !== null && r.usual_quantity !== undefined
        ? Number(r.usual_quantity)
        : null,
    quantityUnit: (r.quantity_unit
      ? String(r.quantity_unit)
      : "dozen") as Buyer["quantityUnit"],
    customUnitSize:
      r.custom_unit_size !== null && r.custom_unit_size !== undefined
        ? Number(r.custom_unit_size)
        : null,
    usualEggCount:
      r.usual_egg_count !== null && r.usual_egg_count !== undefined
        ? Number(r.usual_egg_count)
        : null,
    recurrenceFrequency: r.recurrence_frequency
      ? (String(r.recurrence_frequency) as Buyer["recurrenceFrequency"])
      : null,
    customIntervalDays:
      r.custom_interval_days !== null && r.custom_interval_days !== undefined
        ? Number(r.custom_interval_days)
        : null,
    preferredDayOfWeek:
      r.preferred_day_of_week !== null && r.preferred_day_of_week !== undefined
        ? Number(r.preferred_day_of_week)
        : null,
    agreedPackSize:
      r.agreed_pack_size !== null && r.agreed_pack_size !== undefined
        ? Number(r.agreed_pack_size)
        : null,
    agreedPackPriceCents:
      r.agreed_pack_price_cents !== null && r.agreed_pack_price_cents !== undefined
        ? Number(r.agreed_pack_price_cents)
        : null,
    nextDeliveryDate:
      r.next_delivery_date !== null && r.next_delivery_date !== undefined
        ? String(r.next_delivery_date)
        : null,
    lastPurchaseAt:
      r.last_purchase_at !== null && r.last_purchase_at !== undefined
        ? String(r.last_purchase_at)
        : null,
    registeredAt:
      r.registered_at !== null && r.registered_at !== undefined
        ? String(r.registered_at)
        : null,
    defaultPaymentMethod: r.default_payment_method
      ? (String(r.default_payment_method) as Buyer["defaultPaymentMethod"])
      : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at !== null && r.deleted_at !== undefined ? String(r.deleted_at) : null,
  };
}

function mapOrderRow(r: Record<string, unknown>): Order {
  return {
    id: String(r.id),
    buyerId: String(r.buyer_id),
    buyerNameNote:
      r.buyer_name_note !== null && r.buyer_name_note !== undefined
        ? String(r.buyer_name_note)
        : null,
    orderDate: String(r.order_date),
    dueDate: r.due_date !== null && r.due_date !== undefined ? String(r.due_date) : null,
    dueTime: r.due_time !== null && r.due_time !== undefined ? String(r.due_time) : null,
    eggQuantity: Number(r.egg_quantity ?? 0),
    agreedTotalCents: Number(r.agreed_total_cents ?? 0),
    deliveredEggQuantity:
      r.delivered_egg_quantity !== null && r.delivered_egg_quantity !== undefined
        ? Number(r.delivered_egg_quantity)
        : null,
    deliveredAt:
      r.delivered_at !== null && r.delivered_at !== undefined ? String(r.delivered_at) : null,
    saleId: r.sale_id !== null && r.sale_id !== undefined ? String(r.sale_id) : null,
    status: String(r.status ?? "pending") as Order["status"],
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at !== null && r.deleted_at !== undefined ? String(r.deleted_at) : null,
  };
}

function mapSaleRow(r: Record<string, unknown>): Sale {
  return {
    id: String(r.id),
    buyerId: r.buyer_id !== null && r.buyer_id !== undefined ? String(r.buyer_id) : null,
    orderId: r.order_id !== null && r.order_id !== undefined ? String(r.order_id) : null,
    deliveryPlanId:
      r.delivery_plan_id !== null && r.delivery_plan_id !== undefined
        ? String(r.delivery_plan_id)
        : null,
    isRecurringDelivery: Number(r.is_recurring_delivery ?? 0) === 1,
    soldAt: String(r.sold_at),
    eggQuantity: Number(r.egg_quantity ?? 0),
    unitPackSize: Number(r.unit_pack_size ?? 12),
    unitPackPriceCents: Number(r.unit_pack_price_cents ?? 0),
    totalCents: Number(r.total_cents ?? 0),
    paidCents: Number(r.paid_cents ?? 0),
    paymentStatus: String(r.payment_status ?? "pending") as Sale["paymentStatus"],
    isCancelled: Number(r.is_cancelled ?? 0) === 1,
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at !== null && r.deleted_at !== undefined ? String(r.deleted_at) : null,
  };
}

function mapPaymentRow(r: Record<string, unknown>): Payment {
  return {
    id: String(r.id),
    buyerId: r.buyer_id !== null && r.buyer_id !== undefined ? String(r.buyer_id) : null,
    saleId: r.sale_id !== null && r.sale_id !== undefined ? String(r.sale_id) : null,
    orderId: r.order_id !== null && r.order_id !== undefined ? String(r.order_id) : null,
    amountCents: Number(r.amount_cents ?? 0),
    paidAt: String(r.paid_at),
    method: String(r.method ?? "cash") as Payment["method"],
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at !== null && r.deleted_at !== undefined ? String(r.deleted_at) : null,
  };
}

function mapExpenseRow(r: Record<string, unknown>): Expense {
  return {
    id: String(r.id),
    category: String(r.category) as Expense["category"],
    customCategory:
      r.custom_category !== null && r.custom_category !== undefined
        ? String(r.custom_category)
        : null,
    coopId: r.coop_id !== null && r.coop_id !== undefined ? String(r.coop_id) : null,
    title: String(r.title),
    amountCents: Number(r.amount_cents ?? 0),
    incurredAt: String(r.incurred_at),
    supplier: r.supplier !== null && r.supplier !== undefined ? String(r.supplier) : null,
    sourceMovementId:
      r.source_movement_id !== null && r.source_movement_id !== undefined
        ? String(r.source_movement_id)
        : null,
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at !== null && r.deleted_at !== undefined ? String(r.deleted_at) : null,
  };
}

function mapDeliveryPlanRow(r: Record<string, unknown>): DeliveryPlanEntry {
  return {
    id: String(r.id),
    buyerId: String(r.buyer_id),
    scheduledDate: String(r.scheduled_date),
    plannedEggs: Number(r.planned_eggs ?? 0),
    prepStatus: String(r.prep_status ?? "pending") as DeliveryPlanEntry["prepStatus"],
    saleId: r.sale_id !== null && r.sale_id !== undefined ? String(r.sale_id) : null,
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at !== null && r.deleted_at !== undefined ? String(r.deleted_at) : null,
  };
}

function mapBuyerHistoryEventRow(r: Record<string, unknown>): BuyerHistoryEvent {
  return {
    id: String(r.id),
    buyerId: String(r.buyer_id),
    eventType: String(r.event_type) as BuyerHistoryEvent["eventType"],
    previousValue:
      r.previous_value !== null && r.previous_value !== undefined
        ? String(r.previous_value)
        : null,
    newValue: r.new_value !== null && r.new_value !== undefined ? String(r.new_value) : null,
    eggQuantity:
      r.egg_quantity !== null && r.egg_quantity !== undefined ? Number(r.egg_quantity) : null,
    amountCents:
      r.amount_cents !== null && r.amount_cents !== undefined ? Number(r.amount_cents) : null,
    saleId: r.sale_id !== null && r.sale_id !== undefined ? String(r.sale_id) : null,
    paymentId: r.payment_id !== null && r.payment_id !== undefined ? String(r.payment_id) : null,
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    occurredAt: String(r.occurred_at),
    createdAt: String(r.created_at),
  };
}

function mapReminderRow(r: Record<string, unknown>): Reminder {
  return {
    id: String(r.id),
    title: String(r.title),
    category: String(r.category) as Reminder["category"],
    dueAt: String(r.due_at),
    dueTime: r.due_time !== null && r.due_time !== undefined ? String(r.due_time) : null,
    frequency: String(r.frequency ?? "once") as Reminder["frequency"],
    customIntervalDays:
      r.custom_interval_days !== null && r.custom_interval_days !== undefined
        ? Number(r.custom_interval_days)
        : null,
    targetType: r.target_type ? (String(r.target_type) as Reminder["targetType"]) : null,
    targetId: r.target_id !== null && r.target_id !== undefined ? String(r.target_id) : null,
    notificationId:
      r.notification_id !== null && r.notification_id !== undefined
        ? String(r.notification_id)
        : null,
    isCompleted: Number(r.is_completed ?? 0) === 1,
    isCancelled: Number(r.is_cancelled ?? 0) === 1,
    completedAt:
      r.completed_at !== null && r.completed_at !== undefined ? String(r.completed_at) : null,
    notes: r.notes !== null && r.notes !== undefined ? String(r.notes) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    deletedAt: r.deleted_at !== null && r.deleted_at !== undefined ? String(r.deleted_at) : null,
  };
}

function mapFlockHistoryRow(r: Record<string, unknown>): FlockHistoryEntry {
  return {
    id: String(r.id),
    entityType: String(r.entity_type) as FlockHistoryEntry["entityType"],
    entityId: String(r.entity_id),
    coopId: r.coop_id !== null && r.coop_id !== undefined ? String(r.coop_id) : null,
    eventType: String(r.event_type) as FlockHistoryEntry["eventType"],
    quantityDelta:
      r.quantity_delta !== null && r.quantity_delta !== undefined
        ? Number(r.quantity_delta)
        : null,
    reason: r.reason !== null && r.reason !== undefined ? String(r.reason) : null,
    summary: String(r.summary),
    createdAt: String(r.created_at),
  };
}

export class SqliteBackupAdapter implements BackupAdapter {
  private driver: DatabaseDriver | null = null;
  private safetyStore: KeyValueStore;
  private photoDeps?: PhotoRuntimeDeps;

  constructor(
    driver?: DatabaseDriver,
    safetyStore: KeyValueStore = AsyncStorage,
    photoDeps?: PhotoRuntimeDeps
  ) {
    if (driver) this.driver = driver;
    this.safetyStore = safetyStore;
    this.photoDeps = photoDeps;
  }

  private async ensureDriver(): Promise<DatabaseDriver> {
    if (!this.driver) {
      this.driver = await ExpoSqliteDriver.open("flock.db");
      await runMigrations(this.driver);
    }
    return this.driver;
  }

  private async loadNormalizedSettings(driver: DatabaseDriver): Promise<AppSettings> {
    let rawValue = await this.safetyStore.getItem("flock:app_settings:v1");
    if (!rawValue) {
      try {
        const settingsRow = await driver.getFirstAsync<{ value: string }>(
          "SELECT value FROM app_settings WHERE key = 'flock:app_settings:v1'"
        );
        rawValue = settingsRow?.value ?? null;
      } catch {
        rawValue = null;
      }
    }
    let rawSettings: Partial<AppSettings> = DEFAULT_APP_SETTINGS;
    if (rawValue) {
      try {
        rawSettings = JSON.parse(rawValue) as Partial<AppSettings>;
      } catch {
        rawSettings = DEFAULT_APP_SETTINGS;
      }
    }
    return {
      ...DEFAULT_APP_SETTINGS,
      ...rawSettings,
      eggPricing: {
        ...DEFAULT_APP_SETTINGS.eggPricing,
        ...(rawSettings.eggPricing ?? {}),
      },
      dailyEggReminder: {
        ...DEFAULT_APP_SETTINGS.dailyEggReminder,
        ...(rawSettings.dailyEggReminder ?? {}),
      },
      collectionReminder: normalizeCollectionReminderConfig(rawSettings.collectionReminder),
      dashboardLayout: normalizeDashboardLayout(rawSettings.dashboardLayout),
      uiScale: normalizeUiScalePreference(rawSettings.uiScale),
      schemaVersion: LATEST_SCHEMA_VERSION,
    };
  }

  private async preparePortableHensPhotos(hens: Hen[]): Promise<Hen[]> {
    const out: Hen[] = [];
    for (const hen of hens) {
      if (!hen.photoUri) {
        out.push(hen);
        continue;
      }
      const portableUri = await inlinePhotoForBackup(hen.photoUri, this.photoDeps);
      out.push({
        ...hen,
        photoUri: portableUri,
      });
    }
    return out;
  }

  private async normalizeHensPhotosForStorage(hens: Hen[]): Promise<Hen[]> {
    const out: Hen[] = [];
    for (const hen of hens) {
      if (!hen.photoUri) {
        out.push(hen);
        continue;
      }
      const persistedUri = await persistHenPhoto(hen.photoUri, hen.id, this.photoDeps);
      out.push({
        ...hen,
        photoUri: persistedUri,
      });
    }
    return out;
  }

  async createFullBackup(): Promise<FlockBackupPayload> {
    const driver = await this.ensureDriver();
    const settings = await this.loadNormalizedSettings(driver);

    const [
      coopRows,
      groupRows,
      henRows,
      collectionRows,
      eggMovementRows,
      healthRows,
      kitItemRows,
      kitUsageRows,
      feedSupplyRows,
      feedConsumptionRows,
      feedMovementRows,
      waterCareRows,
      buyerRows,
      orderRows,
      saleRows,
      paymentRows,
      expenseRows,
      deliveryPlanRows,
      buyerHistoryRows,
      reminderRows,
      flockHistoryRows,
    ] = await Promise.all([
      driver.getAllAsync<Record<string, unknown>>(
        "SELECT * FROM coops WHERE id NOT LIKE 'demo-%'"
      ),
      driver.getAllAsync<Record<string, unknown>>(
        "SELECT * FROM flock_groups WHERE id NOT LIKE 'demo-%'"
      ),
      driver.getAllAsync<Record<string, unknown>>(
        "SELECT * FROM hens WHERE id NOT LIKE 'demo-%'"
      ),
      driver.getAllAsync<Record<string, unknown>>(
        "SELECT * FROM egg_collections WHERE id NOT LIKE 'demo-%'"
      ),
      driver.getAllAsync<Record<string, unknown>>(
        "SELECT * FROM egg_inventory_movements"
      ),
      driver.getAllAsync<Record<string, unknown>>(
        "SELECT * FROM health_records WHERE id NOT LIKE 'demo-%'"
      ),
      driver.getAllAsync<Record<string, unknown>>("SELECT * FROM medicine_kit_items"),
      driver.getAllAsync<Record<string, unknown>>("SELECT * FROM medicine_kit_usage"),
      driver.getAllAsync<Record<string, unknown>>("SELECT * FROM feed_supplies"),
      driver.getAllAsync<Record<string, unknown>>("SELECT * FROM feed_consumption_logs"),
      driver.getAllAsync<Record<string, unknown>>("SELECT * FROM feed_inventory_movements"),
      driver.getAllAsync<Record<string, unknown>>("SELECT * FROM water_care_logs"),
      driver.getAllAsync<Record<string, unknown>>(
        "SELECT * FROM buyers WHERE id NOT LIKE 'demo-%' AND id != 'occasional'"
      ),
      driver.getAllAsync<Record<string, unknown>>(
        "SELECT * FROM orders WHERE id NOT LIKE 'demo-%'"
      ),
      driver.getAllAsync<Record<string, unknown>>(
        "SELECT * FROM sales WHERE id NOT LIKE 'demo-%'"
      ),
      driver.getAllAsync<Record<string, unknown>>(
        "SELECT * FROM payments WHERE id NOT LIKE 'demo-%'"
      ),
      driver.getAllAsync<Record<string, unknown>>(
        "SELECT * FROM expenses WHERE id NOT LIKE 'demo-%'"
      ),
      driver.getAllAsync<Record<string, unknown>>("SELECT * FROM delivery_plans"),
      driver.getAllAsync<Record<string, unknown>>("SELECT * FROM buyer_history_events"),
      driver.getAllAsync<Record<string, unknown>>(
        "SELECT * FROM reminders WHERE id NOT LIKE 'demo-%'"
      ),
      driver.getAllAsync<Record<string, unknown>>("SELECT * FROM flock_history"),
    ]);

    const rawHens = henRows.map(mapHenRow);
    const portableHens = await this.preparePortableHensPhotos(rawHens);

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
        coops: coopRows.map(mapCoopRow),
        flockGroups: groupRows.map(mapFlockGroupRow),
        hens: portableHens,
        eggCollections: collectionRows.map(mapEggCollectionRow),
        eggMovements: eggMovementRows.map(mapEggMovementRow),
        healthRecords: healthRows.map(mapHealthRecordRow),
        medicineKitItems: kitItemRows.map(mapMedicineKitItemRow),
        medicineUsageLogs: kitUsageRows.map(mapMedicineUsageRow),
        feedSupplies: feedSupplyRows.map(mapFeedSupplyRow),
        feedConsumptionLogs: feedConsumptionRows.map(mapFeedConsumptionRow),
        feedMovements: feedMovementRows.map(mapFeedMovementRow),
        waterCareLogs: waterCareRows.map(mapWaterCareRow),
        buyers: buyerRows.map(mapBuyerRow),
        orders: orderRows.map(mapOrderRow),
        sales: saleRows.map(mapSaleRow),
        payments: paymentRows.map(mapPaymentRow),
        expenses: expenseRows.map(mapExpenseRow),
        deliveryPlans: deliveryPlanRows.map(mapDeliveryPlanRow),
        buyerHistoryEvents: buyerHistoryRows.map(mapBuyerHistoryEventRow),
        reminders: reminderRows.map(mapReminderRow),
        flockHistory: flockHistoryRows.map(mapFlockHistoryRow),
        chickenCollection,
        creditsState,
      },
    };
  }

  private async insertEntitiesInTopologicalOrder(
    driver: DatabaseDriver,
    entities: {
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
      deliveryPlans: DeliveryPlanEntry[];
      buyerHistoryEvents: BuyerHistoryEvent[];
      payments: Payment[];
      expenses: Expense[];
      reminders: Reminder[];
      flockHistory: FlockHistoryEntry[];
    },
    validSets: {
      coopIds: Set<string>;
      groupIds: Set<string>;
      henIds: Set<string>;
      healthIds: Set<string>;
      kitIds: Set<string>;
      feedIds: Set<string>;
      buyerIds: Set<string>;
      orderIds: Set<string>;
      saleIds: Set<string>;
    },
    mode: "replace" | "ignore"
  ): Promise<void> {
    const verb = mode === "ignore" ? "INSERT OR IGNORE" : "INSERT";
    const now = new Date().toISOString();

    for (const c of entities.coops) {
      await driver.runAsync(
        `${verb} INTO coops (id, name, capacity, location_note, management_mode, is_active, notes, created_at, updated_at, deleted_at)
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

    for (const g of entities.flockGroups) {
      if (!validSets.coopIds.has(g.coopId)) continue;
      await driver.runAsync(
        `${verb} INTO flock_groups (id, coop_id, name, breed, bird_count, purpose, acquired_at, approx_age_months, hatch_date, notes, created_at, updated_at, deleted_at)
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

    for (const h of entities.hens) {
      if (!validSets.coopIds.has(h.coopId)) continue;
      const safeGroupId = h.groupId && validSets.groupIds.has(h.groupId) ? h.groupId : null;
      await driver.runAsync(
        `${verb} INTO hens (id, coop_id, group_id, name, ring_code, photo_uri, breed, sex, hatch_date, approx_age_months, acquired_at, status, notes, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          h.id,
          h.coopId,
          safeGroupId,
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

    for (const e of entities.eggCollections) {
      await driver.runAsync(
        `${verb} INTO egg_collections (id, coop_id, group_id, hen_id, collected_at, collected_time, quantity, broken_count, dirty_count, entry_kind, notes, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          e.id,
          e.coopId && validSets.coopIds.has(e.coopId) ? e.coopId : null,
          e.groupId && validSets.groupIds.has(e.groupId) ? e.groupId : null,
          e.henId && validSets.henIds.has(e.henId) ? e.henId : null,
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

    for (const m of entities.eggMovements) {
      await driver.runAsync(
        `${verb} INTO egg_inventory_movements (id, movement_type, quantity, occurred_at, reference_type, reference_id, coop_id, group_id, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          m.id,
          m.movementType,
          m.quantity,
          m.occurredAt,
          m.referenceType,
          m.referenceId ?? null,
          m.coopId && validSets.coopIds.has(m.coopId) ? m.coopId : null,
          m.groupId && validSets.groupIds.has(m.groupId) ? m.groupId : null,
          m.notes ?? null,
          m.createdAt,
          m.updatedAt ?? m.createdAt,
        ]
      );
    }

    for (const hr of entities.healthRecords) {
      await driver.runAsync(
        `${verb} INTO health_records (id, target_type, target_id, type, title, symptoms, severity, medication, dosage, withdrawal_days, status, recorded_at, start_date, end_date, next_due_at, notes, created_at, updated_at, deleted_at)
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

    for (const k of entities.medicineKitItems) {
      await driver.runAsync(
        `${verb} INTO medicine_kit_items (id, name, quantity, unit, low_stock_threshold, expires_at, notes, created_at, updated_at, deleted_at)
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

    for (const u of entities.medicineUsageLogs) {
      if (!validSets.kitIds.has(u.itemId)) continue;
      await driver.runAsync(
        `${verb} INTO medicine_kit_usage (id, item_id, quantity_used, used_at, health_record_id, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          u.id,
          u.itemId,
          u.quantityUsed,
          u.usedAt,
          u.healthRecordId && validSets.healthIds.has(u.healthRecordId) ? u.healthRecordId : null,
          u.notes ?? null,
          u.createdAt,
        ]
      );
    }

    for (const fs of entities.feedSupplies) {
      await driver.runAsync(
        `${verb} INTO feed_supplies (id, name, category, quantity, unit, low_stock_threshold, cost_per_unit_cents, last_restocked_at, notes, created_at, updated_at, deleted_at)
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

    for (const fc of entities.feedConsumptionLogs) {
      if (!validSets.feedIds.has(fc.supplyId)) continue;
      await driver.runAsync(
        `${verb} INTO feed_consumption_logs (id, supply_id, coop_id, group_id, hen_id, quantity_used, estimated_cost_cents, logged_at, notes, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          fc.id,
          fc.supplyId,
          fc.coopId && validSets.coopIds.has(fc.coopId) ? fc.coopId : null,
          fc.groupId && validSets.groupIds.has(fc.groupId) ? fc.groupId : null,
          fc.henId && validSets.henIds.has(fc.henId) ? fc.henId : null,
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

    for (const fm of entities.feedMovements) {
      if (!validSets.feedIds.has(fm.supplyId)) continue;
      await driver.runAsync(
        `${verb} INTO feed_inventory_movements (id, supply_id, movement_type, quantity_delta, total_cost_cents, supplier, occurred_at, notes, created_at)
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

    for (const wc of entities.waterCareLogs) {
      await driver.runAsync(
        `${verb} INTO water_care_logs (id, coop_id, care_type, logged_at, logged_time, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          wc.id,
          wc.coopId && validSets.coopIds.has(wc.coopId) ? wc.coopId : null,
          wc.careType,
          wc.loggedAt,
          wc.loggedTime ?? null,
          wc.notes ?? null,
          wc.createdAt,
        ]
      );
    }

    for (const b of entities.buyers) {
      await driver.runAsync(
        `${verb} INTO buyers (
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

    const needsOccasionalBuyer = entities.orders.some(
      (o) => !o.buyerId || o.buyerId === "occasional" || !validSets.buyerIds.has(o.buyerId)
    );
    if (needsOccasionalBuyer) {
      await driver.runAsync(
        `INSERT OR IGNORE INTO buyers (id, name, created_at, updated_at)
         VALUES ('occasional', 'Cliente ocasional', ?, ?)`,
        [now, now]
      );
    }

    for (const o of entities.orders) {
      const safeBuyerId =
        o.buyerId && (validSets.buyerIds.has(o.buyerId) || o.buyerId === "occasional")
          ? o.buyerId
          : "occasional";
      await driver.runAsync(
        `${verb} INTO orders (id, buyer_id, buyer_name_note, order_date, due_date, due_time, egg_quantity, agreed_total_cents, delivered_egg_quantity, delivered_at, sale_id, status, notes, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          o.id,
          safeBuyerId,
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

    for (const s of entities.sales) {
      const safeBuyerId =
        s.buyerId && (validSets.buyerIds.has(s.buyerId) || s.buyerId === "occasional")
          ? s.buyerId
          : null;
      await driver.runAsync(
        `${verb} INTO sales (id, buyer_id, order_id, delivery_plan_id, is_recurring_delivery, sold_at, egg_quantity, unit_pack_size, unit_pack_price_cents, total_cents, paid_cents, payment_status, is_cancelled, notes, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          s.id,
          safeBuyerId,
          s.orderId && validSets.orderIds.has(s.orderId) ? s.orderId : null,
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

    for (const dp of entities.deliveryPlans) {
      if (!validSets.buyerIds.has(dp.buyerId)) continue;
      await driver.runAsync(
        `INSERT OR IGNORE INTO delivery_plans (id, buyer_id, scheduled_date, planned_eggs, prep_status, sale_id, notes, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          dp.id,
          dp.buyerId,
          dp.scheduledDate,
          dp.plannedEggs,
          dp.prepStatus,
          dp.saleId && validSets.saleIds.has(dp.saleId) ? dp.saleId : null,
          dp.notes ?? null,
          dp.createdAt,
          dp.updatedAt,
          dp.deletedAt ?? null,
        ]
      );
    }

    for (const ev of entities.buyerHistoryEvents) {
      if (!validSets.buyerIds.has(ev.buyerId)) continue;
      await driver.runAsync(
        `${verb} INTO buyer_history_events (id, buyer_id, event_type, previous_value, new_value, egg_quantity, amount_cents, sale_id, payment_id, notes, occurred_at, created_at)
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

    for (const p of entities.payments) {
      await driver.runAsync(
        `${verb} INTO payments (id, buyer_id, sale_id, order_id, amount_cents, paid_at, method, notes, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.id,
          p.buyerId && validSets.buyerIds.has(p.buyerId) ? p.buyerId : null,
          p.saleId && validSets.saleIds.has(p.saleId) ? p.saleId : null,
          p.orderId && validSets.orderIds.has(p.orderId) ? p.orderId : null,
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

    for (const ex of entities.expenses) {
      await driver.runAsync(
        `INSERT OR IGNORE INTO expenses (id, category, custom_category, coop_id, title, amount_cents, incurred_at, supplier, source_movement_id, notes, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          ex.id,
          ex.category,
          ex.customCategory ?? null,
          ex.coopId && validSets.coopIds.has(ex.coopId) ? ex.coopId : null,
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

    for (const r of entities.reminders) {
      await driver.runAsync(
        `${verb} INTO reminders (id, title, category, due_at, due_time, frequency, custom_interval_days, target_type, target_id, notification_id, is_completed, is_cancelled, completed_at, notes, created_at, updated_at, deleted_at)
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

    for (const fh of entities.flockHistory) {
      await driver.runAsync(
        `${verb} INTO flock_history (id, entity_type, entity_id, coop_id, event_type, quantity_delta, reason, summary, created_at)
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
  }

  async restoreFullBackup(payload: FlockBackupPayload): Promise<void> {
    validateBackupPayload(JSON.stringify(payload));
    const safety = await this.createFullBackup();
    await this.safetyStore.setItem(AUTO_SAFETY_BACKUP_KEY, JSON.stringify(safety));

    const driver = await this.ensureDriver();
    const { data } = payload;

    // Normalize settings to Preferences
    const normalizedSettings: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      ...data.settings,
      eggPricing: {
        ...DEFAULT_APP_SETTINGS.eggPricing,
        ...(data.settings?.eggPricing ?? {}),
      },
      dailyEggReminder: {
        ...DEFAULT_APP_SETTINGS.dailyEggReminder,
        ...(data.settings?.dailyEggReminder ?? {}),
      },
      collectionReminder: normalizeCollectionReminderConfig(
        data.settings?.collectionReminder
      ),
      dashboardLayout: normalizeDashboardLayout(data.settings?.dashboardLayout),
      uiScale: normalizeUiScalePreference(data.settings?.uiScale),
      schemaVersion: LATEST_SCHEMA_VERSION,
    };

    // Extract/compress hen photos to Filesystem BEFORE entering SQLite transaction
    const normalizedHens = await this.normalizeHensPhotosForStorage(data.hens);

    const validSets = {
      coopIds: new Set(data.coops.map((c) => c.id)),
      groupIds: new Set(data.flockGroups.map((g) => g.id)),
      henIds: new Set(normalizedHens.map((h) => h.id)),
      healthIds: new Set(data.healthRecords.map((hr) => hr.id)),
      kitIds: new Set(data.medicineKitItems.map((k) => k.id)),
      feedIds: new Set(data.feedSupplies.map((fs) => fs.id)),
      buyerIds: new Set(data.buyers.map((b) => b.id)),
      orderIds: new Set(data.orders.map((o) => o.id)),
      saleIds: new Set(data.sales.map((s) => s.id)),
    };

    await driver.withTransactionAsync(async () => {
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

      await this.insertEntitiesInTopologicalOrder(
        driver,
        {
          coops: data.coops,
          flockGroups: data.flockGroups,
          hens: normalizedHens,
          eggCollections: data.eggCollections,
          eggMovements: data.eggMovements,
          healthRecords: data.healthRecords,
          medicineKitItems: data.medicineKitItems,
          medicineUsageLogs: data.medicineUsageLogs,
          feedSupplies: data.feedSupplies,
          feedConsumptionLogs: data.feedConsumptionLogs,
          feedMovements: data.feedMovements,
          waterCareLogs: data.waterCareLogs,
          buyers: data.buyers,
          orders: data.orders,
          sales: data.sales,
          deliveryPlans: data.deliveryPlans ?? [],
          buyerHistoryEvents: data.buyerHistoryEvents ?? [],
          payments: data.payments,
          expenses: data.expenses,
          reminders: data.reminders,
          flockHistory: data.flockHistory,
        },
        validSets,
        "replace"
      );
    });

    await this.safetyStore.setItem(
      "flock:app_settings:v1",
      JSON.stringify(normalizedSettings)
    );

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
    validateBackupPayload(JSON.stringify(payload));
    const driver = await this.ensureDriver();
    const current = await this.createFullBackup();
    const { data } = payload;

    const filterNew = <T extends { id: string }>(existing: T[], incoming: T[]): T[] => {
      const seen = new Set(existing.map((x) => x.id));
      return incoming.filter((item) => !seen.has(item.id));
    };

    const newCoops = filterNew(current.data.coops, data.coops);
    const newGroups = filterNew(current.data.flockGroups, data.flockGroups);
    const newRawHens = filterNew(current.data.hens, data.hens);
    const newHens = await this.normalizeHensPhotosForStorage(newRawHens);
    const newCollections = filterNew(current.data.eggCollections, data.eggCollections);
    const newEggMovements = filterNew(current.data.eggMovements, data.eggMovements);
    const newHealthRecords = filterNew(current.data.healthRecords, data.healthRecords);
    const newKitItems = filterNew(current.data.medicineKitItems, data.medicineKitItems);
    const newKitUsage = filterNew(current.data.medicineUsageLogs, data.medicineUsageLogs);
    const newFeedSupplies = filterNew(current.data.feedSupplies, data.feedSupplies);
    const newFeedConsumption = filterNew(
      current.data.feedConsumptionLogs,
      data.feedConsumptionLogs
    );
    const newFeedMovements = filterNew(current.data.feedMovements, data.feedMovements);
    const newWaterCareLogs = filterNew(current.data.waterCareLogs, data.waterCareLogs);
    const newBuyers = filterNew(current.data.buyers, data.buyers);
    const newOrders = filterNew(current.data.orders, data.orders);
    const newSales = filterNew(current.data.sales, data.sales);
    const newDeliveryPlans = filterNew(
      current.data.deliveryPlans ?? [],
      data.deliveryPlans ?? []
    );
    const newBuyerHistoryEvents = filterNew(
      current.data.buyerHistoryEvents ?? [],
      data.buyerHistoryEvents ?? []
    );
    const newPayments = filterNew(current.data.payments, data.payments);
    const newExpenses = filterNew(current.data.expenses, data.expenses);
    const newReminders = filterNew(current.data.reminders, data.reminders);
    const newFlockHistory = filterNew(current.data.flockHistory, data.flockHistory);

    const validSets = {
      coopIds: new Set([
        ...current.data.coops.map((x) => x.id),
        ...newCoops.map((x) => x.id),
      ]),
      groupIds: new Set([
        ...current.data.flockGroups.map((x) => x.id),
        ...newGroups.map((x) => x.id),
      ]),
      henIds: new Set([
        ...current.data.hens.map((x) => x.id),
        ...newHens.map((x) => x.id),
      ]),
      healthIds: new Set([
        ...current.data.healthRecords.map((x) => x.id),
        ...newHealthRecords.map((x) => x.id),
      ]),
      kitIds: new Set([
        ...current.data.medicineKitItems.map((x) => x.id),
        ...newKitItems.map((x) => x.id),
      ]),
      feedIds: new Set([
        ...current.data.feedSupplies.map((x) => x.id),
        ...newFeedSupplies.map((x) => x.id),
      ]),
      buyerIds: new Set([
        ...current.data.buyers.map((x) => x.id),
        ...newBuyers.map((x) => x.id),
      ]),
      orderIds: new Set([
        ...current.data.orders.map((x) => x.id),
        ...newOrders.map((x) => x.id),
      ]),
      saleIds: new Set([
        ...current.data.sales.map((x) => x.id),
        ...newSales.map((x) => x.id),
      ]),
    };

    const hasEntityAdditions =
      newCoops.length +
        newGroups.length +
        newHens.length +
        newCollections.length +
        newEggMovements.length +
        newHealthRecords.length +
        newKitItems.length +
        newKitUsage.length +
        newFeedSupplies.length +
        newFeedConsumption.length +
        newFeedMovements.length +
        newWaterCareLogs.length +
        newBuyers.length +
        newOrders.length +
        newSales.length +
        newDeliveryPlans.length +
        newBuyerHistoryEvents.length +
        newPayments.length +
        newExpenses.length +
        newReminders.length +
        newFlockHistory.length >
      0;

    if (hasEntityAdditions) {
      await driver.withTransactionAsync(async () => {
        await this.insertEntitiesInTopologicalOrder(
          driver,
          {
            coops: newCoops,
            flockGroups: newGroups,
            hens: newHens,
            eggCollections: newCollections,
            eggMovements: newEggMovements,
            healthRecords: newHealthRecords,
            medicineKitItems: newKitItems,
            medicineUsageLogs: newKitUsage,
            feedSupplies: newFeedSupplies,
            feedConsumptionLogs: newFeedConsumption,
            feedMovements: newFeedMovements,
            waterCareLogs: newWaterCareLogs,
            buyers: newBuyers,
            orders: newOrders,
            sales: newSales,
            deliveryPlans: newDeliveryPlans,
            buyerHistoryEvents: newBuyerHistoryEvents,
            payments: newPayments,
            expenses: newExpenses,
            reminders: newReminders,
            flockHistory: newFlockHistory,
          },
          validSets,
          "ignore"
        );
      });
    }

    const creditsRepo = new CreditsRepository(this.safetyStore, CREDITS_STORAGE_KEY);
    const collectionRepo = new CollectionRepository(
      this.safetyStore,
      creditsRepo,
      COLLECTION_STORAGE_KEY
    );
    let addedCollectionCount = 0;
    if (data.chickenCollection) {
      const mergedCol = await collectionRepo.mergeNonDuplicateState(data.chickenCollection);
      addedCollectionCount = mergedCol.addedCount;
    }

    const addedEntitiesCount =
      newCoops.length +
      newGroups.length +
      newHens.length +
      newCollections.length +
      newEggMovements.length +
      newHealthRecords.length +
      newKitItems.length +
      newKitUsage.length +
      newFeedSupplies.length +
      newFeedConsumption.length +
      newFeedMovements.length +
      newWaterCareLogs.length +
      newBuyers.length +
      newOrders.length +
      newSales.length +
      newDeliveryPlans.length +
      newBuyerHistoryEvents.length +
      newPayments.length +
      newExpenses.length +
      newReminders.length +
      newFlockHistory.length;

    return {
      addedRecords: addedEntitiesCount + addedCollectionCount,
    };
  }

  async getLastBackupMeta(): Promise<LastBackupMeta | null> {
    const raw = await this.safetyStore.getItem(LAST_BACKUP_META_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as LastBackupMeta;
    } catch {
      return null;
    }
  }

  async saveLastBackupMeta(meta: LastBackupMeta): Promise<void> {
    await this.safetyStore.setItem(LAST_BACKUP_META_KEY, JSON.stringify(meta));
  }
}

export const backupAdapter: BackupAdapter = createRuntimeBackendProxy<BackupAdapter>(
  () => new KeyValueBackupAdapter(),
  () => new SqliteBackupAdapter()
);

export async function saveExportedFile(
  filename: string,
  content: string,
  mimeType: string
): Promise<{ saved: boolean; sizeBytes: number }> {
  const sizeBytes = new Blob([content], { type: mimeType }).size;

  if (isNativePlatformRuntime()) {
    let savedToDocuments = false;
    try {
      await Filesystem.writeFile({
        path: `OILOAK/${filename}`,
        data: content,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
        recursive: true,
      });
      savedToDocuments = true;
    } catch {
      // Scoped storage / Documents write may be restricted on some devices; Cache + Share still succeeds
    }

    try {
      const cacheRes = await Filesystem.writeFile({
        path: filename,
        data: content,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
        recursive: true,
      });
      await Share.share({
        title: filename,
        text: filename,
        url: cacheRes.uri,
        dialogTitle: filename,
      });
      return { saved: true, sizeBytes };
    } catch {
      if (savedToDocuments) {
        return { saved: true, sizeBytes };
      }
      throw new Error("NATIVE_EXPORT_FAILED");
    }
  }

  const blob = new Blob([content], { type: mimeType });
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
    // On Android document pickers, */* prevents .json files from being greyed out while validateBackupPayload validates JSON strictly
    input.accept = isNativePlatformRuntime()
      ? ".json,application/json,text/plain,*/*"
      : ".json,application/json,text/plain";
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
