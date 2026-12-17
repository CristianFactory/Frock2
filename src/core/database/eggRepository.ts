import { AsyncStorage, createRuntimeBackendProxy } from "../platform/webStorage";
import type {
  Coop,
  EggCollection,
  EggCollectionEntryKind,
  EggInventoryMovement,
  EggMovementReferenceType,
  EggMovementType,
  EggStockSummary,
  EntityId,
  FlockGroup,
  ISODateOnlyString,
  ProductionDayStatus,
  ProductionMetrics,
  Sale,
} from "../models";
import { createDemoDataset } from "./demoSeed";
import type { DatabaseDriver } from "./driver";
import type { KeyValueStore } from "./flockRepository";
import { runMigrations } from "./migrations";
import { ExpoSqliteDriver } from "./sqliteDriver";

export interface CreateCollectionInput {
  coopId?: EntityId | null;
  groupId?: EntityId | null;
  henId?: EntityId | null;
  collectedAt: string;
  collectedTime?: string | null;
  quantity: number;
  brokenCount?: number;
  dirtyCount?: number;
  entryKind?: EggCollectionEntryKind;
  notes?: string | null;
}

export interface ConfirmZeroDayInput {
  collectedAt: string;
  coopId?: EntityId | null;
  groupId?: EntityId | null;
  notes?: string | null;
}

export interface UpdateCollectionInput {
  coopId?: EntityId | null;
  groupId?: EntityId | null;
  henId?: EntityId | null;
  collectedAt?: string;
  collectedTime?: string | null;
  quantity?: number;
  brokenCount?: number;
  dirtyCount?: number;
  entryKind?: EggCollectionEntryKind;
  notes?: string | null;
}

export interface CreateMovementInput {
  movementType: Exclude<EggMovementType, "collection">;
  quantity: number;
  occurredAt: string;
  referenceType?: EggMovementReferenceType;
  referenceId?: EntityId | null;
  coopId?: EntityId | null;
  groupId?: EntityId | null;
  notes?: string | null;
}

export interface UpdateMovementInput {
  quantity?: number;
  occurredAt?: string;
  coopId?: EntityId | null;
  groupId?: EntityId | null;
  notes?: string | null;
}

export class EggValidationError extends Error {
  public readonly code:
    | "EGG_QUANTITY_INVALID"
    | "EGG_BROKEN_EXCEEDS_QUANTITY"
    | "EGG_DATE_REQUIRED"
    | "EGG_INSUFFICIENT_STOCK"
    | "EGG_DUPLICATE_MOVEMENT"
    | "EGG_DATE_HAS_PRODUCTION"
    | "NOT_FOUND";

