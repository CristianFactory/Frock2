import type {
  Buyer,
  BuyerHistoryEvent,
  Coop,
  DeliveryPlanEntry,
  EggCollection,
  EggInventoryMovement,
  Expense,
  FeedConsumptionLog,
  FeedInventoryMovement,
  FeedSupply,
  FlockGroup,
  FlockHistoryEntry,
  HealthRecord,
  Hen,
  MedicineKitItem,
  MedicineUsageLog,
  Order,
  Payment,
  Reminder,
  Sale,
  WaterCareLog,
} from "../models";
import { isDataUrlPhoto, persistHenPhoto, type PhotoRuntimeDeps } from "../platform/photoStorage";
import { AsyncStorage, isNativePlatformRuntime } from "../platform/webStorage";
import type { DatabaseDriver } from "./driver";
import type { KeyValueStore } from "./flockRepository";
import { LATEST_SCHEMA_VERSION, runMigrations } from "./migrations";

export const SQLITE_MIGRATION_STATE_KEY = "flock:sqlite_migration_v1";
export const SQLITE_PRE_MIGRATION_SAFETY_KEY = "flock:sqlite_pre_migration_safety:v1";

export const LEGACY_DOMAIN_KEYS = {
  entities: "flock:entities:v2",
  eggs: "flock:eggs:v3",
  health: "flock:health:v4",
  feed: "flock:feed:v5",
  economy: "flock:economy:v6",
  reminders: "flock:reminders:v7",
} as const;

export type SqliteMigrationStatus = "pending" | "in_progress" | "completed" | "failed";

export interface MigrationEntityCounts {
  coops: number;
  groups: number;
  hens: number;
  flockHistory: number;
  eggCollections: number;
  eggMovements: number;
  healthRecords: number;
  medicineKitItems: number;
  medicineUsageLogs: number;
  feedSupplies: number;
  feedConsumptionLogs: number;
  feedMovements: number;
  waterCareLogs: number;
  buyers: number;
  orders: number;
  sales: number;
  deliveryPlans: number;
  buyerHistoryEvents: number;
  payments: number;
  expenses: number;
  reminders: number;
}

export interface SqliteMigrationState {
  status: SqliteMigrationStatus;
  schemaVersion: number;
  attempts: number;
  startedAt?: string;
  completedAt?: string;
  lastError?: string;
  resumedFromInterruption?: boolean;
  counts?: MigrationEntityCounts;
}

export interface SqliteMigrationResult {
  status: "completed" | "skipped_already_completed";
  schemaVersion: number;
  resumedFromInterruption: boolean;
  totalLegacyRecords: number;
  counts: MigrationEntityCounts;
}

interface LegacyDatasetBundle {
  coops: Coop[];
  groups: FlockGroup[];
  hens: Hen[];
  flockHistory: FlockHistoryEntry[];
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
  expenses: (Expense & { sourceMovementId?: string | null })[];
  reminders: Reminder[];
  rawSnapshots: Partial<Record<keyof typeof LEGACY_DOMAIN_KEYS, string>>;
}

