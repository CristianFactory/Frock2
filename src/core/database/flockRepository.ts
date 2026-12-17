import {
  deleteStoredHenPhoto,
  isDataUrlPhoto,
  persistHenPhoto,
  type PhotoRuntimeDeps,
} from "../platform/photoStorage";
import { AsyncStorage, createRuntimeBackendProxy } from "../platform/webStorage";
import type {
  BirdSex,
  Coop,
  EntityId,
  FlockGroup,
  FlockHistoryEntityType,
  FlockHistoryEntry,
  FlockHistoryEventType,
  FlockPurpose,
  Hen,
  HenStatus,
  LossReason,
  ManagementMode,
} from "../models";
import { createDemoDataset } from "./demoSeed";
import type { DatabaseDriver } from "./driver";
import { runMigrations } from "./migrations";
import { ExpoSqliteDriver } from "./sqliteDriver";

export interface CreateCoopInput {
  name: string;
  capacity: number;
  locationNote?: string | null;
  managementMode: ManagementMode;
  notes?: string | null;
}

export interface UpdateCoopInput {
  name?: string;
  capacity?: number;
  locationNote?: string | null;
  managementMode?: ManagementMode;
  notes?: string | null;
}

export interface CreateGroupInput {
  coopId: EntityId;
  name: string;
  breed?: string;
  birdCount: number;
  purpose?: FlockPurpose;
  acquiredAt?: string;
  approxAgeMonths?: number | null;
  hatchDate?: string | null;
  notes?: string | null;
}

export interface UpdateGroupInput {
  name?: string;
  breed?: string;
  birdCount?: number;
  purpose?: FlockPurpose;
  acquiredAt?: string;
  approxAgeMonths?: number | null;
  hatchDate?: string | null;
  notes?: string | null;
}

export interface CreateHenInput {
  coopId: EntityId;
  groupId?: EntityId | null;
  name?: string | null;
  ringCode: string;
  photoUri?: string | null;
  breed: string;
  sex: BirdSex;
  hatchDate?: string | null;
  approxAgeMonths?: number | null;
  acquiredAt?: string | null;
  status: HenStatus;
  notes?: string | null;
}

export interface UpdateHenInput {
  coopId?: EntityId;
  groupId?: EntityId | null;
  name?: string | null;
  ringCode?: string;
  photoUri?: string | null;
  breed?: string;
  sex?: BirdSex;
  hatchDate?: string | null;
  approxAgeMonths?: number | null;
  acquiredAt?: string | null;
  status?: HenStatus;
  notes?: string | null;
}

export class RepositoryValidationError extends Error {
  public readonly code:
    | "COOP_NAME_REQUIRED"
    | "COOP_CAPACITY_INVALID"
    | "COOP_DUPLICATE_NAME"
    | "GROUP_NAME_REQUIRED"
    | "GROUP_BREED_REQUIRED"
    | "GROUP_COUNT_INVALID"
    | "GROUP_DUPLICATE_NAME"
    | "LOSS_COUNT_INVALID"
    | "HEN_RING_REQUIRED"
    | "HEN_BREED_REQUIRED"
    | "HEN_DUPLICATE_RING"
    | "NOT_FOUND";