  constructor(code: EggValidationError["code"], message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function isoDateOffset(daysOffset: number, baseDate = new Date()): string {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

export function localIsoDateOffset(daysOffset: number, baseDate = new Date()): string {
  const d = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() + daysOffset
  );
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function localTimeHHMM(baseDate = new Date()): string {
  return `${String(baseDate.getHours()).padStart(2, "0")}:${String(
    baseDate.getMinutes()
  ).padStart(2, "0")}`;
}

export function isZeroConfirmedRecord(collection: EggCollection): boolean {
  return (
    !collection.deletedAt &&
    (collection.entryKind === "zero_confirmed" || collection.quantity === 0)
  );
}

export function isPositiveCollectionRecord(collection: EggCollection): boolean {
  return (
    !collection.deletedAt &&
    collection.entryKind !== "zero_confirmed" &&
    collection.quantity > 0
  );
}

export function getDayProductionStatus(
  collections: EggCollection[],
  dateIso: string
): ProductionDayStatus {
  const dayRecords = collections.filter((c) => !c.deletedAt && c.collectedAt === dateIso);
  if (dayRecords.some((c) => isPositiveCollectionRecord(c))) {
    return "recorded";
  }
  if (dayRecords.some((c) => isZeroConfirmedRecord(c))) {
    return "zero_confirmed";
  }
  return "unlogged";
}

export interface ProductionDaySummary {
  date: string;
  totalEggs: number;
  status: ProductionDayStatus;
  positiveCount: number;
  zeroCount: number;
}

export function computeProductionDaySummaryMap(
  collections: EggCollection[]
): Map<string, ProductionDaySummary> {
  const map = new Map<string, ProductionDaySummary>();
  for (const c of collections) {
    if (c.deletedAt) continue;
    const prev = map.get(c.collectedAt) ?? {
      date: c.collectedAt,
      totalEggs: 0,
      status: "unlogged" as ProductionDayStatus,
      positiveCount: 0,
      zeroCount: 0,
    };
    if (isPositiveCollectionRecord(c)) {
      prev.totalEggs += c.quantity;
      prev.positiveCount += 1;
    } else if (isZeroConfirmedRecord(c)) {
      prev.zeroCount += 1;
    }
    prev.status =
      prev.positiveCount > 0 || prev.totalEggs > 0
        ? "recorded"
        : prev.zeroCount > 0
          ? "zero_confirmed"
          : "unlogged";
    map.set(c.collectedAt, prev);
  }
  return map;
}

export function computeEggStockSummary(
  collections: EggCollection[],
  movements: EggInventoryMovement[]
): EggStockSummary {
  const activeCollections = collections.filter((c) => !c.deletedAt);
  const collectedGross = activeCollections.reduce((acc, c) => acc + c.quantity, 0);
  const collectionBroken = activeCollections.reduce((acc, c) => acc + c.brokenCount, 0);
  const collectedNet = activeCollections.reduce(
    (acc, c) => acc + Math.max(0, c.quantity - c.brokenCount),
    0
  );

  let sold = 0;
  let reserved = 0;
  let consumed = 0;
  let extraBreakage = 0;

  for (const m of movements) {
    if (m.movementType === "sale") sold += m.quantity;
    else if (m.movementType === "reservation") reserved += m.quantity;
    else if (m.movementType === "consumption") consumed += m.quantity;
    else if (m.movementType === "breakage") extraBreakage += m.quantity;
  }

  const available = Math.max(0, collectedNet - sold - reserved - consumed - extraBreakage);

  return {
    collectedGross,
    collectedNet,
    available,
    sold,
    reserved,
    consumed,
    broken: collectionBroken + extraBreakage,
  };
}

export type EggDestinationPeriod = "day" | "week" | "month";

export interface EggDestinationSummary {
  period: EggDestinationPeriod;
  startDate: string;
  endDate: string;
  collected: number;
  sold: number;
  consumed: number;
  broken: number;
  available: number;
}

export function computeEggDestinationSummary(
  collections: EggCollection[],
  movements: EggInventoryMovement[],
  sales: Sale[],
  period: EggDestinationPeriod,
  referenceDate = new Date()
): EggDestinationSummary {
  const endDate = localIsoDateOffset(0, referenceDate);
  const startDate =
    period === "day"
      ? endDate
      : period === "week"
        ? localIsoDateOffset(-6, referenceDate)
        : `${endDate.slice(0, 7)}-01`;

  const inRange = (d: string) => d >= startDate && d <= endDate;

  let collected = 0;
  let broken = 0;
  for (const c of collections) {
    if (c.deletedAt || !inRange(c.collectedAt)) continue;
    if (isPositiveCollectionRecord(c)) {
      collected += c.quantity;
      broken += c.brokenCount;
    }
  }

  let soldFromMovements = 0;
  let consumed = 0;
  const linkedSaleIds = new Set<string>();

  for (const m of movements) {
    if (m.movementType === "sale" && m.referenceType === "sale" && m.referenceId) {
      linkedSaleIds.add(m.referenceId);
    }
    if (!inRange(m.occurredAt)) continue;
    if (m.movementType === "sale") soldFromMovements += m.quantity;
    else if (m.movementType === "consumption") consumed += m.quantity;
    else if (m.movementType === "breakage") broken += m.quantity;
  }

  let unlinkedSalesEggs = 0;
  for (const s of sales) {
    if (s.deletedAt || s.isCancelled || !inRange(s.soldAt)) continue;
    if (!linkedSaleIds.has(s.id)) {
      unlinkedSalesEggs += s.eggQuantity;
    }
  }

  const stock = computeEggStockSummary(collections, movements);

  return {
    period,
    startDate,
    endDate,
    collected,
    sold: soldFromMovements + unlinkedSalesEggs,
    consumed,
    broken,
    available: stock.available,
  };
}

export function computeProductionMetrics(
  collections: EggCollection[],
  coops: Coop[],
  groups: FlockGroup[],
  referenceDate = new Date()
): ProductionMetrics {
  const active = collections.filter((c) => !c.deletedAt);
  const today = localIsoDateOffset(0, referenceDate);
  const yesterdayDate = localIsoDateOffset(-1, referenceDate);
  const start7d = localIsoDateOffset(-6, referenceDate);
  const prevStart7d = localIsoDateOffset(-13, referenceDate);
  const prevEnd7d = localIsoDateOffset(-7, referenceDate);
  const monthPrefix = today.slice(0, 7);
  const yearPrefix = today.slice(0, 4);

  let todayTotal = 0;
  let last7Days = 0;
  let previous7Days = 0;
  let thisMonth = 0;
  let thisYear = 0;

  const dailyMap = new Map<string, number>();
  for (let i = 6; i >= 0; i--) {
    dailyMap.set(localIsoDateOffset(-i, referenceDate), 0);
  }
  const confirmedDays7d = new Set<string>();

  const coopTotals = new Map<string, number>();
  const groupTotals = new Map<string, number>();

  for (const c of active) {
    const qty = isPositiveCollectionRecord(c) ? c.quantity : 0;
    if (c.collectedAt === today) todayTotal += qty;
    if (c.collectedAt >= start7d && c.collectedAt <= today) {
      last7Days += qty;
      confirmedDays7d.add(c.collectedAt);
      dailyMap.set(c.collectedAt, (dailyMap.get(c.collectedAt) ?? 0) + qty);
    }
    if (c.collectedAt >= prevStart7d && c.collectedAt <= prevEnd7d) {
      previous7Days += qty;
    }
    if (c.collectedAt.startsWith(monthPrefix)) thisMonth += qty;
    if (c.collectedAt.startsWith(yearPrefix)) thisYear += qty;

    if (qty > 0 && c.coopId) {
      coopTotals.set(c.coopId, (coopTotals.get(c.coopId) ?? 0) + qty);
    }
    if (qty > 0 && c.groupId) {
      groupTotals.set(c.groupId, (groupTotals.get(c.groupId) ?? 0) + qty);
    }
  }

  const loggedDays7d = confirmedDays7d.size;
  const dailyAverage7d =
    loggedDays7d > 0 ? Math.round((last7Days / loggedDays7d) * 10) / 10 : 0;
  const evolutionPercent =
    previous7Days > 0
      ? Math.round(((last7Days - previous7Days) / previous7Days) * 100)
      : last7Days > 0
        ? 100
        : null;

  const dailySeries7d = Array.from(dailyMap.entries()).map(([date, total]) => ({
    date,
    total,
    status: getDayProductionStatus(active, date),
  }));

  const todayPositive = active
    .filter((c) => c.collectedAt === today && isPositiveCollectionRecord(c))
    .sort((a, b) => {
      const tDiff = (b.collectedTime ?? "").localeCompare(a.collectedTime ?? "");
      if (tDiff !== 0) return tDiff;
      return b.createdAt.localeCompare(a.createdAt);
    });

  const coopNameById = new Map(coops.map((c) => [c.id, c.name]));
  const groupNameById = new Map(groups.map((g) => [g.id, g.name]));

  const byCoop = Array.from(coopTotals.entries())
    .map(([coopId, total]) => ({
      coopId,
      coopName: coopNameById.get(coopId) ?? coopId,
      total,
    }))
    .sort((a, b) => b.total - a.total);

  const byGroup = Array.from(groupTotals.entries())
    .map(([groupId, total]) => ({
      groupId,
      groupName: groupNameById.get(groupId) ?? groupId,
      total,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    today: todayTotal,
    todayStatus: getDayProductionStatus(active, today),
    yesterdayDate,
    yesterdayStatus: getDayProductionStatus(active, yesterdayDate),
    lastTodayCollection: todayPositive[0] ?? null,
    last7Days,
    loggedDays7d,
    thisMonth,
    thisYear,
    dailyAverage7d,
    previous7Days,
    evolutionPercent,
    dailySeries7d,
    byCoop,
    byGroup,
  };
}

export interface CalendarWeekDayDatum {
  date: ISODateOnlyString;
  dayNumber: number;
  total: number;
  status: ProductionDayStatus;
  isToday: boolean;
  isFuture: boolean;
}

export interface CalendarWeekProductionSummary {
  weekOffset: number;
  weekStartIso: ISODateOnlyString;
  weekEndIso: ISODateOnlyString;
  prevWeekStartIso: ISODateOnlyString;
  prevWeekEndIso: ISODateOnlyString;
  totalEggs: number;
  prevWeekTotalEggs: number;
  deltaPercent: number | null;
  confirmedDaysCount: number;
  dailyAverage: number;
  bestDay: number;
  days: CalendarWeekDayDatum[];
}

function toLocalIsoFromDate(d: Date): ISODateOnlyString {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Computes Monday -> Sunday egg production for the target calendar week.
 * - `weekOffset = 0` is the current Monday..Sunday week in local time.
 * - `weekOffset = -1, -2, ...` browses past weeks cleanly.
 * - Once Sunday ends and Monday begins, `weekOffset = 0` starts a fresh clean week.
 */
export function computeCalendarWeekProduction(
  collections: EggCollection[],
  weekOffset = 0,
  referenceDate = new Date()
): CalendarWeekProductionSummary {
  const safeOffset = Math.min(0, Math.trunc(weekOffset));
  const active = collections.filter((c) => !c.deletedAt);
  const todayIso = localIsoDateOffset(0, referenceDate);

  const dayOfWeek = referenceDate.getDay(); // 0 = Sun .. 6 = Sat
  const diffFromMonday = (dayOfWeek + 6) % 7;

  const monday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() - diffFromMonday + safeOffset * 7,
    12,
    0,
    0,
    0
  );
  const sunday = new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() + 6,
    12,
    0,
    0,
    0
  );
  const prevMonday = new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() - 7,
    12,
    0,
    0,
    0
  );
  const prevSunday = new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() - 1,
    12,
    0,
    0,
    0
  );

  const weekStartIso = toLocalIsoFromDate(monday);
  const weekEndIso = toLocalIsoFromDate(sunday);
  const prevWeekStartIso = toLocalIsoFromDate(prevMonday);
  const prevWeekEndIso = toLocalIsoFromDate(prevSunday);

  const dailyTotals = new Map<string, number>();
  const confirmedDays = new Set<string>();
  let totalEggs = 0;
  let prevWeekTotalEggs = 0;

  for (const c of active) {
    const qty = isPositiveCollectionRecord(c) ? c.quantity : 0;
    if (c.collectedAt >= weekStartIso && c.collectedAt <= weekEndIso) {
      totalEggs += qty;
      confirmedDays.add(c.collectedAt);
      dailyTotals.set(c.collectedAt, (dailyTotals.get(c.collectedAt) ?? 0) + qty);
    } else if (c.collectedAt >= prevWeekStartIso && c.collectedAt <= prevWeekEndIso) {
      prevWeekTotalEggs += qty;
    }
  }

  const days: CalendarWeekDayDatum[] = [];
  let bestDay = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + i,
      12,
      0,
      0,
      0
    );
    const iso = toLocalIsoFromDate(d);
    const dayTotal = dailyTotals.get(iso) ?? 0;
    if (dayTotal > bestDay) bestDay = dayTotal;

    days.push({
      date: iso,
      dayNumber: d.getDate(),
      total: dayTotal,
      status: getDayProductionStatus(active, iso),
      isToday: iso === todayIso,
      isFuture: iso > todayIso,
    });
  }