function parseJsonObject<T>(raw: string | null, keyName: string): T | null {
  if (!raw || !raw.trim()) return null;
  try {
    return JSON.parse(raw) as T;
  } catch (err) {
    throw new Error(
      `Corrupt JSON in ${keyName}: ${err instanceof Error ? err.message : "parse error"}`
    );
  }
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (!item || typeof item.id !== "string" || !item.id.trim()) continue;
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

async function readLegacyDataset(store: KeyValueStore): Promise<LegacyDatasetBundle> {
  const [
    rawEntities,
    rawEggs,
    rawHealth,
    rawFeed,
    rawEconomy,
    rawReminders,
  ] = await Promise.all([
    store.getItem(LEGACY_DOMAIN_KEYS.entities),
    store.getItem(LEGACY_DOMAIN_KEYS.eggs),
    store.getItem(LEGACY_DOMAIN_KEYS.health),
    store.getItem(LEGACY_DOMAIN_KEYS.feed),
    store.getItem(LEGACY_DOMAIN_KEYS.economy),
    store.getItem(LEGACY_DOMAIN_KEYS.reminders),
  ]);

  const rawSnapshots: Partial<Record<keyof typeof LEGACY_DOMAIN_KEYS, string>> = {};
  if (rawEntities) rawSnapshots.entities = rawEntities;
  if (rawEggs) rawSnapshots.eggs = rawEggs;
  if (rawHealth) rawSnapshots.health = rawHealth;
  if (rawFeed) rawSnapshots.feed = rawFeed;
  if (rawEconomy) rawSnapshots.economy = rawEconomy;
  if (rawReminders) rawSnapshots.reminders = rawReminders;

  const entities = parseJsonObject<{
    coops?: Coop[];
    groups?: FlockGroup[];
    hens?: Hen[];
    history?: FlockHistoryEntry[];
  }>(rawEntities, LEGACY_DOMAIN_KEYS.entities);

  const eggs = parseJsonObject<{
    collections?: EggCollection[];
    movements?: EggInventoryMovement[];
  }>(rawEggs, LEGACY_DOMAIN_KEYS.eggs);

  const health = parseJsonObject<{
    records?: HealthRecord[];
    kitItems?: MedicineKitItem[];
    usageLogs?: MedicineUsageLog[];
    reminders?: Reminder[];
  }>(rawHealth, LEGACY_DOMAIN_KEYS.health);

  const feed = parseJsonObject<{
    supplies?: FeedSupply[];
    consumptionLogs?: FeedConsumptionLog[];
    movements?: FeedInventoryMovement[];
    expenses?: (Expense & { sourceMovementId?: string | null })[];
    waterCareLogs?: WaterCareLog[];
    reminders?: Reminder[];
  }>(rawFeed, LEGACY_DOMAIN_KEYS.feed);

  const econ = parseJsonObject<{
    buyers?: Buyer[];
    sales?: Sale[];
    orders?: Order[];
    payments?: Payment[];
    expenses?: (Expense & { sourceMovementId?: string | null })[];
    deliveryPlans?: DeliveryPlanEntry[];
    buyerHistoryEvents?: BuyerHistoryEvent[];
  }>(rawEconomy, LEGACY_DOMAIN_KEYS.economy);

  const extraReminders = parseJsonObject<Reminder[]>(
    rawReminders,
    LEGACY_DOMAIN_KEYS.reminders
  );

  // Deduplicate expenses by id and by sourceMovementId (same unique constraint as schema v5)
  const rawExpenses = [...(econ?.expenses ?? []), ...(feed?.expenses ?? [])];
  const seenExpenseIds = new Set<string>();
  const seenSourceMoveIds = new Set<string>();
  const expenses: (Expense & { sourceMovementId?: string | null })[] = [];
  for (const exp of uniqueById(rawExpenses)) {
    if (seenExpenseIds.has(exp.id)) continue;
    if (exp.sourceMovementId && seenSourceMoveIds.has(exp.sourceMovementId)) continue;
    seenExpenseIds.add(exp.id);
    if (exp.sourceMovementId) seenSourceMoveIds.add(exp.sourceMovementId);
    expenses.push(exp);
  }

  const reminders = uniqueById([
    ...(extraReminders ?? []),
    ...(health?.reminders ?? []),
    ...(feed?.reminders ?? []),
  ]);

  return {
    coops: uniqueById(entities?.coops ?? []),
    groups: uniqueById(entities?.groups ?? []),
    hens: uniqueById(entities?.hens ?? []),
    flockHistory: uniqueById(entities?.history ?? []),
    eggCollections: uniqueById(eggs?.collections ?? []),
    eggMovements: uniqueById(eggs?.movements ?? []),
    healthRecords: uniqueById(health?.records ?? []),
    medicineKitItems: uniqueById(health?.kitItems ?? []),
    medicineUsageLogs: uniqueById(health?.usageLogs ?? []),
    feedSupplies: uniqueById(feed?.supplies ?? []),
    feedConsumptionLogs: uniqueById(feed?.consumptionLogs ?? []),
    feedMovements: uniqueById(feed?.movements ?? []),
    waterCareLogs: uniqueById(feed?.waterCareLogs ?? []),
    buyers: uniqueById(econ?.buyers ?? []),
    orders: uniqueById(econ?.orders ?? []),
    sales: uniqueById(econ?.sales ?? []),
    deliveryPlans: uniqueById(econ?.deliveryPlans ?? []),
    buyerHistoryEvents: uniqueById(econ?.buyerHistoryEvents ?? []),
    payments: uniqueById(econ?.payments ?? []),
    expenses,
    reminders,
    rawSnapshots,
  };
}

function buildCounts(bundle: LegacyDatasetBundle): MigrationEntityCounts {
  return {
    coops: bundle.coops.length,
    groups: bundle.groups.length,
    hens: bundle.hens.length,
    flockHistory: bundle.flockHistory.length,
    eggCollections: bundle.eggCollections.length,
    eggMovements: bundle.eggMovements.length,
    healthRecords: bundle.healthRecords.length,
    medicineKitItems: bundle.medicineKitItems.length,
    medicineUsageLogs: bundle.medicineUsageLogs.length,
    feedSupplies: bundle.feedSupplies.length,
    feedConsumptionLogs: bundle.feedConsumptionLogs.length,
    feedMovements: bundle.feedMovements.length,
    waterCareLogs: bundle.waterCareLogs.length,
    buyers: bundle.buyers.length,
    orders: bundle.orders.length,
    sales: bundle.sales.length,
    deliveryPlans: bundle.deliveryPlans.length,
    buyerHistoryEvents: bundle.buyerHistoryEvents.length,
    payments: bundle.payments.length,
    expenses: bundle.expenses.length,
    reminders: bundle.reminders.length,
  };
}

function sumCounts(counts: MigrationEntityCounts): number {
  return Object.values(counts).reduce((acc, n) => acc + n, 0);
}

const REQUIRED_SQLITE_TABLES = [
  "coops",
  "flock_groups",
  "hens",
  "flock_history",
  "egg_collections",
  "egg_inventory_movements",
  "health_records",
  "medicine_kit_items",
  "medicine_kit_usage",
  "feed_supplies",
  "feed_consumption_logs",
  "feed_inventory_movements",
  "water_care_logs",
  "buyers",
  "orders",
  "sales",
  "delivery_plans",
  "buyer_history_events",
  "payments",
  "expenses",
  "reminders",
] as const;

async function verifyTableStructure(driver: DatabaseDriver): Promise<void> {
  const rows = await driver.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table'"
  );
  const existing = new Set(rows.map((r) => String(r.name)));
  for (const table of REQUIRED_SQLITE_TABLES) {
    if (!existing.has(table)) {
      throw new Error(`Missing required SQLite table after migration: ${table}`);
    }
  }
}