  constructor(code: RepositoryValidationError["code"], message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

export interface CoopStats {
  coop: Coop;
  groupsCount: number;
  groupBirdsCount: number;
  activeHensCount: number;
  totalHensCount: number;
  effectiveBirdCount: number;
}

export interface FlockRepository {
  listCoops(includeDemo: boolean): Promise<Coop[]>;
  listCoopStats(includeDemo: boolean): Promise<CoopStats[]>;
  getCoopById(id: EntityId): Promise<Coop | null>;
  createCoop(input: CreateCoopInput): Promise<Coop>;
  updateCoop(id: EntityId, input: UpdateCoopInput): Promise<Coop>;
  changeCoopMode(id: EntityId, mode: ManagementMode): Promise<Coop>;
  deleteCoop(id: EntityId): Promise<void>;

  listGroups(options: { coopId?: EntityId; includeDemo: boolean }): Promise<FlockGroup[]>;
  getGroupById(id: EntityId): Promise<FlockGroup | null>;
  createGroup(input: CreateGroupInput): Promise<FlockGroup>;
  updateGroup(id: EntityId, input: UpdateGroupInput): Promise<FlockGroup>;
  recordGroupLoss(
    groupId: EntityId,
    count: number,
    reason: LossReason,
    notes?: string
  ): Promise<FlockGroup>;
  deleteGroup(id: EntityId): Promise<void>;

  listHens(options: {
    coopId?: EntityId;
    groupId?: EntityId;
    includeDemo: boolean;
  }): Promise<Hen[]>;
  getHenById(id: EntityId): Promise<Hen | null>;
  createHen(input: CreateHenInput): Promise<Hen>;
  updateHen(id: EntityId, input: UpdateHenInput): Promise<Hen>;
  deleteHen(id: EntityId): Promise<void>;

  listHistory(options: {
    entityType?: FlockHistoryEntityType;
    entityId?: EntityId;
    coopId?: EntityId;
  }): Promise<FlockHistoryEntry[]>;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function isDemoId(id: string): boolean {
  return id.startsWith("demo-");
}

function computeCoopStats(
  coop: Coop,
  groups: FlockGroup[],
  hens: Hen[]
): CoopStats {
  const coopGroups = groups.filter((g) => g.coopId === coop.id && !g.deletedAt);
  const coopHens = hens.filter((h) => h.coopId === coop.id && !h.deletedAt);
  const groupBirdsCount = coopGroups.reduce((acc, g) => acc + g.birdCount, 0);
  const activeHensCount = coopHens.filter(
    (h) => h.status === "active" || h.status === "sick"
  ).length;
  const ungroupedActiveHensCount = coopHens.filter(
    (h) => (h.status === "active" || h.status === "sick") && !h.groupId
  ).length;

  let effectiveBirdCount = 0;
  if (coop.managementMode === "group") {
    effectiveBirdCount = groupBirdsCount;
  } else if (coop.managementMode === "individual") {
    effectiveBirdCount = activeHensCount;
  } else {
    effectiveBirdCount = groupBirdsCount + ungroupedActiveHensCount;
  }

  return {
    coop,
    groupsCount: coopGroups.length,
    groupBirdsCount,
    activeHensCount,
    totalHensCount: coopHens.length,
    effectiveBirdCount,
  };
}

export class SqliteFlockRepository implements FlockRepository {
  private driver: DatabaseDriver | null = null;
  private photoDeps?: PhotoRuntimeDeps;

  constructor(driver?: DatabaseDriver, photoDeps?: PhotoRuntimeDeps) {
    if (driver) {
      this.driver = driver;
    }
    this.photoDeps = photoDeps;
  }

  private async ensureDriver(): Promise<DatabaseDriver> {
    if (!this.driver) {
      this.driver = await ExpoSqliteDriver.open("flock.db");
      await runMigrations(this.driver);
    }
    return this.driver;
  }

  private async appendHistory(
    driver: DatabaseDriver,
    entry: Omit<FlockHistoryEntry, "id" | "createdAt">
  ): Promise<void> {
    const id = generateId("hist");
    const createdAt = new Date().toISOString();
    await driver.runAsync(
      `INSERT INTO flock_history (id, entity_type, entity_id, coop_id, event_type, quantity_delta, reason, summary, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        entry.entityType,
        entry.entityId,
        entry.coopId ?? null,
        entry.eventType,
        entry.quantityDelta ?? null,
        entry.reason ?? null,
        entry.summary,
        createdAt,
      ]
    );
  }

  private mapCoop(row: Record<string, unknown>): Coop {
    return {
      id: String(row.id),
      name: String(row.name),
      capacity: Number(row.capacity),
      locationNote: row.location_note ? String(row.location_note) : null,
      managementMode: String(row.management_mode) as ManagementMode,
      isActive: Number(row.is_active) === 1,
      notes: row.notes ? String(row.notes) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      deletedAt: row.deleted_at ? String(row.deleted_at) : null,
    };
  }

  private mapGroup(row: Record<string, unknown>): FlockGroup {
    return {
      id: String(row.id),
      coopId: String(row.coop_id),
      name: String(row.name),
      breed: row.breed ? String(row.breed) : "",
      birdCount: Number(row.bird_count),
      purpose: String(row.purpose) as FlockPurpose,
      acquiredAt: String(row.acquired_at),
      approxAgeMonths:
        row.approx_age_months !== null && row.approx_age_months !== undefined
          ? Number(row.approx_age_months)
          : null,
      hatchDate: row.hatch_date ? String(row.hatch_date) : null,
      notes: row.notes ? String(row.notes) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      deletedAt: row.deleted_at ? String(row.deleted_at) : null,
    };
  }

  private mapHen(row: Record<string, unknown>): Hen {
    return {
      id: String(row.id),
      coopId: String(row.coop_id),
      groupId: row.group_id ? String(row.group_id) : null,
      name: row.name ? String(row.name) : null,
      ringCode: row.ring_code ? String(row.ring_code) : String(row.id),
      photoUri: row.photo_uri ? String(row.photo_uri) : null,
      breed: String(row.breed),
      sex: String(row.sex) as BirdSex,
      hatchDate: row.hatch_date ? String(row.hatch_date) : null,
      approxAgeMonths:
        row.approx_age_months !== null && row.approx_age_months !== undefined
          ? Number(row.approx_age_months)
          : null,
      acquiredAt: row.acquired_at ? String(row.acquired_at) : null,
      status: String(row.status) as HenStatus,
      notes: row.notes ? String(row.notes) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      deletedAt: row.deleted_at ? String(row.deleted_at) : null,
    };
  }

  async listCoops(includeDemo: boolean): Promise<Coop[]> {
    const driver = await this.ensureDriver();
    const sql = includeDemo
      ? "SELECT * FROM coops WHERE deleted_at IS NULL ORDER BY created_at DESC"
      : "SELECT * FROM coops WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%' ORDER BY created_at DESC";
    const rows = await driver.getAllAsync<Record<string, unknown>>(sql);
    return rows.map((r) => this.mapCoop(r));
  }

  async listCoopStats(includeDemo: boolean): Promise<CoopStats[]> {
    const [coops, groups, hens] = await Promise.all([
      this.listCoops(includeDemo),
      this.listGroups({ includeDemo }),
      this.listHens({ includeDemo }),
    ]);
    return coops.map((c) => computeCoopStats(c, groups, hens));
  }

  async getCoopById(id: EntityId): Promise<Coop | null> {
    const driver = await this.ensureDriver();
    const row = await driver.getFirstAsync<Record<string, unknown>>(
      "SELECT * FROM coops WHERE id = ? AND deleted_at IS NULL",
      [id]
    );
    return row ? this.mapCoop(row) : null;
  }

  async createCoop(input: CreateCoopInput): Promise<Coop> {
    const name = input.name.trim();
    if (!name) {
      throw new RepositoryValidationError("COOP_NAME_REQUIRED");
    }
    if (!Number.isFinite(input.capacity) || input.capacity <= 0) {
      throw new RepositoryValidationError("COOP_CAPACITY_INVALID");
    }

    const driver = await this.ensureDriver();
    const existing = await this.listCoops(false);
    if (existing.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      throw new RepositoryValidationError("COOP_DUPLICATE_NAME");
    }

    const now = new Date().toISOString();
    const coop: Coop = {
      id: generateId("coop"),
      name,
      capacity: Math.floor(input.capacity),
      locationNote: input.locationNote?.trim() || null,
      managementMode: input.managementMode,
      isActive: true,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        `INSERT INTO coops (id, name, capacity, location_note, management_mode, is_active, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          coop.id,
          coop.name,
          coop.capacity,
          coop.locationNote ?? null,
          coop.managementMode,
          1,
          coop.notes ?? null,
          coop.createdAt,
          coop.updatedAt,
        ]
      );
      await this.appendHistory(driver, {
        entityType: "coop",
        entityId: coop.id,
        coopId: coop.id,
        eventType: "created",
        summary: `${coop.name} (${coop.capacity})`,
      });
    });

    return coop;
  }

  async updateCoop(id: EntityId, input: UpdateCoopInput): Promise<Coop> {
    const current = await this.getCoopById(id);
    if (!current) {
      throw new RepositoryValidationError("NOT_FOUND");
    }

    const name = input.name !== undefined ? input.name.trim() : current.name;
    if (!name) {
      throw new RepositoryValidationError("COOP_NAME_REQUIRED");
    }
    const capacity =
      input.capacity !== undefined ? Math.floor(input.capacity) : current.capacity;
    if (!Number.isFinite(capacity) || capacity <= 0) {
      throw new RepositoryValidationError("COOP_CAPACITY_INVALID");
    }

    const driver = await this.ensureDriver();
    const existing = await this.listCoops(false);
    if (
      existing.some(
        (c) => c.id !== id && c.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      throw new RepositoryValidationError("COOP_DUPLICATE_NAME");
    }

    const updated: Coop = {
      ...current,
      name,
      capacity,
      locationNote:
        input.locationNote !== undefined
          ? input.locationNote?.trim() || null
          : current.locationNote,
      managementMode: input.managementMode ?? current.managementMode,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: new Date().toISOString(),
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        `UPDATE coops
         SET name = ?, capacity = ?, location_note = ?, management_mode = ?, notes = ?, updated_at = ?
         WHERE id = ?`,
        [
          updated.name,
          updated.capacity,
          updated.locationNote ?? null,
          updated.managementMode,
          updated.notes ?? null,
          updated.updatedAt,
          id,
        ]
      );
      await this.appendHistory(driver, {
        entityType: "coop",
        entityId: id,
        coopId: id,
        eventType: "updated",
        summary: `${updated.name} (${updated.capacity})`,
      });
    });

    return updated;
  }