  const confirmedDaysCount = confirmedDays.size;
  const dailyAverage =
    confirmedDaysCount > 0
      ? Math.round((totalEggs / confirmedDaysCount) * 10) / 10
      : 0;
  const deltaPercent =
    prevWeekTotalEggs > 0
      ? Math.round(((totalEggs - prevWeekTotalEggs) / prevWeekTotalEggs) * 100)
      : totalEggs > 0
        ? 100
        : null;

  return {
    weekOffset: safeOffset,
    weekStartIso,
    weekEndIso,
    prevWeekStartIso,
    prevWeekEndIso,
    totalEggs,
    prevWeekTotalEggs,
    deltaPercent,
    confirmedDaysCount,
    dailyAverage,
    bestDay,
    days,
  };
}

export interface EggRepository {
  listCollections(options: {
    includeDemo: boolean;
    coopId?: EntityId;
    henId?: EntityId;
    date?: string;
  }): Promise<EggCollection[]>;
  getCollectionById(id: EntityId): Promise<EggCollection | null>;
  createCollection(input: CreateCollectionInput): Promise<EggCollection>;
  confirmZeroDay(input: ConfirmZeroDayInput): Promise<EggCollection>;
  updateCollection(id: EntityId, input: UpdateCollectionInput): Promise<EggCollection>;
  deleteCollection(id: EntityId): Promise<void>;

  listMovements(includeDemo: boolean): Promise<EggInventoryMovement[]>;
  recordMovement(input: CreateMovementInput): Promise<EggInventoryMovement>;
  updateMovement(id: EntityId, input: UpdateMovementInput): Promise<EggInventoryMovement>;
  deleteMovement(id: EntityId): Promise<void>;
  getStockSummary(includeDemo: boolean): Promise<EggStockSummary>;
}

function validateCollectionNumbers(
  quantity: number,
  brokenCount: number,
  dirtyCount: number,
  entryKind: EggCollectionEntryKind
) {
  if (entryKind === "zero_confirmed") {
    if (quantity !== 0 || brokenCount !== 0 || dirtyCount !== 0) {
      throw new EggValidationError("EGG_QUANTITY_INVALID");
    }
    return;
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new EggValidationError("EGG_QUANTITY_INVALID");
  }
  if (
    !Number.isFinite(brokenCount) ||
    brokenCount < 0 ||
    brokenCount > quantity ||
    !Number.isFinite(dirtyCount) ||
    dirtyCount < 0
  ) {
    throw new EggValidationError("EGG_BROKEN_EXCEEDS_QUANTITY");
  }
}

export class SqliteEggRepository implements EggRepository {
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