async function fetchExistingIds(driver: DatabaseDriver, table: string): Promise<Set<string>> {
  const rows = await driver.getAllAsync<{ id: string }>(`SELECT id FROM ${table}`);
  return new Set(rows.map((r) => String(r.id)));
}

export async function getMigrationState(
  store: KeyValueStore = AsyncStorage
): Promise<SqliteMigrationState | null> {
  const raw = await store.getItem(SQLITE_MIGRATION_STATE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SqliteMigrationState;
  } catch {
    return null;
  }
}

export interface RunPreferencesToSqliteMigrationOptions {
  driver: DatabaseDriver;
  store?: KeyValueStore;
  photoDeps?: PhotoRuntimeDeps;
  /** Optional test hook executed inside transaction before commit to simulate interruption */
  onBeforeCommitForTests?: () => Promise<void> | void;
  /** Optional test hook executed after import before marking completed */
  onBeforeVerifyForTests?: () => Promise<void> | void;
}

/**
 * Performs a safe, one-time, crash-recoverable, idempotent migration from legacy
 * Capacitor Preferences / localStorage domain JSON blobs into SQLite v11 tables.
 *
 * Guarantees:
 * - Never deletes or overwrites Preferences domain keys during or after migration.
 * - Preserves a pre-migration snapshot in SQLITE_PRE_MIGRATION_SAFETY_KEY.
 * - Normalizes Base64 hen photos into Filesystem paths when running on native runtime.
 * - Verifies all tables, record IDs, counts, and foreign keys before marking completed.
 */