  async changeCoopMode(id: EntityId, mode: ManagementMode): Promise<Coop> {
    const current = await this.getCoopById(id);
    if (!current) {
      throw new RepositoryValidationError("NOT_FOUND");
    }
    if (current.managementMode === mode) {
      return current;
    }

    const driver = await this.ensureDriver();
    const updated: Coop = {
      ...current,
      managementMode: mode,
      updatedAt: new Date().toISOString(),
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        "UPDATE coops SET management_mode = ?, updated_at = ? WHERE id = ?",
        [mode, updated.updatedAt, id]
      );
      await this.appendHistory(driver, {
        entityType: "coop",
        entityId: id,
        coopId: id,
        eventType: "mode_changed",
        summary: `${current.managementMode} → ${mode}`,
      });
    });

    return updated;
  }

  async deleteCoop(id: EntityId): Promise<void> {
    const current = await this.getCoopById(id);
    if (!current) {
      return;
    }
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();

    await driver.withTransactionAsync(async () => {
      await driver.runAsync("UPDATE hens SET deleted_at = ?, updated_at = ? WHERE coop_id = ?", [
        now,
        now,
        id,
      ]);
      await driver.runAsync(
        "UPDATE flock_groups SET deleted_at = ?, updated_at = ? WHERE coop_id = ?",
        [now, now, id]
      );
      await driver.runAsync("UPDATE coops SET deleted_at = ?, updated_at = ? WHERE id = ?", [
        now,
        now,
        id,
      ]);
      await this.appendHistory(driver, {
        entityType: "coop",
        entityId: id,
        coopId: id,
        eventType: "deleted",
        summary: current.name,
      });
    });
  }

  async listGroups(options: {
    coopId?: EntityId;
    includeDemo: boolean;
  }): Promise<FlockGroup[]> {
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
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      `SELECT * FROM flock_groups WHERE ${conditions.join(" AND ")} ORDER BY created_at DESC`,
      params
    );
    return rows.map((r) => this.mapGroup(r));
  }

  async getGroupById(id: EntityId): Promise<FlockGroup | null> {
    const driver = await this.ensureDriver();
    const row = await driver.getFirstAsync<Record<string, unknown>>(
      "SELECT * FROM flock_groups WHERE id = ? AND deleted_at IS NULL",
      [id]
    );
    return row ? this.mapGroup(row) : null;
  }

  async createGroup(input: CreateGroupInput): Promise<FlockGroup> {
    const name = input.name.trim();
    const breed = (input.breed ?? "").trim();
    if (!name) {
      throw new RepositoryValidationError("GROUP_NAME_REQUIRED");
    }
    if (!Number.isFinite(input.birdCount) || input.birdCount < 0) {
      throw new RepositoryValidationError("GROUP_COUNT_INVALID");
    }

    const driver = await this.ensureDriver();
    const siblings = await this.listGroups({ coopId: input.coopId, includeDemo: false });
    if (siblings.some((g) => g.name.toLowerCase() === name.toLowerCase())) {
      throw new RepositoryValidationError("GROUP_DUPLICATE_NAME");
    }

    const now = new Date().toISOString();
    const group: FlockGroup = {
      id: generateId("group"),
      coopId: input.coopId,
      name,
      breed,
      birdCount: Math.floor(input.birdCount),
      purpose: input.purpose ?? "laying",
      acquiredAt: input.acquiredAt?.trim() || now.slice(0, 10),
      approxAgeMonths: input.approxAgeMonths ?? null,
      hatchDate: input.hatchDate?.trim() || null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        `INSERT INTO flock_groups (id, coop_id, name, breed, bird_count, purpose, acquired_at, approx_age_months, hatch_date, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          group.id,
          group.coopId,
          group.name,
          group.breed,
          group.birdCount,
          group.purpose,
          group.acquiredAt,
          group.approxAgeMonths ?? null,
          group.hatchDate ?? null,
          group.notes ?? null,
          group.createdAt,
          group.updatedAt,
        ]
      );
      await this.appendHistory(driver, {
        entityType: "group",
        entityId: group.id,
        coopId: group.coopId,
        eventType: "created",
        quantityDelta: group.birdCount,
        summary: `${group.name} (${group.birdCount})`,
      });
    });

    return group;
  }

  async updateGroup(id: EntityId, input: UpdateGroupInput): Promise<FlockGroup> {
    const current = await this.getGroupById(id);
    if (!current) {
      throw new RepositoryValidationError("NOT_FOUND");
    }

    const name = input.name !== undefined ? input.name.trim() : current.name;
    const breed = input.breed !== undefined ? input.breed.trim() : current.breed;
    if (!name) {
      throw new RepositoryValidationError("GROUP_NAME_REQUIRED");
    }
    const birdCount =
      input.birdCount !== undefined ? Math.floor(input.birdCount) : current.birdCount;
    if (!Number.isFinite(birdCount) || birdCount < 0) {
      throw new RepositoryValidationError("GROUP_COUNT_INVALID");
    }

    const driver = await this.ensureDriver();
    const siblings = await this.listGroups({ coopId: current.coopId, includeDemo: false });
    if (
      siblings.some(
        (g) => g.id !== id && g.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      throw new RepositoryValidationError("GROUP_DUPLICATE_NAME");
    }

    const delta = birdCount - current.birdCount;
    const updated: FlockGroup = {
      ...current,
      name,
      breed,
      birdCount,
      purpose: input.purpose ?? current.purpose,
      acquiredAt: input.acquiredAt?.trim() || current.acquiredAt,
      approxAgeMonths:
        input.approxAgeMonths !== undefined
          ? input.approxAgeMonths
          : current.approxAgeMonths ?? null,
      hatchDate:
        input.hatchDate !== undefined
          ? input.hatchDate?.trim() || null
          : current.hatchDate ?? null,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: new Date().toISOString(),
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        `UPDATE flock_groups
         SET name = ?, breed = ?, bird_count = ?, purpose = ?, acquired_at = ?, approx_age_months = ?, hatch_date = ?, notes = ?, updated_at = ?
         WHERE id = ?`,
        [
          updated.name,
          updated.breed,
          updated.birdCount,
          updated.purpose,
          updated.acquiredAt,
          updated.approxAgeMonths ?? null,
          updated.hatchDate ?? null,
          updated.notes ?? null,
          updated.updatedAt,
          id,
        ]
      );
      await this.appendHistory(driver, {
        entityType: "group",
        entityId: id,
        coopId: current.coopId,
        eventType: delta !== 0 ? "quantity_updated" : "updated",
        quantityDelta: delta !== 0 ? delta : null,
        summary: `${updated.name} (${updated.birdCount})`,
      });
    });

    return updated;
  }

  async recordGroupLoss(
    groupId: EntityId,
    count: number,
    reason: LossReason,
    notes?: string
  ): Promise<FlockGroup> {
    const current = await this.getGroupById(groupId);
    if (!current) {
      throw new RepositoryValidationError("NOT_FOUND");
    }
    const lossCount = Math.floor(count);
    if (!Number.isFinite(lossCount) || lossCount <= 0 || lossCount > current.birdCount) {
      throw new RepositoryValidationError("LOSS_COUNT_INVALID");
    }

    const driver = await this.ensureDriver();
    const updated: FlockGroup = {
      ...current,
      birdCount: current.birdCount - lossCount,
      updatedAt: new Date().toISOString(),
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        "UPDATE flock_groups SET bird_count = ?, updated_at = ? WHERE id = ?",
        [updated.birdCount, updated.updatedAt, groupId]
      );
      await this.appendHistory(driver, {
        entityType: "group",
        entityId: groupId,
        coopId: current.coopId,
        eventType: "loss_recorded",
        quantityDelta: -lossCount,
        reason,
        summary: notes?.trim()
          ? `${current.name}: -${lossCount} (${reason}) — ${notes.trim()}`
          : `${current.name}: -${lossCount} (${reason})`,
      });
    });

    return updated;
  }

  async deleteGroup(id: EntityId): Promise<void> {
    const current = await this.getGroupById(id);
    if (!current) {
      return;
    }
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        "UPDATE hens SET group_id = NULL, updated_at = ? WHERE group_id = ?",
        [now, id]
      );
      await driver.runAsync(
        "UPDATE flock_groups SET deleted_at = ?, updated_at = ? WHERE id = ?",
        [now, now, id]
      );
      await this.appendHistory(driver, {
        entityType: "group",
        entityId: id,
        coopId: current.coopId,
        eventType: "deleted",
        summary: current.name,
      });
    });
  }

  async listHens(options: {
    coopId?: EntityId;
    groupId?: EntityId;
    includeDemo: boolean;
  }): Promise<Hen[]> {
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
    if (options.groupId) {
      conditions.push("group_id = ?");
      params.push(options.groupId);
    }
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      `SELECT * FROM hens WHERE ${conditions.join(" AND ")} ORDER BY created_at DESC`,
      params
    );
    return rows.map((r) => this.mapHen(r));
  }

  async getHenById(id: EntityId): Promise<Hen | null> {
    const driver = await this.ensureDriver();
    const row = await driver.getFirstAsync<Record<string, unknown>>(
      "SELECT * FROM hens WHERE id = ? AND deleted_at IS NULL",
      [id]
    );
    return row ? this.mapHen(row) : null;
  }

  async createHen(input: CreateHenInput): Promise<Hen> {
    const ringCode = input.ringCode.trim();
    const breed = input.breed.trim();
    if (!ringCode) {
      throw new RepositoryValidationError("HEN_RING_REQUIRED");
    }
    if (!breed) {
      throw new RepositoryValidationError("HEN_BREED_REQUIRED");
    }

    const driver = await this.ensureDriver();
    const existing = await this.listHens({ includeDemo: false });
    if (existing.some((h) => h.ringCode.toLowerCase() === ringCode.toLowerCase())) {
      throw new RepositoryValidationError("HEN_DUPLICATE_RING");
    }

    const now = new Date().toISOString();
    const henId = generateId("hen");
    const normalizedPhotoUri =
      input.photoUri && isDataUrlPhoto(input.photoUri)
        ? await persistHenPhoto(input.photoUri, henId, this.photoDeps)
        : input.photoUri ?? null;

    const hen: Hen = {
      id: henId,
      coopId: input.coopId,
      groupId: input.groupId ?? null,
      name: input.name?.trim() || null,
      ringCode,
      photoUri: normalizedPhotoUri,
      breed,
      sex: input.sex,
      hatchDate: input.hatchDate?.trim() || null,
      approxAgeMonths: input.approxAgeMonths ?? null,
      acquiredAt: input.acquiredAt?.trim() || now.slice(0, 10),
      status: input.status,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        `INSERT INTO hens (id, coop_id, group_id, name, ring_code, photo_uri, breed, sex, hatch_date, approx_age_months, acquired_at, status, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          hen.id,
          hen.coopId,
          hen.groupId ?? null,
          hen.name ?? null,
          hen.ringCode,
          hen.photoUri ?? null,
          hen.breed,
          hen.sex,
          hen.hatchDate ?? null,
          hen.approxAgeMonths ?? null,
          hen.acquiredAt ?? null,
          hen.status,
          hen.notes ?? null,
          hen.createdAt,
          hen.updatedAt,
        ]
      );
      await this.appendHistory(driver, {
        entityType: "hen",
        entityId: hen.id,
        coopId: hen.coopId,
        eventType: "created",
        summary: hen.name ? `${hen.name} (${hen.ringCode})` : hen.ringCode,
      });
    });

    return hen;
  }

  async updateHen(id: EntityId, input: UpdateHenInput): Promise<Hen> {
    const current = await this.getHenById(id);
    if (!current) {
      throw new RepositoryValidationError("NOT_FOUND");
    }

    const ringCode =
      input.ringCode !== undefined ? input.ringCode.trim() : current.ringCode;
    const breed = input.breed !== undefined ? input.breed.trim() : current.breed;
    if (!ringCode) {
      throw new RepositoryValidationError("HEN_RING_REQUIRED");
    }
    if (!breed) {
      throw new RepositoryValidationError("HEN_BREED_REQUIRED");
    }

    const driver = await this.ensureDriver();
    const existing = await this.listHens({ includeDemo: false });
    if (
      existing.some(
        (h) => h.id !== id && h.ringCode.toLowerCase() === ringCode.toLowerCase()
      )
    ) {
      throw new RepositoryValidationError("HEN_DUPLICATE_RING");
    }

    const nextPhotoUri =
      input.photoUri !== undefined
        ? input.photoUri && isDataUrlPhoto(input.photoUri)
          ? await persistHenPhoto(input.photoUri, id, this.photoDeps)
          : input.photoUri
        : current.photoUri;

    const statusChanged = input.status !== undefined && input.status !== current.status;
    const updated: Hen = {
      ...current,
      coopId: input.coopId ?? current.coopId,
      groupId: input.groupId !== undefined ? input.groupId : current.groupId,
      name: input.name !== undefined ? input.name?.trim() || null : current.name,
      ringCode,
      photoUri: nextPhotoUri,
      breed,
      sex: input.sex ?? current.sex,
      hatchDate:
        input.hatchDate !== undefined ? input.hatchDate?.trim() || null : current.hatchDate,
      approxAgeMonths:
        input.approxAgeMonths !== undefined
          ? input.approxAgeMonths
          : current.approxAgeMonths,
      acquiredAt:
        input.acquiredAt !== undefined
          ? input.acquiredAt?.trim() || null
          : current.acquiredAt,
      status: input.status ?? current.status,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: new Date().toISOString(),
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        `UPDATE hens
         SET coop_id = ?, group_id = ?, name = ?, ring_code = ?, photo_uri = ?, breed = ?, sex = ?,
             hatch_date = ?, approx_age_months = ?, acquired_at = ?, status = ?, notes = ?, updated_at = ?
         WHERE id = ?`,
        [
          updated.coopId,
          updated.groupId ?? null,
          updated.name ?? null,
          updated.ringCode,
          updated.photoUri ?? null,
          updated.breed,
          updated.sex,
          updated.hatchDate ?? null,
          updated.approxAgeMonths ?? null,
          updated.acquiredAt ?? null,
          updated.status,
          updated.notes ?? null,
          updated.updatedAt,
          id,
        ]
      );
      await this.appendHistory(driver, {
        entityType: "hen",
        entityId: id,
        coopId: updated.coopId,
        eventType: statusChanged ? "status_changed" : "updated",
        summary: statusChanged
          ? `${updated.ringCode}: ${current.status} → ${updated.status}`
          : updated.name
            ? `${updated.name} (${updated.ringCode})`
            : updated.ringCode,
      });
    });

    if (current.photoUri && current.photoUri !== updated.photoUri) {
      await deleteStoredHenPhoto(current.photoUri, this.photoDeps);
    }

    return updated;
  }

  async deleteHen(id: EntityId): Promise<void> {
    const current = await this.getHenById(id);
    if (!current) {
      return;
    }
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();

    await driver.withTransactionAsync(async () => {
      await driver.runAsync("UPDATE hens SET deleted_at = ?, updated_at = ? WHERE id = ?", [
        now,
        now,
        id,
      ]);
      await this.appendHistory(driver, {
        entityType: "hen",
        entityId: id,
        coopId: current.coopId,
        eventType: "deleted",
        summary: current.name ? `${current.name} (${current.ringCode})` : current.ringCode,
      });
    });

    if (current.photoUri) {
      await deleteStoredHenPhoto(current.photoUri, this.photoDeps);
    }
  }

  async listHistory(options: {
    entityType?: FlockHistoryEntityType;
    entityId?: EntityId;
    coopId?: EntityId;
  }): Promise<FlockHistoryEntry[]> {
    const driver = await this.ensureDriver();
    const conditions: string[] = [];
    const params: string[] = [];

    if (options.entityType) {
      conditions.push("entity_type = ?");
      params.push(options.entityType);
    }
    if (options.entityId) {
      conditions.push("entity_id = ?");
      params.push(options.entityId);
    }
    if (options.coopId) {
      conditions.push("coop_id = ?");
      params.push(options.coopId);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const rows = await driver.getAllAsync<{
      id: string;
      entity_type: FlockHistoryEntityType;
      entity_id: string;
      coop_id: string | null;
      event_type: FlockHistoryEventType;
      quantity_delta: number | null;
      reason: string | null;
      summary: string;
      created_at: string;
    }>(`SELECT * FROM flock_history ${where} ORDER BY created_at DESC LIMIT 100`, params);

    return rows.map((r) => ({
      id: r.id,
      entityType: r.entity_type,
      entityId: r.entity_id,
      coopId: r.coop_id,
      eventType: r.event_type,
      quantityDelta: r.quantity_delta,
      reason: r.reason,
      summary: r.summary,
      createdAt: r.created_at,
    }));
  }
}

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