  private mapCollection(row: Record<string, unknown>): EggCollection {
    const rawKind = row.entry_kind ? String(row.entry_kind) : "collection";
    const entryKind: EggCollectionEntryKind =
      rawKind === "zero_confirmed" || Number(row.quantity) === 0
        ? "zero_confirmed"
        : "collection";
    return {
      id: String(row.id),
      coopId: row.coop_id ? String(row.coop_id) : null,
      groupId: row.group_id ? String(row.group_id) : null,
      henId: row.hen_id ? String(row.hen_id) : null,
      collectedAt: String(row.collected_at),
      collectedTime: row.collected_time ? String(row.collected_time) : null,
      quantity: Number(row.quantity),
      brokenCount: Number(row.broken_count),
      dirtyCount: Number(row.dirty_count),
      entryKind,
      notes: row.notes ? String(row.notes) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      deletedAt: row.deleted_at ? String(row.deleted_at) : null,
    };
  }

  async listCollections(options: {
    includeDemo: boolean;
    coopId?: EntityId;
    henId?: EntityId;
    date?: string;
  }): Promise<EggCollection[]> {
    const driver = await this.ensureDriver();
    const conditions = ["deleted_at IS NULL"];
    const params: string[] = [];
    if (!options.includeDemo) {
      conditions.push("id NOT LIKE 'demo-%'");
    }
    if (options.coopId) {
      conditions.push("coop_id = ?");
      params.push(options.coopId);
    }
    if (options.henId) {
      conditions.push("hen_id = ?");
      params.push(options.henId);
    }
    if (options.date) {
      conditions.push("collected_at = ?");
      params.push(options.date);
    }

    const rows = await driver.getAllAsync<Record<string, unknown>>(
      `SELECT * FROM egg_collections WHERE ${conditions.join(" AND ")}
       ORDER BY collected_at DESC, COALESCE(collected_time, '00:00') DESC, created_at DESC`,
      params
    );
    return rows.map((r) => this.mapCollection(r));
  }

  async getCollectionById(id: EntityId): Promise<EggCollection | null> {
    const driver = await this.ensureDriver();
    const row = await driver.getFirstAsync<Record<string, unknown>>(
      "SELECT * FROM egg_collections WHERE id = ? AND deleted_at IS NULL",
      [id]
    );
    return row ? this.mapCollection(row) : null;
  }