export async function runPreferencesToSqliteMigration(
  options: RunPreferencesToSqliteMigrationOptions
): Promise<SqliteMigrationResult> {
  const { driver, store = AsyncStorage, photoDeps } = options;

  const existingState = await getMigrationState(store);
  const schemaVersion = await runMigrations(driver);
  await verifyTableStructure(driver);

  if (
    existingState?.status === "completed" &&
    existingState.schemaVersion >= LATEST_SCHEMA_VERSION
  ) {
    return {
      status: "skipped_already_completed",
      schemaVersion,
      resumedFromInterruption: false,
      totalLegacyRecords: existingState.counts ? sumCounts(existingState.counts) : 0,
      counts:
        existingState.counts ?? {
          coops: 0,
          groups: 0,
          hens: 0,
          flockHistory: 0,
          eggCollections: 0,
          eggMovements: 0,
          healthRecords: 0,
          medicineKitItems: 0,
          medicineUsageLogs: 0,
          feedSupplies: 0,
          feedConsumptionLogs: 0,
          feedMovements: 0,
          waterCareLogs: 0,
          buyers: 0,
          orders: 0,
          sales: 0,
          deliveryPlans: 0,
          buyerHistoryEvents: 0,
          payments: 0,
          expenses: 0,
          reminders: 0,
        },
    };
  }

  const resumedFromInterruption =
    existingState?.status === "in_progress" || existingState?.status === "failed";
  const now = new Date().toISOString();

  await store.setItem(
    SQLITE_MIGRATION_STATE_KEY,
    JSON.stringify({
      status: "in_progress",
      schemaVersion,
      attempts: (existingState?.attempts ?? 0) + 1,
      startedAt: existingState?.startedAt ?? now,
      resumedFromInterruption,
    } satisfies SqliteMigrationState)
  );

  try {
    const bundle = await readLegacyDataset(store);
    const counts = buildCounts(bundle);
    const totalLegacyRecords = sumCounts(counts);

    // Save untouched raw snapshot backup in Preferences if there are any legacy records
    if (totalLegacyRecords > 0 || Object.keys(bundle.rawSnapshots).length > 0) {
      const existingSafety = await store.getItem(SQLITE_PRE_MIGRATION_SAFETY_KEY);
      if (!existingSafety) {
        await store.setItem(
          SQLITE_PRE_MIGRATION_SAFETY_KEY,
          JSON.stringify({
            capturedAt: now,
            schemaVersion,
            snapshots: bundle.rawSnapshots,
          })
        );
      }
    }

    // Extract any Base64 photos into Filesystem paths BEFORE SQLite transaction
    const resolvedHenPhotos = new Map<string, string | null>();
    for (const h of bundle.hens) {
      if (!h.photoUri) {
        resolvedHenPhotos.set(h.id, null);
      } else if (isDataUrlPhoto(h.photoUri)) {
        const persisted = await persistHenPhoto(h.photoUri, h.id, photoDeps);
        resolvedHenPhotos.set(h.id, persisted);
      } else {
        resolvedHenPhotos.set(h.id, h.photoUri);
      }
    }

    const coopIds = new Set(bundle.coops.map((c) => c.id));
    const groupIds = new Set(bundle.groups.map((g) => g.id));
    const henIds = new Set(bundle.hens.map((h) => h.id));
    const healthIds = new Set(bundle.healthRecords.map((hr) => hr.id));
    const kitIds = new Set(bundle.medicineKitItems.map((k) => k.id));
    const feedIds = new Set(bundle.feedSupplies.map((f) => f.id));
    const buyerIds = new Set(bundle.buyers.map((b) => b.id));
    const orderIds = new Set(bundle.orders.map((o) => o.id));
    const saleIds = new Set(bundle.sales.map((s) => s.id));

    await driver.withTransactionAsync(async () => {
      for (const c of bundle.coops) {
        await driver.runAsync(
          `INSERT OR IGNORE INTO coops (id, name, capacity, location_note, management_mode, is_active, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            c.id,
            c.name,
            c.capacity,
            c.locationNote ?? null,
            c.managementMode ?? "hybrid",
            c.isActive ? 1 : 0,
            c.notes ?? null,
            c.createdAt,
            c.updatedAt,
            c.deletedAt ?? null,
          ]
        );
      }

      for (const g of bundle.groups) {
        if (!coopIds.has(g.coopId)) continue;
        await driver.runAsync(
          `INSERT OR IGNORE INTO flock_groups (id, coop_id, name, breed, bird_count, purpose, acquired_at, approx_age_months, hatch_date, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            g.id,
            g.coopId,
            g.name,
            g.breed ?? "",
            g.birdCount,
            g.purpose ?? "laying",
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

      for (const h of bundle.hens) {
        if (!coopIds.has(h.coopId)) continue;
        const safeGroupId = h.groupId && groupIds.has(h.groupId) ? h.groupId : null;
        const safePhotoUri = resolvedHenPhotos.get(h.id) ?? h.photoUri ?? null;
        await driver.runAsync(
          `INSERT OR IGNORE INTO hens (id, coop_id, group_id, name, ring_code, photo_uri, breed, sex, hatch_date, approx_age_months, acquired_at, status, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            h.id,
            h.coopId,
            safeGroupId,
            h.name ?? null,
            h.ringCode,
            safePhotoUri,
            h.breed,
            h.sex ?? "female",
            h.hatchDate ?? null,
            h.approxAgeMonths ?? null,
            h.acquiredAt ?? null,
            h.status ?? "active",
            h.notes ?? null,
            h.createdAt,
            h.updatedAt,
            h.deletedAt ?? null,
          ]
        );
      }

      for (const fh of bundle.flockHistory) {
        await driver.runAsync(
          `INSERT OR IGNORE INTO flock_history (id, entity_type, entity_id, coop_id, event_type, quantity_delta, reason, summary, created_at)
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

      for (const e of bundle.eggCollections) {
        await driver.runAsync(
          `INSERT OR IGNORE INTO egg_collections (id, coop_id, group_id, hen_id, collected_at, collected_time, quantity, broken_count, dirty_count, entry_kind, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            e.id,
            e.coopId && coopIds.has(e.coopId) ? e.coopId : null,
            e.groupId && groupIds.has(e.groupId) ? e.groupId : null,
            e.henId && henIds.has(e.henId) ? e.henId : null,
            e.collectedAt,
            e.collectedTime ?? null,
            e.quantity,
            e.brokenCount ?? 0,
            e.dirtyCount ?? 0,
            e.entryKind ?? (e.quantity === 0 ? "zero_confirmed" : "collection"),
            e.notes ?? null,
            e.createdAt,
            e.updatedAt,
            e.deletedAt ?? null,
          ]
        );
      }

      for (const m of bundle.eggMovements) {
        await driver.runAsync(
          `INSERT OR IGNORE INTO egg_inventory_movements (id, movement_type, quantity, occurred_at, reference_type, reference_id, coop_id, group_id, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            m.id,
            m.movementType,
            m.quantity,
            m.occurredAt,
            m.referenceType ?? "manual",
            m.referenceId ?? null,
            m.coopId ?? null,
            m.groupId ?? null,
            m.notes ?? null,
            m.createdAt,
            m.updatedAt ?? m.createdAt,
          ]
        );
      }

      for (const hr of bundle.healthRecords) {
        await driver.runAsync(
          `INSERT OR IGNORE INTO health_records (id, target_type, target_id, type, title, symptoms, severity, medication, dosage, withdrawal_days, status, recorded_at, start_date, end_date, next_due_at, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            hr.id,
            hr.targetType,
            hr.targetId,
            hr.type,
            hr.title,
            hr.symptoms ?? null,
            hr.severity ?? "medium",
            hr.medication ?? null,
            hr.dosage ?? null,
            hr.withdrawalDays ?? null,
            hr.status ?? "active",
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

      for (const k of bundle.medicineKitItems) {
        await driver.runAsync(
          `INSERT OR IGNORE INTO medicine_kit_items (id, name, quantity, unit, low_stock_threshold, expires_at, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            k.id,
            k.name,
            k.quantity,
            k.unit ?? "unit",
            k.lowStockThreshold ?? 0,
            k.expiresAt ?? null,
            k.notes ?? null,
            k.createdAt,
            k.updatedAt,
            k.deletedAt ?? null,
          ]
        );
      }

      for (const u of bundle.medicineUsageLogs) {
        if (!kitIds.has(u.itemId)) continue;
        await driver.runAsync(
          `INSERT OR IGNORE INTO medicine_kit_usage (id, item_id, quantity_used, used_at, health_record_id, notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            u.id,
            u.itemId,
            u.quantityUsed,
            u.usedAt,
            u.healthRecordId && healthIds.has(u.healthRecordId) ? u.healthRecordId : null,
            u.notes ?? null,
            u.createdAt,
          ]
        );
      }

      for (const fs of bundle.feedSupplies) {
        await driver.runAsync(
          `INSERT OR IGNORE INTO feed_supplies (id, name, category, quantity, unit, low_stock_threshold, cost_per_unit_cents, last_restocked_at, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            fs.id,
            fs.name,
            fs.category,
            fs.quantity,
            fs.unit ?? "kg",
            fs.lowStockThreshold ?? 0,
            fs.costPerUnitCents ?? 0,
            fs.lastRestockedAt ?? null,
            fs.notes ?? null,
            fs.createdAt,
            fs.updatedAt,
            fs.deletedAt ?? null,
          ]
        );
      }

      for (const fc of bundle.feedConsumptionLogs) {
        if (!feedIds.has(fc.supplyId)) continue;
        await driver.runAsync(
          `INSERT OR IGNORE INTO feed_consumption_logs (id, supply_id, coop_id, group_id, hen_id, quantity_used, estimated_cost_cents, logged_at, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            fc.id,
            fc.supplyId,
            fc.coopId && coopIds.has(fc.coopId) ? fc.coopId : null,
            fc.groupId && groupIds.has(fc.groupId) ? fc.groupId : null,
            fc.henId && henIds.has(fc.henId) ? fc.henId : null,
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

      for (const fm of bundle.feedMovements) {
        if (!feedIds.has(fm.supplyId)) continue;
        await driver.runAsync(
          `INSERT OR IGNORE INTO feed_inventory_movements (id, supply_id, movement_type, quantity_delta, total_cost_cents, supplier, occurred_at, notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            fm.id,
            fm.supplyId,
            fm.movementType,
            fm.quantityDelta,
            fm.totalCostCents ?? 0,
            fm.supplier ?? null,
            fm.occurredAt,
            fm.notes ?? null,
            fm.createdAt,
          ]
        );
      }

      for (const wc of bundle.waterCareLogs) {
        await driver.runAsync(
          `INSERT OR IGNORE INTO water_care_logs (id, coop_id, care_type, logged_at, logged_time, notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            wc.id,
            wc.coopId && coopIds.has(wc.coopId) ? wc.coopId : null,
            wc.careType,
            wc.loggedAt,
            wc.loggedTime ?? null,
            wc.notes ?? null,
            wc.createdAt,
          ]
        );
      }

      for (const b of bundle.buyers) {
        await driver.runAsync(
          `INSERT OR IGNORE INTO buyers (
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

      // Ensure fallback 'occasional' buyer exists whenever any order references it
      const needsOccasionalBuyer = bundle.orders.some(
        (o) => !o.buyerId || o.buyerId === "occasional" || !buyerIds.has(o.buyerId)
      );
      if (needsOccasionalBuyer && !buyerIds.has("occasional")) {
        await driver.runAsync(
          `INSERT OR IGNORE INTO buyers (id, name, created_at, updated_at)
           VALUES ('occasional', 'Cliente ocasional', ?, ?)`,
          [now, now]
        );
      }

      for (const o of bundle.orders) {
        const safeBuyerId =
          o.buyerId && (buyerIds.has(o.buyerId) || o.buyerId === "occasional")
            ? o.buyerId
            : "occasional";
        await driver.runAsync(
          `INSERT OR IGNORE INTO orders (id, buyer_id, buyer_name_note, order_date, due_date, due_time, egg_quantity, agreed_total_cents, delivered_egg_quantity, delivered_at, sale_id, status, notes, created_at, updated_at, deleted_at)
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
            o.status ?? "pending",
            o.notes ?? null,
            o.createdAt,
            o.updatedAt,
            o.deletedAt ?? null,
          ]
        );
      }

      for (const s of bundle.sales) {
        const safeBuyerId =
          s.buyerId && (buyerIds.has(s.buyerId) || s.buyerId === "occasional")
            ? s.buyerId
            : null;
        await driver.runAsync(
          `INSERT OR IGNORE INTO sales (id, buyer_id, order_id, delivery_plan_id, is_recurring_delivery, sold_at, egg_quantity, unit_pack_size, unit_pack_price_cents, total_cents, paid_cents, payment_status, is_cancelled, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            s.id,
            safeBuyerId,
            s.orderId && orderIds.has(s.orderId) ? s.orderId : null,
            s.deliveryPlanId ?? null,
            s.isRecurringDelivery ? 1 : 0,
            s.soldAt,
            s.eggQuantity,
            s.unitPackSize,
            s.unitPackPriceCents,
            s.totalCents,
            s.paidCents,
            s.paymentStatus ?? "pending",
            s.isCancelled ? 1 : 0,
            s.notes ?? null,
            s.createdAt,
            s.updatedAt,
            s.deletedAt ?? null,
          ]
        );
      }

      for (const dp of bundle.deliveryPlans) {
        if (!buyerIds.has(dp.buyerId)) continue;
        await driver.runAsync(
          `INSERT OR IGNORE INTO delivery_plans (id, buyer_id, scheduled_date, planned_eggs, prep_status, sale_id, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            dp.id,
            dp.buyerId,
            dp.scheduledDate,
            dp.plannedEggs,
            dp.prepStatus ?? "pending",
            dp.saleId && saleIds.has(dp.saleId) ? dp.saleId : null,
            dp.notes ?? null,
            dp.createdAt,
            dp.updatedAt,
            dp.deletedAt ?? null,
          ]
        );
      }

      for (const ev of bundle.buyerHistoryEvents) {
        if (!buyerIds.has(ev.buyerId)) continue;
        await driver.runAsync(
          `INSERT OR IGNORE INTO buyer_history_events (id, buyer_id, event_type, previous_value, new_value, egg_quantity, amount_cents, sale_id, payment_id, notes, occurred_at, created_at)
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

      for (const p of bundle.payments) {
        await driver.runAsync(
          `INSERT OR IGNORE INTO payments (id, buyer_id, sale_id, order_id, amount_cents, paid_at, method, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            p.id,
            p.buyerId && buyerIds.has(p.buyerId) ? p.buyerId : null,
            p.saleId && saleIds.has(p.saleId) ? p.saleId : null,
            p.orderId && orderIds.has(p.orderId) ? p.orderId : null,
            p.amountCents,
            p.paidAt,
            p.method ?? "cash",
            p.notes ?? null,
            p.createdAt,
            p.updatedAt,
            p.deletedAt ?? null,
          ]
        );
      }

      for (const ex of bundle.expenses) {
        await driver.runAsync(
          `INSERT OR IGNORE INTO expenses (id, category, custom_category, coop_id, title, amount_cents, incurred_at, supplier, source_movement_id, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            ex.id,
            ex.category,
            ex.customCategory ?? null,
            ex.coopId && coopIds.has(ex.coopId) ? ex.coopId : null,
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

      for (const r of bundle.reminders) {
        await driver.runAsync(
          `INSERT OR IGNORE INTO reminders (id, title, category, due_at, due_time, frequency, custom_interval_days, target_type, target_id, notification_id, is_completed, is_cancelled, completed_at, notes, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            r.id,
            r.title,
            r.category,
            r.dueAt,
            r.dueTime ?? null,
            r.frequency ?? "once",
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

      if (options.onBeforeCommitForTests) {
        await options.onBeforeCommitForTests();
      }
    });

    if (options.onBeforeVerifyForTests) {
      await options.onBeforeVerifyForTests();
    }

    // Verification Phase: counts, IDs, foreign keys, and non-Base64 photos
    const fkViolations = await driver.getAllAsync<Record<string, unknown>>(
      "PRAGMA foreign_key_check;"
    );
    if (fkViolations.length > 0) {
      throw new Error(
        `SQLite foreign_key_check failed with ${fkViolations.length} violation(s)`
      );
    }

    const checks: { table: string; expectedIds: string[] }[] = [
      { table: "coops", expectedIds: bundle.coops.map((x) => x.id) },
      {
        table: "flock_groups",
        expectedIds: bundle.groups.filter((g) => coopIds.has(g.coopId)).map((x) => x.id),
      },
      {
        table: "hens",
        expectedIds: bundle.hens.filter((h) => coopIds.has(h.coopId)).map((x) => x.id),
      },
      { table: "flock_history", expectedIds: bundle.flockHistory.map((x) => x.id) },
      { table: "egg_collections", expectedIds: bundle.eggCollections.map((x) => x.id) },
      { table: "egg_inventory_movements", expectedIds: bundle.eggMovements.map((x) => x.id) },
      { table: "health_records", expectedIds: bundle.healthRecords.map((x) => x.id) },
      { table: "medicine_kit_items", expectedIds: bundle.medicineKitItems.map((x) => x.id) },
      {
        table: "medicine_kit_usage",
        expectedIds: bundle.medicineUsageLogs
          .filter((u) => kitIds.has(u.itemId))
          .map((x) => x.id),
      },
      { table: "feed_supplies", expectedIds: bundle.feedSupplies.map((x) => x.id) },
      {
        table: "feed_consumption_logs",
        expectedIds: bundle.feedConsumptionLogs
          .filter((fc) => feedIds.has(fc.supplyId))
          .map((x) => x.id),
      },
      {
        table: "feed_inventory_movements",
        expectedIds: bundle.feedMovements
          .filter((fm) => feedIds.has(fm.supplyId))
          .map((x) => x.id),
      },
      { table: "water_care_logs", expectedIds: bundle.waterCareLogs.map((x) => x.id) },
      { table: "buyers", expectedIds: bundle.buyers.map((x) => x.id) },
      { table: "orders", expectedIds: bundle.orders.map((x) => x.id) },
      { table: "sales", expectedIds: bundle.sales.map((x) => x.id) },
      {
        table: "delivery_plans",
        expectedIds: bundle.deliveryPlans
          .filter((dp) => buyerIds.has(dp.buyerId))
          .map((x) => x.id),
      },
      {
        table: "buyer_history_events",
        expectedIds: bundle.buyerHistoryEvents
          .filter((ev) => buyerIds.has(ev.buyerId))
          .map((x) => x.id),
      },
      { table: "payments", expectedIds: bundle.payments.map((x) => x.id) },
      { table: "expenses", expectedIds: bundle.expenses.map((x) => x.id) },
      { table: "reminders", expectedIds: bundle.reminders.map((x) => x.id) },
    ];

    for (const check of checks) {
      if (check.expectedIds.length === 0) continue;
      const present = await fetchExistingIds(driver, check.table);
      for (const expectedId of check.expectedIds) {
        if (!present.has(expectedId)) {
          throw new Error(
            `Migration verification failed: ${check.table} missing id ${expectedId}`
          );
        }
      }
    }

    // Verify native photos are never left as raw Base64 inside SQLite hens.photo_uri
    const isNativeCheck = photoDeps?.isNative
      ? photoDeps.isNative()
      : isNativePlatformRuntime();
    if (isNativeCheck) {
      const base64CountRow = await driver.getFirstAsync<{ cnt: number }>(
        "SELECT COUNT(*) AS cnt FROM hens WHERE photo_uri LIKE 'data:image/%'"
      );
      if ((base64CountRow?.cnt ?? 0) > 0) {
        throw new Error("Migration verification failed: Base64 photo found in SQLite hens");
      }
    }

    await store.setItem(
      SQLITE_MIGRATION_STATE_KEY,
      JSON.stringify({
        status: "completed",
        schemaVersion,
        attempts: (existingState?.attempts ?? 0) + 1,
        startedAt: existingState?.startedAt ?? now,
        completedAt: new Date().toISOString(),
        resumedFromInterruption,
        counts,
      } satisfies SqliteMigrationState)
    );

    return {
      status: "completed",
      schemaVersion,
      resumedFromInterruption,
      totalLegacyRecords,
      counts,
    };
  } catch (err) {
    await store.setItem(
      SQLITE_MIGRATION_STATE_KEY,
      JSON.stringify({
        status: "failed",
        schemaVersion,
        attempts: (existingState?.attempts ?? 0) + 1,
        startedAt: existingState?.startedAt ?? now,
        lastError: err instanceof Error ? err.message : "Unknown migration error",
        resumedFromInterruption,
      } satisfies SqliteMigrationState)
    );
    throw err;
  }
}