interface StoredFlockState {
  coops: Coop[];
  groups: FlockGroup[];
  hens: Hen[];
  history: FlockHistoryEntry[];
}

const WEB_FLOCK_KEY = "flock:entities:v2";

export class KeyValueFlockRepository implements FlockRepository {
  private store: KeyValueStore;

  constructor(store: KeyValueStore = AsyncStorage) {
    this.store = store;
  }

  private async readState(): Promise<StoredFlockState> {
    const raw = await this.store.getItem(WEB_FLOCK_KEY);
    if (!raw) {
      return { coops: [], groups: [], hens: [], history: [] };
    }
    try {
      const parsed = JSON.parse(raw) as Partial<StoredFlockState>;
      return {
        coops: parsed.coops ?? [],
        groups: parsed.groups ?? [],
        hens: parsed.hens ?? [],
        history: parsed.history ?? [],
      };
    } catch {
      return { coops: [], groups: [], hens: [], history: [] };
    }
  }

  private async writeState(state: StoredFlockState): Promise<void> {
    await this.store.setItem(WEB_FLOCK_KEY, JSON.stringify(state));
  }

  private pushHistory(
    state: StoredFlockState,
    entry: Omit<FlockHistoryEntry, "id" | "createdAt">
  ): void {
    state.history.unshift({
      ...entry,
      id: generateId("hist"),
      createdAt: new Date().toISOString(),
    });
  }