  async createCollection(input: CreateCollectionInput): Promise<EggCollection> {
    if (input.entryKind === "zero_confirmed") {
      return this.confirmZeroDay({
        collectedAt: input.collectedAt,
        coopId: input.coopId ?? null,
        groupId: input.groupId ?? null,
        notes: input.notes ?? null,
      });
    }

    const collectedAt = input.collectedAt.trim();
    if (!collectedAt) {
      throw new EggValidationError("EGG_DATE_REQUIRED");
    }
    const quantity = Math.floor(input.quantity);
    const brokenCount = Math.floor(input.brokenCount ?? 0);
    const dirtyCount = Math.floor(input.dirtyCount ?? 0);
    validateCollectionNumbers(quantity, brokenCount, dirtyCount, "collection");

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const item: EggCollection = {
      id: generateId("egg"),
      coopId: input.coopId ?? null,
      groupId: input.groupId ?? null,
      henId: input.henId ?? null,
      collectedAt,
      collectedTime: input.collectedTime?.trim() || localTimeHHMM(),
      quantity,
      brokenCount,
      dirtyCount,
      entryKind: "collection",
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await driver.withTransactionAsync(async () => {
      // Clear any previous zero-day confirmation for this date (same coop or global)
      if (item.coopId) {
        await driver.runAsync(
          `UPDATE egg_collections
           SET deleted_at = ?, updated_at = ?
           WHERE deleted_at IS NULL
             AND collected_at = ?
             AND (entry_kind = 'zero_confirmed' OR quantity = 0)
             AND (coop_id = ? OR coop_id IS NULL)`,
          [now, now, collectedAt, item.coopId]
        );
      } else {
        await driver.runAsync(
          `UPDATE egg_collections
           SET deleted_at = ?, updated_at = ?
           WHERE deleted_at IS NULL
             AND collected_at = ?
             AND (entry_kind = 'zero_confirmed' OR quantity = 0)`,
          [now, now, collectedAt]
        );
      }

      await driver.runAsync(
        `INSERT INTO egg_collections
         (id, coop_id, group_id, hen_id, collected_at, collected_time, quantity, broken_count, dirty_count, entry_kind, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.id,
          item.coopId ?? null,
          item.groupId ?? null,
          item.henId ?? null,
          item.collectedAt,
          item.collectedTime ?? null,
          item.quantity,
          item.brokenCount,
          item.dirtyCount,
          "collection",
          item.notes ?? null,
          item.createdAt,
          item.updatedAt,
        ]
      );
    });

    return item;
  }

  async confirmZeroDay(input: ConfirmZeroDayInput): Promise<EggCollection> {
    const collectedAt = input.collectedAt.trim();
    if (!collectedAt) {
      throw new EggValidationError("EGG_DATE_REQUIRED");
    }

    const driver = await this.ensureDriver();
    const coopId = input.coopId ?? null;
    const groupId = input.groupId ?? null;
    const now = new Date().toISOString();
    let result!: EggCollection;

    await driver.withTransactionAsync(async () => {
      const existingRows = await driver.getAllAsync<Record<string, unknown>>(
        `SELECT * FROM egg_collections
         WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%' AND collected_at = ?`,
        [collectedAt]
      );
      const existing = existingRows.map((r) => this.mapCollection(r));
      const hasPositive = existing.some((c) => {
        if (!isPositiveCollectionRecord(c)) return false;
        if (!coopId) return true;
        return c.coopId === coopId || !c.coopId;
      });
      if (hasPositive) {
        throw new EggValidationError("EGG_DATE_HAS_PRODUCTION");
      }

      const duplicateZero = existing.find(
        (c) => isZeroConfirmedRecord(c) && (c.coopId ?? null) === coopId
      );
      if (duplicateZero) {
        const nextNotes = input.notes !== undefined ? input.notes?.trim() || null : duplicateZero.notes;
        await driver.runAsync(
          "UPDATE egg_collections SET notes = ?, updated_at = ? WHERE id = ?",
          [nextNotes ?? null, now, duplicateZero.id]
        );
        result = {
          ...duplicateZero,
          notes: nextNotes ?? null,
          updatedAt: now,
        };
        return;
      }

      result = {
        id: generateId("egg"),
        coopId,
        groupId,
        henId: null,
        collectedAt,
        collectedTime: localTimeHHMM(),
        quantity: 0,
        brokenCount: 0,
        dirtyCount: 0,
        entryKind: "zero_confirmed",
        notes: input.notes?.trim() || null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };

      await driver.runAsync(
        `INSERT INTO egg_collections
         (id, coop_id, group_id, hen_id, collected_at, collected_time, quantity, broken_count, dirty_count, entry_kind, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          result.id,
          result.coopId ?? null,
          result.groupId ?? null,
          null,
          result.collectedAt,
          result.collectedTime ?? null,
          0,
          0,
          0,
          "zero_confirmed",
          result.notes ?? null,
          result.createdAt,
          result.updatedAt,
        ]
      );
    });

    return result;
  }

  async updateCollection(
    id: EntityId,
    input: UpdateCollectionInput
  ): Promise<EggCollection> {
    const driver = await this.ensureDriver();
    let updated!: EggCollection;

    await driver.withTransactionAsync(async () => {
      const row = await driver.getFirstAsync<Record<string, unknown>>(
        "SELECT * FROM egg_collections WHERE id = ? AND deleted_at IS NULL",
        [id]
      );
      if (!row) {
        throw new EggValidationError("NOT_FOUND");
      }
      const current = this.mapCollection(row);

      const quantity =
        input.quantity !== undefined ? Math.floor(input.quantity) : current.quantity;
      const entryKind: EggCollectionEntryKind =
        input.entryKind !== undefined
          ? input.entryKind
          : quantity > 0
            ? "collection"
            : current.entryKind ?? "collection";
      const brokenCount =
        entryKind === "zero_confirmed"
          ? 0
          : input.brokenCount !== undefined
            ? Math.floor(input.brokenCount)
            : current.brokenCount;
      const dirtyCount =
        entryKind === "zero_confirmed"
          ? 0
          : input.dirtyCount !== undefined
            ? Math.floor(input.dirtyCount)
            : current.dirtyCount;
      validateCollectionNumbers(quantity, brokenCount, dirtyCount, entryKind);

      const nextDate = input.collectedAt?.trim() || current.collectedAt;
      if (!nextDate) {
        throw new EggValidationError("EGG_DATE_REQUIRED");
      }

      const [allRows, movRows] = await Promise.all([
        driver.getAllAsync<Record<string, unknown>>(
          "SELECT * FROM egg_collections WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%'"
        ),
        driver.getAllAsync<{ quantity: number }>(
          "SELECT quantity FROM egg_inventory_movements WHERE id NOT LIKE 'demo-%'"
        ),
      ]);
      const allCollections = allRows.map((r) => this.mapCollection(r));
      const simulatedNet = allCollections
        .map((c) => (c.id === id ? { ...c, quantity, brokenCount } : c))
        .reduce((acc, c) => acc + Math.max(0, c.quantity - c.brokenCount), 0);
      const outbound = movRows.reduce((acc, m) => acc + Number(m.quantity), 0);
      if (simulatedNet < outbound) {
        throw new EggValidationError("EGG_INSUFFICIENT_STOCK");
      }

      const now = new Date().toISOString();
      if (entryKind === "collection" && quantity > 0) {
        await driver.runAsync(
          `UPDATE egg_collections
           SET deleted_at = ?, updated_at = ?
           WHERE deleted_at IS NULL
             AND id != ?
             AND collected_at = ?
             AND (entry_kind = 'zero_confirmed' OR quantity = 0)`,
          [now, now, id, nextDate]
        );
      }

      updated = {
        ...current,
        coopId: input.coopId !== undefined ? input.coopId : current.coopId,
        groupId: input.groupId !== undefined ? input.groupId : current.groupId,
        henId: input.henId !== undefined ? input.henId : current.henId,
        collectedAt: nextDate,
        collectedTime:
          input.collectedTime !== undefined
            ? input.collectedTime?.trim() || null
            : current.collectedTime,
        quantity,
        brokenCount,
        dirtyCount,
        entryKind,
        notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
        updatedAt: now,
      };

      await driver.runAsync(
        `UPDATE egg_collections
         SET coop_id = ?, group_id = ?, hen_id = ?, collected_at = ?, collected_time = ?,
             quantity = ?, broken_count = ?, dirty_count = ?, entry_kind = ?, notes = ?, updated_at = ?
         WHERE id = ?`,
        [
          updated.coopId ?? null,
          updated.groupId ?? null,
          updated.henId ?? null,
          updated.collectedAt,
          updated.collectedTime ?? null,
          updated.quantity,
          updated.brokenCount,
          updated.dirtyCount,
          updated.entryKind ?? "collection",
          updated.notes ?? null,
          updated.updatedAt,
          id,
        ]
      );
    });

    return updated;
  }

  async deleteCollection(id: EntityId): Promise<void> {
    const driver = await this.ensureDriver();
    await driver.withTransactionAsync(async () => {
      const currentRow = await driver.getFirstAsync<Record<string, unknown>>(
        "SELECT * FROM egg_collections WHERE id = ? AND deleted_at IS NULL",
        [id]
      );
      if (!currentRow) return;

      const [allRows, movRows] = await Promise.all([
        driver.getAllAsync<Record<string, unknown>>(
          "SELECT * FROM egg_collections WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%'"
        ),
        driver.getAllAsync<{ quantity: number }>(
          "SELECT quantity FROM egg_inventory_movements WHERE id NOT LIKE 'demo-%'"
        ),
      ]);

      const remainingNet = allRows
        .map((r) => this.mapCollection(r))
        .filter((c) => c.id !== id)
        .reduce((acc, c) => acc + Math.max(0, c.quantity - c.brokenCount), 0);
      const outbound = movRows.reduce((acc, m) => acc + Number(m.quantity), 0);
      if (remainingNet < outbound) {
        throw new EggValidationError("EGG_INSUFFICIENT_STOCK");
      }

      const now = new Date().toISOString();
      await driver.runAsync(
        "UPDATE egg_collections SET deleted_at = ?, updated_at = ? WHERE id = ?",
        [now, now, id]
      );
    });
  }

  private mapMovement(row: Record<string, unknown>): EggInventoryMovement {
    return {
      id: String(row.id),
      movementType: String(row.movement_type) as EggMovementType,
      quantity: Number(row.quantity),
      occurredAt: String(row.occurred_at),
      referenceType: String(row.reference_type) as EggMovementReferenceType,
      referenceId: row.reference_id ? String(row.reference_id) : null,
      coopId: row.coop_id ? String(row.coop_id) : null,
      groupId: row.group_id ? String(row.group_id) : null,
      notes: row.notes ? String(row.notes) : null,
      createdAt: String(row.created_at),
      updatedAt: row.updated_at ? String(row.updated_at) : null,
    };
  }

  async listMovements(includeDemo: boolean): Promise<EggInventoryMovement[]> {
    const driver = await this.ensureDriver();
    const sql = includeDemo
      ? "SELECT * FROM egg_inventory_movements ORDER BY occurred_at DESC, created_at DESC"
      : "SELECT * FROM egg_inventory_movements WHERE id NOT LIKE 'demo-%' ORDER BY occurred_at DESC, created_at DESC";
    const rows = await driver.getAllAsync<Record<string, unknown>>(sql);
    return rows.map((r) => this.mapMovement(r));
  }

  async recordMovement(input: CreateMovementInput): Promise<EggInventoryMovement> {
    const quantity = Math.floor(input.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new EggValidationError("EGG_QUANTITY_INVALID");
    }
    const occurredAt = input.occurredAt.trim();
    if (!occurredAt) {
      throw new EggValidationError("EGG_DATE_REQUIRED");
    }

    const driver = await this.ensureDriver();
    const refType = input.referenceType ?? "manual";
    let movement!: EggInventoryMovement;

    await driver.withTransactionAsync(async () => {
      if (input.referenceId) {
        const dup = await driver.getFirstAsync<{ id: string }>(
          "SELECT id FROM egg_inventory_movements WHERE reference_type = ? AND reference_id = ? AND movement_type = ?",
          [refType, input.referenceId, input.movementType]
        );
        if (dup) {
          throw new EggValidationError("EGG_DUPLICATE_MOVEMENT");
        }
      }

      const [colRows, movRows] = await Promise.all([
        driver.getAllAsync<Record<string, unknown>>(
          "SELECT * FROM egg_collections WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%'"
        ),
        driver.getAllAsync<Record<string, unknown>>(
          "SELECT * FROM egg_inventory_movements WHERE id NOT LIKE 'demo-%'"
        ),
      ]);
      const cols = colRows.map((r) => this.mapCollection(r));
      const movs = movRows.map((r) => this.mapMovement(r));
      const stock = computeEggStockSummary(cols, movs);
      if (quantity > stock.available) {
        throw new EggValidationError("EGG_INSUFFICIENT_STOCK");
      }

      const now = new Date().toISOString();
      movement = {
        id: generateId("mov"),
        movementType: input.movementType,
        quantity,
        occurredAt,
        referenceType: refType,
        referenceId: input.referenceId ?? null,
        coopId: input.coopId ?? null,
        groupId: input.groupId ?? null,
        notes: input.notes?.trim() || null,
        createdAt: now,
        updatedAt: now,
      };

      await driver.runAsync(
        `INSERT INTO egg_inventory_movements
         (id, movement_type, quantity, occurred_at, reference_type, reference_id, coop_id, group_id, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          movement.id,
          movement.movementType,
          movement.quantity,
          movement.occurredAt,
          movement.referenceType,
          movement.referenceId ?? null,
          movement.coopId ?? null,
          movement.groupId ?? null,
          movement.notes ?? null,
          movement.createdAt,
          movement.updatedAt ?? movement.createdAt,
        ]
      );
    });

    return movement;
  }

  async updateMovement(
    id: EntityId,
    input: UpdateMovementInput
  ): Promise<EggInventoryMovement> {
    const driver = await this.ensureDriver();
    let updated!: EggInventoryMovement;

    await driver.withTransactionAsync(async () => {
      const row = await driver.getFirstAsync<Record<string, unknown>>(
        "SELECT * FROM egg_inventory_movements WHERE id = ?",
        [id]
      );
      if (!row) {
        throw new EggValidationError("NOT_FOUND");
      }
      const current = this.mapMovement(row);

      const quantity =
        input.quantity !== undefined ? Math.floor(input.quantity) : current.quantity;
      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw new EggValidationError("EGG_QUANTITY_INVALID");
      }
      const occurredAt =
        input.occurredAt !== undefined ? input.occurredAt.trim() : current.occurredAt;
      if (!occurredAt) {
        throw new EggValidationError("EGG_DATE_REQUIRED");
      }

      const [colRows, movRows] = await Promise.all([
        driver.getAllAsync<Record<string, unknown>>(
          "SELECT * FROM egg_collections WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%'"
        ),
        driver.getAllAsync<Record<string, unknown>>(
          "SELECT * FROM egg_inventory_movements WHERE id NOT LIKE 'demo-%' AND id != ?",
          [id]
        ),
      ]);
      const cols = colRows.map((r) => this.mapCollection(r));
      const otherMovs = movRows.map((r) => this.mapMovement(r));
      const stockWithoutCurrent = computeEggStockSummary(cols, otherMovs);
      if (quantity > stockWithoutCurrent.available) {
        throw new EggValidationError("EGG_INSUFFICIENT_STOCK");
      }

      const now = new Date().toISOString();
      updated = {
        ...current,
        quantity,
        occurredAt,
        coopId: input.coopId !== undefined ? input.coopId : current.coopId ?? null,
        groupId: input.groupId !== undefined ? input.groupId : current.groupId ?? null,
        notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes ?? null,
        updatedAt: now,
      };

      await driver.runAsync(
        `UPDATE egg_inventory_movements
         SET quantity = ?, occurred_at = ?, coop_id = ?, group_id = ?, notes = ?, updated_at = ?
         WHERE id = ?`,
        [
          updated.quantity,
          updated.occurredAt,
          updated.coopId ?? null,
          updated.groupId ?? null,
          updated.notes ?? null,
          now,
          id,
        ]
      );
    });

    return updated;
  }

  async deleteMovement(id: EntityId): Promise<void> {
    const driver = await this.ensureDriver();
    await driver.runAsync("DELETE FROM egg_inventory_movements WHERE id = ?", [id]);
  }

  async getStockSummary(includeDemo: boolean): Promise<EggStockSummary> {
    const [collections, movements] = await Promise.all([
      this.listCollections({ includeDemo }),
      this.listMovements(includeDemo),
    ]);
    return computeEggStockSummary(collections, movements);
  }
}

interface StoredEggState {
  collections: EggCollection[];
  movements: EggInventoryMovement[];
}

const WEB_EGG_KEY = "flock:eggs:v3";

export class KeyValueEggRepository implements EggRepository {
  private store: KeyValueStore;

  constructor(store: KeyValueStore = AsyncStorage) {
    this.store = store;
  }

  private async readState(): Promise<StoredEggState> {
    const raw = await this.store.getItem(WEB_EGG_KEY);
    if (!raw) return { collections: [], movements: [] };
    try {
      const parsed = JSON.parse(raw) as Partial<StoredEggState>;
      return {
        collections: (parsed.collections ?? []).map((c) => ({
          ...c,
          entryKind:
            c.entryKind ?? (c.quantity === 0 ? "zero_confirmed" : "collection"),
        })),
        movements: parsed.movements ?? [],
      };
    } catch {
      return { collections: [], movements: [] };
    }
  }