  async listCoops(includeDemo: boolean): Promise<Coop[]> {
    const state = await this.readState();
    const real = state.coops.filter((c) => !c.deletedAt);
    if (!includeDemo) {
      return real;
    }
    const demo = createDemoDataset().coops;
    return [...real, ...demo];
  }

  async listCoopStats(includeDemo: boolean): Promise<CoopStats[]> {
    const [coops, groups, hens] = await Promise.all([
      this.listCoops(includeDemo),
      this.listGroups({ includeDemo }),
      this.listHens({ includeDemo }),
    ]);
    return coops.map((c) => computeCoopStats(c, groups, hens));
  }

  async getCoopById(id: EntityId): Promise<Coop | null> {
    if (isDemoId(id)) {
      return createDemoDataset().coops.find((c) => c.id === id) ?? null;
    }
    const state = await this.readState();
    return state.coops.find((c) => c.id === id && !c.deletedAt) ?? null;
  }

  async createCoop(input: CreateCoopInput): Promise<Coop> {
    const name = input.name.trim();
    if (!name) {
      throw new RepositoryValidationError("COOP_NAME_REQUIRED");
    }
    if (!Number.isFinite(input.capacity) || input.capacity <= 0) {
      throw new RepositoryValidationError("COOP_CAPACITY_INVALID");
    }

    const state = await this.readState();
    if (
      state.coops.some(
        (c) => !c.deletedAt && c.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      throw new RepositoryValidationError("COOP_DUPLICATE_NAME");
    }

    const now = new Date().toISOString();
    const coop: Coop = {
      id: generateId("coop"),
      name,
      capacity: Math.floor(input.capacity),
      locationNote: input.locationNote?.trim() || null,
      managementMode: input.managementMode,
      isActive: true,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    state.coops.unshift(coop);
    this.pushHistory(state, {
      entityType: "coop",
      entityId: coop.id,
      coopId: coop.id,
      eventType: "created",
      summary: `${coop.name} (${coop.capacity})`,
    });
    await this.writeState(state);
    return coop;
  }

  async updateCoop(id: EntityId, input: UpdateCoopInput): Promise<Coop> {
    const state = await this.readState();
    const idx = state.coops.findIndex((c) => c.id === id && !c.deletedAt);
    if (idx === -1) {
      throw new RepositoryValidationError("NOT_FOUND");
    }
    const current = state.coops[idx];
    const name = input.name !== undefined ? input.name.trim() : current.name;
    if (!name) {
      throw new RepositoryValidationError("COOP_NAME_REQUIRED");
    }
    const capacity =
      input.capacity !== undefined ? Math.floor(input.capacity) : current.capacity;
    if (!Number.isFinite(capacity) || capacity <= 0) {
      throw new RepositoryValidationError("COOP_CAPACITY_INVALID");
    }
    if (
      state.coops.some(
        (c) =>
          !c.deletedAt && c.id !== id && c.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      throw new RepositoryValidationError("COOP_DUPLICATE_NAME");
    }

    const updated: Coop = {
      ...current,
      name,
      capacity,
      locationNote:
        input.locationNote !== undefined
          ? input.locationNote?.trim() || null
          : current.locationNote,
      managementMode: input.managementMode ?? current.managementMode,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: new Date().toISOString(),
    };
    state.coops[idx] = updated;
    this.pushHistory(state, {
      entityType: "coop",
      entityId: id,
      coopId: id,
      eventType: "updated",
      summary: `${updated.name} (${updated.capacity})`,
    });
    await this.writeState(state);
    return updated;
  }

  async changeCoopMode(id: EntityId, mode: ManagementMode): Promise<Coop> {
    const state = await this.readState();
    const idx = state.coops.findIndex((c) => c.id === id && !c.deletedAt);
    if (idx === -1) {
      throw new RepositoryValidationError("NOT_FOUND");
    }
    const current = state.coops[idx];
    if (current.managementMode === mode) {
      return current;
    }
    const updated: Coop = {
      ...current,
      managementMode: mode,
      updatedAt: new Date().toISOString(),
    };
    state.coops[idx] = updated;
    this.pushHistory(state, {
      entityType: "coop",
      entityId: id,
      coopId: id,
      eventType: "mode_changed",
      summary: `${current.managementMode} → ${mode}`,
    });
    await this.writeState(state);
    return updated;
  }

  async deleteCoop(id: EntityId): Promise<void> {
    const state = await this.readState();
    const idx = state.coops.findIndex((c) => c.id === id && !c.deletedAt);
    if (idx === -1) {
      return;
    }
    const now = new Date().toISOString();
    const coop = state.coops[idx];
    state.coops[idx] = { ...coop, deletedAt: now, updatedAt: now };
    state.groups = state.groups.map((g) =>
      g.coopId === id && !g.deletedAt ? { ...g, deletedAt: now, updatedAt: now } : g
    );
    state.hens = state.hens.map((h) =>
      h.coopId === id && !h.deletedAt ? { ...h, deletedAt: now, updatedAt: now } : h
    );
    this.pushHistory(state, {
      entityType: "coop",
      entityId: id,
      coopId: id,
      eventType: "deleted",
      summary: coop.name,
    });
    await this.writeState(state);
  }

  async listGroups(options: {
    coopId?: EntityId;
    includeDemo: boolean;
  }): Promise<FlockGroup[]> {
    const state = await this.readState();
    const real = state.groups.filter((g) => !g.deletedAt);
    const all = options.includeDemo
      ? [...real, ...createDemoDataset().groups]
      : real;
    return options.coopId ? all.filter((g) => g.coopId === options.coopId) : all;
  }

  async getGroupById(id: EntityId): Promise<FlockGroup | null> {
    if (isDemoId(id)) {
      return createDemoDataset().groups.find((g) => g.id === id) ?? null;
    }
    const state = await this.readState();
    return state.groups.find((g) => g.id === id && !g.deletedAt) ?? null;
  }

  async createGroup(input: CreateGroupInput): Promise<FlockGroup> {
    const name = input.name.trim();
    const breed = (input.breed ?? "").trim();
    if (!name) {
      throw new RepositoryValidationError("GROUP_NAME_REQUIRED");
    }
    if (!Number.isFinite(input.birdCount) || input.birdCount < 0) {
      throw new RepositoryValidationError("GROUP_COUNT_INVALID");
    }

    const state = await this.readState();
    if (
      state.groups.some(
        (g) =>
          !g.deletedAt &&
          g.coopId === input.coopId &&
          g.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      throw new RepositoryValidationError("GROUP_DUPLICATE_NAME");
    }

    const now = new Date().toISOString();
    const group: FlockGroup = {
      id: generateId("group"),
      coopId: input.coopId,
      name,
      breed,
      birdCount: Math.floor(input.birdCount),
      purpose: input.purpose ?? "laying",
      acquiredAt: input.acquiredAt?.trim() || now.slice(0, 10),
      approxAgeMonths: input.approxAgeMonths ?? null,
      hatchDate: input.hatchDate?.trim() || null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.groups.unshift(group);
    this.pushHistory(state, {
      entityType: "group",
      entityId: group.id,
      coopId: group.coopId,
      eventType: "created",
      quantityDelta: group.birdCount,
      summary: `${group.name} (${group.birdCount})`,
    });
    await this.writeState(state);
    return group;
  }

  async updateGroup(id: EntityId, input: UpdateGroupInput): Promise<FlockGroup> {
    const state = await this.readState();
    const idx = state.groups.findIndex((g) => g.id === id && !g.deletedAt);
    if (idx === -1) {
      throw new RepositoryValidationError("NOT_FOUND");
    }
    const current = state.groups[idx];
    const name = input.name !== undefined ? input.name.trim() : current.name;
    const breed = input.breed !== undefined ? input.breed.trim() : current.breed;
    if (!name) {
      throw new RepositoryValidationError("GROUP_NAME_REQUIRED");
    }
    const birdCount =
      input.birdCount !== undefined ? Math.floor(input.birdCount) : current.birdCount;
    if (!Number.isFinite(birdCount) || birdCount < 0) {
      throw new RepositoryValidationError("GROUP_COUNT_INVALID");
    }
    if (
      state.groups.some(
        (g) =>
          !g.deletedAt &&
          g.coopId === current.coopId &&
          g.id !== id &&
          g.name.toLowerCase() === name.toLowerCase()
      )
    ) {
      throw new RepositoryValidationError("GROUP_DUPLICATE_NAME");
    }

    const delta = birdCount - current.birdCount;
    const updated: FlockGroup = {
      ...current,
      name,
      breed,
      birdCount,
      purpose: input.purpose ?? current.purpose,
      acquiredAt: input.acquiredAt?.trim() || current.acquiredAt,
      approxAgeMonths:
        input.approxAgeMonths !== undefined
          ? input.approxAgeMonths
          : current.approxAgeMonths ?? null,
      hatchDate:
        input.hatchDate !== undefined
          ? input.hatchDate?.trim() || null
          : current.hatchDate ?? null,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: new Date().toISOString(),
    };
    state.groups[idx] = updated;
    this.pushHistory(state, {
      entityType: "group",
      entityId: id,
      coopId: current.coopId,
      eventType: delta !== 0 ? "quantity_updated" : "updated",
      quantityDelta: delta !== 0 ? delta : null,
      summary: `${updated.name} (${updated.birdCount})`,
    });
    await this.writeState(state);
    return updated;
  }

  async recordGroupLoss(
    groupId: EntityId,
    count: number,
    reason: LossReason,
    notes?: string
  ): Promise<FlockGroup> {
    const state = await this.readState();
    const idx = state.groups.findIndex((g) => g.id === groupId && !g.deletedAt);
    if (idx === -1) {
      throw new RepositoryValidationError("NOT_FOUND");
    }
    const current = state.groups[idx];
    const lossCount = Math.floor(count);
    if (!Number.isFinite(lossCount) || lossCount <= 0 || lossCount > current.birdCount) {
      throw new RepositoryValidationError("LOSS_COUNT_INVALID");
    }

    const updated: FlockGroup = {
      ...current,
      birdCount: current.birdCount - lossCount,
      updatedAt: new Date().toISOString(),
    };
    state.groups[idx] = updated;
    this.pushHistory(state, {
      entityType: "group",
      entityId: groupId,
      coopId: current.coopId,
      eventType: "loss_recorded",
      quantityDelta: -lossCount,
      reason,
      summary: notes?.trim()
        ? `${current.name}: -${lossCount} (${reason}) — ${notes.trim()}`
        : `${current.name}: -${lossCount} (${reason})`,
    });
    await this.writeState(state);
    return updated;
  }

  async deleteGroup(id: EntityId): Promise<void> {
    const state = await this.readState();
    const idx = state.groups.findIndex((g) => g.id === id && !g.deletedAt);
    if (idx === -1) {
      return;
    }
    const now = new Date().toISOString();
    const group = state.groups[idx];
    state.groups[idx] = { ...group, deletedAt: now, updatedAt: now };
    state.hens = state.hens.map((h) =>
      h.groupId === id && !h.deletedAt ? { ...h, groupId: null, updatedAt: now } : h
    );
    this.pushHistory(state, {
      entityType: "group",
      entityId: id,
      coopId: group.coopId,
      eventType: "deleted",
      summary: group.name,
    });
    await this.writeState(state);
  }

  async listHens(options: {
    coopId?: EntityId;
    groupId?: EntityId;
    includeDemo: boolean;
  }): Promise<Hen[]> {
    const state = await this.readState();
    const real = state.hens.filter((h) => !h.deletedAt);
    const all = options.includeDemo ? [...real, ...createDemoDataset().hens] : real;
    return all.filter((h) => {
      if (options.coopId && h.coopId !== options.coopId) return false;
      if (options.groupId && h.groupId !== options.groupId) return false;
      return true;
    });
  }

  async getHenById(id: EntityId): Promise<Hen | null> {
    if (isDemoId(id)) {
      return createDemoDataset().hens.find((h) => h.id === id) ?? null;
    }
    const state = await this.readState();
    return state.hens.find((h) => h.id === id && !h.deletedAt) ?? null;
  }

  async createHen(input: CreateHenInput): Promise<Hen> {
    const ringCode = input.ringCode.trim();
    const breed = input.breed.trim();
    if (!ringCode) {
      throw new RepositoryValidationError("HEN_RING_REQUIRED");
    }
    if (!breed) {
      throw new RepositoryValidationError("HEN_BREED_REQUIRED");
    }

    const state = await this.readState();
    if (
      state.hens.some(
        (h) => !h.deletedAt && h.ringCode.toLowerCase() === ringCode.toLowerCase()
      )
    ) {
      throw new RepositoryValidationError("HEN_DUPLICATE_RING");
    }

    const now = new Date().toISOString();
    const hen: Hen = {
      id: generateId("hen"),
      coopId: input.coopId,
      groupId: input.groupId ?? null,
      name: input.name?.trim() || null,
      ringCode,
      photoUri: input.photoUri ?? null,
      breed,
      sex: input.sex,
      hatchDate: input.hatchDate?.trim() || null,
      approxAgeMonths: input.approxAgeMonths ?? null,
      acquiredAt: input.acquiredAt?.trim() || now.slice(0, 10),
      status: input.status,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    state.hens.unshift(hen);
    this.pushHistory(state, {
      entityType: "hen",
      entityId: hen.id,
      coopId: hen.coopId,
      eventType: "created",
      summary: hen.name ? `${hen.name} (${hen.ringCode})` : hen.ringCode,
    });
    await this.writeState(state);
    return hen;
  }

  async updateHen(id: EntityId, input: UpdateHenInput): Promise<Hen> {
    const state = await this.readState();
    const idx = state.hens.findIndex((h) => h.id === id && !h.deletedAt);
    if (idx === -1) {
      throw new RepositoryValidationError("NOT_FOUND");
    }
    const current = state.hens[idx];
    const ringCode =
      input.ringCode !== undefined ? input.ringCode.trim() : current.ringCode;
    const breed = input.breed !== undefined ? input.breed.trim() : current.breed;
    if (!ringCode) {
      throw new RepositoryValidationError("HEN_RING_REQUIRED");
    }
    if (!breed) {
      throw new RepositoryValidationError("HEN_BREED_REQUIRED");
    }
    if (
      state.hens.some(
        (h) =>
          !h.deletedAt &&
          h.id !== id &&
          h.ringCode.toLowerCase() === ringCode.toLowerCase()
      )
    ) {
      throw new RepositoryValidationError("HEN_DUPLICATE_RING");
    }

    const statusChanged = input.status !== undefined && input.status !== current.status;
    const updated: Hen = {
      ...current,
      coopId: input.coopId ?? current.coopId,
      groupId: input.groupId !== undefined ? input.groupId : current.groupId,
      name: input.name !== undefined ? input.name?.trim() || null : current.name,
      ringCode,
      photoUri: input.photoUri !== undefined ? input.photoUri : current.photoUri,
      breed,
      sex: input.sex ?? current.sex,
      hatchDate:
        input.hatchDate !== undefined ? input.hatchDate?.trim() || null : current.hatchDate,
      approxAgeMonths:
        input.approxAgeMonths !== undefined
          ? input.approxAgeMonths
          : current.approxAgeMonths,
      acquiredAt:
        input.acquiredAt !== undefined
          ? input.acquiredAt?.trim() || null
          : current.acquiredAt,
      status: input.status ?? current.status,
      notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
      updatedAt: new Date().toISOString(),
    };
    state.hens[idx] = updated;
    this.pushHistory(state, {
      entityType: "hen",
      entityId: id,
      coopId: updated.coopId,
      eventType: statusChanged ? "status_changed" : "updated",
      summary: statusChanged
        ? `${updated.ringCode}: ${current.status} → ${updated.status}`
        : updated.name
          ? `${updated.name} (${updated.ringCode})`
          : updated.ringCode,
    });
    await this.writeState(state);
    return updated;
  }

  async deleteHen(id: EntityId): Promise<void> {
    const state = await this.readState();
    const idx = state.hens.findIndex((h) => h.id === id && !h.deletedAt);
    if (idx === -1) {
      return;
    }
    const now = new Date().toISOString();
    const hen = state.hens[idx];
    state.hens[idx] = { ...hen, deletedAt: now, updatedAt: now };
    this.pushHistory(state, {
      entityType: "hen",
      entityId: id,
      coopId: hen.coopId,
      eventType: "deleted",
      summary: hen.name ? `${hen.name} (${hen.ringCode})` : hen.ringCode,
    });
    await this.writeState(state);
  }

  async listHistory(options: {
    entityType?: FlockHistoryEntityType;
    entityId?: EntityId;
    coopId?: EntityId;
  }): Promise<FlockHistoryEntry[]> {
    const state = await this.readState();
    return state.history.filter((h) => {
      if (options.entityType && h.entityType !== options.entityType) return false;
      if (options.entityId && h.entityId !== options.entityId) return false;
      if (options.coopId && h.coopId !== options.coopId) return false;
      return true;
    });
  }
}

export const flockRepository: FlockRepository = createRuntimeBackendProxy<FlockRepository>(
  () => new KeyValueFlockRepository(),
  () => new SqliteFlockRepository()
);