  private async writeState(state: StoredEggState): Promise<void> {
    await this.store.setItem(WEB_EGG_KEY, JSON.stringify(state));
  }

  async listCollections(options: {
    includeDemo: boolean;
    coopId?: EntityId;
    henId?: EntityId;
    date?: string;
  }): Promise<EggCollection[]> {
    const state = await this.readState();
    const real = state.collections.filter((c) => !c.deletedAt);
    const all = options.includeDemo
      ? [...real, ...createDemoDataset().eggCollections]
      : real;

    return all
      .filter((c) => {
        if (options.coopId && c.coopId !== options.coopId) return false;
        if (options.henId && c.henId !== options.henId) return false;
        if (options.date && c.collectedAt !== options.date) return false;
        return true;
      })
      .sort((a, b) => {
        const dDiff = b.collectedAt.localeCompare(a.collectedAt);
        if (dDiff !== 0) return dDiff;
        const tDiff = (b.collectedTime ?? "").localeCompare(a.collectedTime ?? "");
        if (tDiff !== 0) return tDiff;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }

  async getCollectionById(id: EntityId): Promise<EggCollection | null> {
    const state = await this.readState();
    return state.collections.find((c) => c.id === id && !c.deletedAt) ?? null;
  }

  async createCollection(input: CreateCollectionInput): Promise<EggCollection> {
    if (input.entryKind === "zero_confirmed") {
      return this.confirmZeroDay({
        collectedAt: input.collectedAt,
        coopId: input.coopId ?? null,
        groupId: input.groupId ?? null,
        notes: input.notes ?? null,
      });
    }

    const collectedAt = input.collectedAt.trim();
    if (!collectedAt) throw new EggValidationError("EGG_DATE_REQUIRED");
    const quantity = Math.floor(input.quantity);
    const brokenCount = Math.floor(input.brokenCount ?? 0);
    const dirtyCount = Math.floor(input.dirtyCount ?? 0);
    validateCollectionNumbers(quantity, brokenCount, dirtyCount, "collection");

    const state = await this.readState();
    const now = new Date().toISOString();
    const coopId = input.coopId ?? null;

    // Clear prior zero-day confirmation on the same date (matching coop or global)
    state.collections = state.collections.map((c) => {
      if (c.deletedAt || c.collectedAt !== collectedAt || !isZeroConfirmedRecord(c)) {
        return c;
      }
      if (!coopId || c.coopId === coopId || !c.coopId) {
        return { ...c, deletedAt: now, updatedAt: now };
      }
      return c;
    });

    const item: EggCollection = {
      id: generateId("egg"),
      coopId,
      groupId: input.groupId ?? null,
      henId: input.henId ?? null,
      collectedAt,
      collectedTime: input.collectedTime?.trim() || localTimeHHMM(),
      quantity,
      brokenCount,
      dirtyCount,
      entryKind: "collection",
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.collections.unshift(item);
    await this.writeState(state);
    return item;
  }

  async confirmZeroDay(input: ConfirmZeroDayInput): Promise<EggCollection> {
    const collectedAt = input.collectedAt.trim();
    if (!collectedAt) throw new EggValidationError("EGG_DATE_REQUIRED");
    const coopId = input.coopId ?? null;
    const groupId = input.groupId ?? null;

    const state = await this.readState();
    const activeOnDate = state.collections.filter(
      (c) => !c.deletedAt && c.collectedAt === collectedAt
    );

    const hasPositive = activeOnDate.some((c) => {
      if (!isPositiveCollectionRecord(c)) return false;
      if (!coopId) return true;
      return c.coopId === coopId || !c.coopId;
    });
    if (hasPositive) {
      throw new EggValidationError("EGG_DATE_HAS_PRODUCTION");
    }

    const now = new Date().toISOString();
    const existingZeroIdx = state.collections.findIndex(
      (c) =>
        !c.deletedAt &&
        c.collectedAt === collectedAt &&
        isZeroConfirmedRecord(c) &&
        (c.coopId ?? null) === coopId
    );

    if (existingZeroIdx !== -1) {
      const current = state.collections[existingZeroIdx];
      const nextNotes =
        input.notes !== undefined ? input.notes?.trim() || null : current.notes;
      const updated: EggCollection = {
        ...current,
        notes: nextNotes,
        updatedAt: now,
      };
      state.collections[existingZeroIdx] = updated;
      await this.writeState(state);
      return updated;
    }

    const item: EggCollection = {
      id: generateId("egg"),
      coopId,
      groupId,
      henId: null,
      collectedAt,
      collectedTime: localTimeHHMM(),
      quantity: 0,
      brokenCount: 0,
      dirtyCount: 0,
      entryKind: "zero_confirmed",
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.collections.unshift(item);
    await this.writeState(state);
    return item;
  }

  async updateCollection(
    id: EntityId,
    input: UpdateCollectionInput
  ): Promise<EggCollection> {
    const state = await this.readState();
    const idx = state.collections.findIndex((c) => c.id === id && !c.deletedAt);
    if (idx === -1) throw new EggValidationError("NOT_FOUND");

    const current = state.collections[idx];
    const quantity =
      input.quantity !== undefined ? Math.floor(input.quantity) : current.quantity;
    const entryKind: EggCollectionEntryKind =
      input.entryKind !== undefined
        ? input.entryKind
        : quantity > 0
          ? "collection"
          : current.entryKind ?? "collection";
    const brokenCount =
      entryKind === "zero_confirmed"
        ? 0
        : input.brokenCount !== undefined
          ? Math.floor(input.brokenCount)
          : current.brokenCount;
    const dirtyCount =
      entryKind === "zero_confirmed"
        ? 0
        : input.dirtyCount !== undefined
          ? Math.floor(input.dirtyCount)
          : current.dirtyCount;
    validateCollectionNumbers(quantity, brokenCount, dirtyCount, entryKind);

    const nextDate = input.collectedAt?.trim() || current.collectedAt;
    if (!nextDate) throw new EggValidationError("EGG_DATE_REQUIRED");

    const simulatedNet = state.collections
      .filter((c) => !c.deletedAt)
      .map((c) => (c.id === id ? { ...c, quantity, brokenCount } : c))
      .reduce((acc, c) => acc + Math.max(0, c.quantity - c.brokenCount), 0);
    const outbound = state.movements.reduce((acc, m) => acc + m.quantity, 0);
    if (simulatedNet < outbound) {
      throw new EggValidationError("EGG_INSUFFICIENT_STOCK");
    }

    const now = new Date().toISOString();
    if (entryKind === "collection" && quantity > 0) {
      state.collections = state.collections.map((c) => {
        if (
          c.id !== id &&
          !c.deletedAt &&
          c.collectedAt === nextDate &&
          isZeroConfirmedRecord(c)
        ) {
          return { ...c, deletedAt: now, updatedAt: now };
        }
        return c;
      });
    }

    const updated: EggCollection = {
      ...current,
      coopId: input.coopId !== undefined ? input.coopId : current.coopId,
      groupId: input.groupId !== undefined ? input.groupId : current.groupId,
      henId: input.henId !== undefined ? input.henId : current.henId,
      collectedAt: nextDate,
      collectedTime:
        input.collectedTime !== undefined
          ? input.collectedTime?.trim() || null
          : current.collectedTime,
      quantity,
      brokenCount,
      dirtyCount,
      entryKind,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: now,
    };
    state.collections[idx] = updated;
    await this.writeState(state);
    return updated;
  }

  async deleteCollection(id: EntityId): Promise<void> {
    const state = await this.readState();
    const idx = state.collections.findIndex((c) => c.id === id && !c.deletedAt);
    if (idx === -1) return;

    const remainingNet = state.collections
      .filter((c) => !c.deletedAt && c.id !== id)
      .reduce((acc, c) => acc + Math.max(0, c.quantity - c.brokenCount), 0);
    const outbound = state.movements.reduce((acc, m) => acc + m.quantity, 0);
    if (remainingNet < outbound) {
      throw new EggValidationError("EGG_INSUFFICIENT_STOCK");
    }

    const now = new Date().toISOString();
    state.collections[idx] = {
      ...state.collections[idx],
      deletedAt: now,
      updatedAt: now,
    };
    await this.writeState(state);
  }

  async listMovements(_includeDemo: boolean): Promise<EggInventoryMovement[]> {
    const state = await this.readState();
    return [...state.movements].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }

  async recordMovement(input: CreateMovementInput): Promise<EggInventoryMovement> {
    const quantity = Math.floor(input.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new EggValidationError("EGG_QUANTITY_INVALID");
    }
    const occurredAt = input.occurredAt.trim();
    if (!occurredAt) throw new EggValidationError("EGG_DATE_REQUIRED");

    const state = await this.readState();
    const refType = input.referenceType ?? "manual";
    if (
      input.referenceId &&
      state.movements.some(
        (m) =>
          m.referenceType === refType &&
          m.referenceId === input.referenceId &&
          m.movementType === input.movementType
      )
    ) {
      throw new EggValidationError("EGG_DUPLICATE_MOVEMENT");
    }

    const stock = computeEggStockSummary(
      state.collections.filter((c) => !c.deletedAt),
      state.movements
    );
    if (quantity > stock.available) {
      throw new EggValidationError("EGG_INSUFFICIENT_STOCK");
    }

    const now = new Date().toISOString();
    const movement: EggInventoryMovement = {
      id: generateId("mov"),
      movementType: input.movementType,
      quantity,
      occurredAt,
      referenceType: refType,
      referenceId: input.referenceId ?? null,
      coopId: input.coopId ?? null,
      groupId: input.groupId ?? null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
    };
    state.movements.unshift(movement);
    await this.writeState(state);
    return movement;
  }

  async updateMovement(
    id: EntityId,
    input: UpdateMovementInput
  ): Promise<EggInventoryMovement> {
    const state = await this.readState();
    const idx = state.movements.findIndex((m) => m.id === id);
    if (idx === -1) {
      throw new EggValidationError("NOT_FOUND");
    }
    const current = state.movements[idx];

    const quantity =
      input.quantity !== undefined ? Math.floor(input.quantity) : current.quantity;
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new EggValidationError("EGG_QUANTITY_INVALID");
    }
    const occurredAt =
      input.occurredAt !== undefined ? input.occurredAt.trim() : current.occurredAt;
    if (!occurredAt) {
      throw new EggValidationError("EGG_DATE_REQUIRED");
    }

    const otherMovements = state.movements.filter((m) => m.id !== id);
    const stockWithoutCurrent = computeEggStockSummary(
      state.collections.filter((c) => !c.deletedAt),
      otherMovements
    );
    if (quantity > stockWithoutCurrent.available) {
      throw new EggValidationError("EGG_INSUFFICIENT_STOCK");
    }

    const now = new Date().toISOString();
    const updated: EggInventoryMovement = {
      ...current,
      quantity,
      occurredAt,
      coopId: input.coopId !== undefined ? input.coopId : current.coopId ?? null,
      groupId: input.groupId !== undefined ? input.groupId : current.groupId ?? null,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes ?? null,
      updatedAt: now,
    };
    state.movements[idx] = updated;
    await this.writeState(state);
    return updated;
  }

  async deleteMovement(id: EntityId): Promise<void> {
    const state = await this.readState();
    state.movements = state.movements.filter((m) => m.id !== id);
    await this.writeState(state);
  }

  async getStockSummary(includeDemo: boolean): Promise<EggStockSummary> {
    const [collections, movements] = await Promise.all([
      this.listCollections({ includeDemo }),
      this.listMovements(includeDemo),
    ]);
    return computeEggStockSummary(collections, movements);
  }
}

export const eggRepository: EggRepository = createRuntimeBackendProxy<EggRepository>(
  () => new KeyValueEggRepository(),
  () => new SqliteEggRepository()
);
