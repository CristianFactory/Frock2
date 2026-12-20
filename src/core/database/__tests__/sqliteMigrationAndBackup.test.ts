import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { Directory } from "@capacitor/filesystem";
import { DatabaseSync } from "node:sqlite";
import { RewardedAdService } from "../../ads/rewardedAdService";
import {
  SqliteBackupAdapter,
  validateBackupPayload,
} from "../../backup/backupService";
import { CollectionRepository } from "../../collection/collectionRepository";
import { CreditsRepository } from "../../credits/creditsRepository";
import {
  clearResolvedPhotoCacheForTests,
  resolvePhotoDisplaySrc,
  type PhotoFilesystemLike,
  type PhotoRuntimeDeps,
} from "../../platform/photoStorage";
import type { DatabaseDriver, SqlBindValue, SqlRunResult } from "../driver";
import { SqliteEconomyRepository } from "../economyRepository";
import { SqliteEggRepository } from "../eggRepository";
import { SqliteFeedRepository } from "../feedRepository";
import { SqliteFlockRepository, type KeyValueStore } from "../flockRepository";
import { SqliteFlockStorage } from "../flockStorage";
import { SqliteHealthRepository } from "../healthRepository";
import { LATEST_SCHEMA_VERSION, runMigrations } from "../migrations";
import { SqliteReminderRepository } from "../reminderRepository";
import {
  getMigrationState,
  LEGACY_DOMAIN_KEYS,
  runPreferencesToSqliteMigration,
  SQLITE_PRE_MIGRATION_SAFETY_KEY,
} from "../sqliteMigration";

class NodeSqliteTestDriver implements DatabaseDriver {
  private db: DatabaseSync;
  private txDepth = 0;

  constructor(dbPath = ":memory:") {
    this.db = new DatabaseSync(dbPath);
    this.db.exec("PRAGMA foreign_keys = ON;");
  }

  async execAsync(sql: string): Promise<void> {
    this.db.exec(sql);
  }

  async runAsync(sql: string, params: SqlBindValue[] = []): Promise<SqlRunResult> {
    const stmt = this.db.prepare(sql);
    const res = stmt.run(...params);
    return {
      changes: Number(res.changes ?? 0),
      lastInsertRowId: Number(res.lastInsertRowid ?? 0),
    };
  }

  async getAllAsync<T>(sql: string, params: SqlBindValue[] = []): Promise<T[]> {
    const stmt = this.db.prepare(sql);
    return stmt.all(...params) as T[];
  }

  async getFirstAsync<T>(sql: string, params: SqlBindValue[] = []): Promise<T | null> {
    const stmt = this.db.prepare(sql);
    const row = stmt.get(...params) as T | undefined;
    return row ?? null;
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    if (this.txDepth === 0) {
      this.txDepth = 1;
      this.db.exec("BEGIN IMMEDIATE;");
      try {
        await task();
        this.db.exec("COMMIT;");
      } catch (err) {
        try {
          this.db.exec("ROLLBACK;");
        } catch {
          // ignore
        }
        throw err;
      } finally {
        this.txDepth = 0;
      }
      return;
    }

    const sp = `test_sp_${this.txDepth++}`;
    this.db.exec(`SAVEPOINT ${sp};`);
    try {
      await task();
      this.db.exec(`RELEASE SAVEPOINT ${sp};`);
    } catch (err) {
      try {
        this.db.exec(`ROLLBACK TO SAVEPOINT ${sp};`);
        this.db.exec(`RELEASE SAVEPOINT ${sp};`);
      } catch {
        // ignore
      }
      throw err;
    } finally {
      this.txDepth--;
    }
  }

  close(): void {
    this.db.close();
  }
}

function createMemoryStore(initial: Record<string, string> = {}): KeyValueStore & {
  dump: () => Record<string, string>;
} {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    async getItem(key: string): Promise<string | null> {
      return map.has(key) ? map.get(key)! : null;
    },
    async setItem(key: string, value: string): Promise<void> {
      map.set(key, value);
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

function createMemoryPhotoDeps(): {
  deps: PhotoRuntimeDeps;
  files: Map<string, string>;
  compressCalls: number[];
} {
  const files = new Map<string, string>();
  const compressCalls: number[] = [];

  const filesystem: PhotoFilesystemLike = {
    async writeFile({ path: filePath, data, directory }) {
      const key = `${directory}:${filePath}`;
      files.set(key, data);
      return { uri: `file:///data/user/0/app.oiloak.android/files/${filePath}` };
    },
    async readFile({ path: filePath, directory }) {
      const key = `${directory}:${filePath}`;
      const found = files.get(key);
      if (!found) {
        throw new Error(`FILE_NOT_FOUND:${key}`);
      }
      return { data: found };
    },
    async getUri({ path: filePath, directory }) {
      const key = `${directory}:${filePath}`;
      if (!files.has(key)) {
        throw new Error(`FILE_NOT_FOUND:${key}`);
      }
      return { uri: `file:///data/user/0/app.oiloak.android/files/${filePath}` };
    },
    async deleteFile({ path: filePath, directory }) {
      files.delete(`${directory}:${filePath}`);
    },
  };

  const deps: PhotoRuntimeDeps = {
    isNative: () => true,
    filesystem,
    convertFileSrc: (uri) => uri.replace("file://", "http://localhost/_capacitor_file_"),
    compressDataUrl: async (dataUrl) => {
      compressCalls.push(dataUrl.length);
      return dataUrl;
    },
  };

  return { deps, files, compressCalls };
}

function seedLegacyPreferencesStore() {
  const now = "2026-03-10T09:00:00.000Z";
  const fakeJpegDataUrl = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2w==";

  return createMemoryStore({
    "flock:app_settings:v1": JSON.stringify({
      locale: "es",
      theme: "light",
      demoDataEnabled: false,
      onboardingCompleted: true,
      eggPricing: { packSize: 12, packPriceCents: 360, currency: "EUR" },
    }),
    "flock:credits:v1": JSON.stringify({
      balance: 14,
      lifetimeEarned: 24,
      lifetimeSpent: 10,
      transactions: [],
      claimedExternalIds: [],
    }),
    "flock:chicken_collection:v1": JSON.stringify({
      unlocked: {
        chicken_001: { breedId: "chicken_001", unlockedAt: "2026-03-08T10:00:00.000Z" },
      },
      weeklyRewardedWeeks: [],
    }),
    [LEGACY_DOMAIN_KEYS.entities]: JSON.stringify({
      coops: [
        {
          id: "coop_1",
          name: "Gallinero Norte",
          capacity: 25,
          locationNote: "Huerta",
          managementMode: "hybrid",
          isActive: true,
          notes: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
      ],
      groups: [
        {
          id: "grp_1",
          coopId: "coop_1",
          name: "Ponedoras Rojas",
          breed: "Isa Brown",
          birdCount: 10,
          purpose: "laying",
          acquiredAt: "2026-01-10",
          approxAgeMonths: 8,
          hatchDate: null,
          notes: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
      ],
      hens: [
        {
          id: "hen_1",
          coopId: "coop_1",
          groupId: "grp_1",
          name: "Clarita",
          ringCode: "A-01",
          photoUri: fakeJpegDataUrl,
          breed: "Sussex",
          sex: "female",
          hatchDate: null,
          approxAgeMonths: 11,
          acquiredAt: "2026-01-12",
          status: "active",
          notes: "Muy tranquila",
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
      ],
      history: [
        {
          id: "fhist_1",
          entityType: "coop",
          entityId: "coop_1",
          coopId: "coop_1",
          eventType: "created",
          quantityDelta: 10,
          reason: null,
          summary: "Alta inicial",
          createdAt: now,
        },
      ],
    }),
    [LEGACY_DOMAIN_KEYS.eggs]: JSON.stringify({
      collections: [
        {
          id: "egg_1",
          coopId: "coop_1",
          groupId: "grp_1",
          henId: null,
          collectedAt: "2026-03-10",
          collectedTime: "08:30",
          quantity: 18,
          brokenCount: 1,
          dirtyCount: 0,
          entryKind: "collection",
          notes: "Buena puesta",
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
      ],
      movements: [
        {
          id: "emov_1",
          movementType: "consumption",
          quantity: 2,
          occurredAt: "2026-03-10",
          referenceType: "manual",
          referenceId: null,
          coopId: "coop_1",
          groupId: "grp_1",
          notes: "Casa",
          createdAt: now,
          updatedAt: now,
        },
      ],
    }),
    [LEGACY_DOMAIN_KEYS.health]: JSON.stringify({
      records: [
        {
          id: "hrec_1",
          targetType: "hen",
          targetId: "hen_1",
          type: "checkup",
          title: "Revisión trimestral",
          symptoms: null,
          severity: "low",
          medication: null,
          dosage: null,
          withdrawalDays: null,
          status: "resolved",
          recordedAt: "2026-03-05",
          startDate: null,
          endDate: null,
          nextDueAt: null,
          notes: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
      ],
      kitItems: [
        {
          id: "kit_1",
          name: "Antiséptico aviar",
          quantity: 2,
          unit: "unit",
          lowStockThreshold: 1,
          expiresAt: "2027-01-01",
          notes: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
      ],
      usageLogs: [
        {
          id: "kuse_1",
          itemId: "kit_1",
          quantityUsed: 1,
          usedAt: "2026-03-05",
          healthRecordId: "hrec_1",
          notes: null,
          createdAt: now,
        },
      ],
      reminders: [
        {
          id: "rem_h1",
          title: "Desparasitar gallinero",
          category: "health",
          dueAt: "2026-03-20",
          dueTime: "09:30",
          frequency: "monthly",
          customIntervalDays: null,
          targetType: "coop",
          targetId: "coop_1",
          notificationId: null,
          isCompleted: false,
          isCancelled: false,
          completedAt: null,
          notes: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
      ],
    }),
    [LEGACY_DOMAIN_KEYS.feed]: JSON.stringify({
      supplies: [
        {
          id: "feed_1",
          name: "Pienso ponedoras",
          category: "layer_feed",
          quantity: 40,
          unit: "kg",
          lowStockThreshold: 10,
          costPerUnitCents: 80,
          lastRestockedAt: "2026-03-01",
          notes: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
      ],
      consumptionLogs: [
        {
          id: "fcon_1",
          supplyId: "feed_1",
          coopId: "coop_1",
          groupId: "grp_1",
          henId: null,
          quantityUsed: 3,
          estimatedCostCents: 240,
          loggedAt: "2026-03-10",
          notes: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
      ],
      movements: [
        {
          id: "fmov_1",
          supplyId: "feed_1",
          movementType: "purchase",
          quantityDelta: 50,
          totalCostCents: 4000,
          supplier: "Cooperativa",
          occurredAt: "2026-03-01",
          notes: null,
          createdAt: now,
        },
      ],
      expenses: [
        {
          id: "exp_feed_1",
          category: "feed",
          customCategory: null,
          coopId: "coop_1",
          title: "Saco 50kg",
          amountCents: 4000,
          incurredAt: "2026-03-01",
          supplier: "Cooperativa",
          sourceMovementId: "fmov_1",
          notes: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
      ],
      waterCareLogs: [
        {
          id: "wcare_1",
          coopId: "coop_1",
          careType: "water_check",
          loggedAt: "2026-03-10",
          loggedTime: "08:45",
          notes: null,
          createdAt: now,
        },
      ],
      reminders: [
        {
          id: "rem_f1",
          title: "Limpiar bebederos",
          category: "cleaning",
          dueAt: "2026-03-12",
          dueTime: "10:00",
          frequency: "weekly",
          customIntervalDays: null,
          targetType: "coop",
          targetId: "coop_1",
          notificationId: null,
          isCompleted: false,
          isCancelled: false,
          completedAt: null,
          notes: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
      ],
    }),
    [LEGACY_DOMAIN_KEYS.economy]: JSON.stringify({
      buyers: [
        {
          id: "buyer_1",
          name: "Lucía Panadería",
          phone: "600123456",
          email: null,
          addressNote: "Calle Mayor",
          preferredPackSize: 12,
          notes: null,
          isRegular: true,
          customerStatus: "active",
          needState: "needs",
          usualQuantity: 2,
          quantityUnit: "dozen",
          customUnitSize: null,
          usualEggCount: 24,
          recurrenceFrequency: "weekly",
          customIntervalDays: null,
          preferredDayOfWeek: 5,
          agreedPackSize: 12,
          agreedPackPriceCents: 350,
          nextDeliveryDate: "2026-03-14",
          lastPurchaseAt: "2026-03-07",
          registeredAt: "2026-01-15",
          defaultPaymentMethod: "cash",
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
      ],
      orders: [
        {
          id: "ord_occasional",
          buyerId: "occasional",
          buyerNameNote: "Cliente mercadillo",
          orderDate: "2026-03-10",
          dueDate: "2026-03-11",
          dueTime: "11:00",
          eggQuantity: 6,
          agreedTotalCents: 200,
          deliveredEggQuantity: null,
          deliveredAt: null,
          saleId: null,
          status: "pending",
          notes: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
      ],
      sales: [
        {
          id: "sale_1",
          buyerId: "buyer_1",
          orderId: null,
          deliveryPlanId: null,
          isRecurringDelivery: false,
          soldAt: "2026-03-07",
          eggQuantity: 12,
          unitPackSize: 12,
          unitPackPriceCents: 350,
          totalCents: 350,
          paidCents: 350,
          paymentStatus: "paid",
          isCancelled: false,
          notes: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
      ],
      payments: [
        {
          id: "pay_1",
          buyerId: "buyer_1",
          saleId: "sale_1",
          orderId: null,
          amountCents: 350,
          paidAt: "2026-03-07",
          method: "cash",
          notes: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
      ],
      expenses: [],
      deliveryPlans: [
        {
          id: "plan_1",
          buyerId: "buyer_1",
          scheduledDate: "2026-03-14",
          plannedEggs: 24,
          prepStatus: "pending",
          saleId: null,
          notes: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
      ],
      buyerHistoryEvents: [
        {
          id: "bhist_1",
          buyerId: "buyer_1",
          eventType: "registered",
          previousValue: null,
          newValue: "active",
          eggQuantity: 24,
          amountCents: null,
          saleId: null,
          paymentId: null,
          notes: null,
          occurredAt: "2026-01-15",
          createdAt: now,
        },
      ],
    }),
  });
}

describe("Native SQLite migration, Filesystem photos, backups, and AdMob", () => {
  it("runs schema v11 migrations, executes idempotent Preferences->SQLite migration, offloads Base64 photos, and preserves Preferences", async () => {
    clearResolvedPhotoCacheForTests();
    const driver = new NodeSqliteTestDriver();
    const store = seedLegacyPreferencesStore();
    const { deps: photoDeps, files, compressCalls } = createMemoryPhotoDeps();
    const originalEntitiesRaw = await store.getItem(LEGACY_DOMAIN_KEYS.entities);

    const schemaVersion = await runMigrations(driver);
    assert.equal(schemaVersion, LATEST_SCHEMA_VERSION);

    const result = await runPreferencesToSqliteMigration({
      driver,
      store,
      photoDeps,
    });
    assert.equal(result.status, "completed");
    assert.equal(result.counts.coops, 1);
    assert.equal(result.counts.hens, 1);
    assert.equal(result.counts.orders, 1);
    assert.equal(result.counts.expenses, 1);
    assert.equal(result.counts.reminders, 2);

    // Base64 photo was compressed & written to Filesystem and SQLite holds ONLY relative path
    assert.equal(compressCalls.length, 1);
    assert.equal(files.size, 1);
    const henRow = await driver.getFirstAsync<{ photo_uri: string }>(
      "SELECT photo_uri FROM hens WHERE id = 'hen_1'"
    );
    assert.ok(henRow?.photo_uri?.startsWith("flock-photos/"));
    assert.ok(!henRow!.photo_uri.startsWith("data:image/"));

    const resolvedSrc = await resolvePhotoDisplaySrc(henRow!.photo_uri, photoDeps);
    assert.ok(resolvedSrc?.includes("flock-photos/"));

    // Safety snapshot created AND original Preferences data untouched
    const safetyCopy = await store.getItem(SQLITE_PRE_MIGRATION_SAFETY_KEY);
    assert.ok(safetyCopy);
    assert.equal(await store.getItem(LEGACY_DOMAIN_KEYS.entities), originalEntitiesRaw);

    // Credits and collection remain intact in Preferences
    const creditsRepo = new CreditsRepository(store);
    const collectionRepo = new CollectionRepository(store, creditsRepo);
    assert.equal(await creditsRepo.getBalance(), 14);
    assert.ok((await collectionRepo.getState()).unlocked.chicken_001);

    // Second run is a safe no-op without duplicates
    const secondRun = await runPreferencesToSqliteMigration({
      driver,
      store,
      photoDeps,
    });
    assert.equal(secondRun.status, "skipped_already_completed");
    const coopCount = await driver.getFirstAsync<{ cnt: number }>(
      "SELECT COUNT(*) AS cnt FROM coops"
    );
    assert.equal(coopCount?.cnt, 1);

    driver.close();
  });

  it("recovers safely from interrupted migration and refuses completion when post-write verification fails", async () => {
    const driver = new NodeSqliteTestDriver();
    const store = seedLegacyPreferencesStore();
    const { deps: photoDeps } = createMemoryPhotoDeps();
    await runMigrations(driver);

    // 1. Simulate interruption before transaction commit
    await assert.rejects(
      runPreferencesToSqliteMigration({
        driver,
        store,
        photoDeps,
        onBeforeCommitForTests: async () => {
          throw new Error("SIMULATED_APP_KILLED");
        },
      }),
      /SIMULATED_APP_KILLED/
    );
    const failedState = await getMigrationState(store);
    assert.equal(failedState?.status, "failed");

    // 2. Simulate missing verification record
    await assert.rejects(
      runPreferencesToSqliteMigration({
        driver,
        store,
        photoDeps,
        onBeforeVerifyForTests: async () => {
          await driver.runAsync("DELETE FROM reminders WHERE id = 'rem_f1'");
        },
      }),
      /Migration verification failed/
    );
    assert.equal((await getMigrationState(store))?.status, "failed");

    // 3. Recovery attempt succeeds cleanly without duplicates
    const recovered = await runPreferencesToSqliteMigration({
      driver,
      store,
      photoDeps,
    });
    assert.equal(recovered.status, "completed");
    assert.equal(recovered.resumedFromInterruption, true);
    assert.equal((await getMigrationState(store))?.status, "completed");

    const remCount = await driver.getFirstAsync<{ cnt: number }>(
      "SELECT COUNT(*) AS cnt FROM reminders"
    );
    assert.equal(remCount?.cnt, 2);

    driver.close();
  });

  it("persists SQLite data, Preferences settings, and Filesystem photos across closing and reopening the database", async () => {
    clearResolvedPhotoCacheForTests();
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "flock-sqlite-reopen-"));
    const dbPath = path.join(tempDir, "flock.db");
    const store = createMemoryStore();
    const { deps: photoDeps } = createMemoryPhotoDeps();

    // Launch #1: init, migrate, create records via SQLite repos
    const driver1 = new NodeSqliteTestDriver(dbPath);
    const storage1 = new SqliteFlockStorage({
      driver: driver1,
      settingsStore: store,
      photoDeps,
    });
    const init1 = await storage1.init();
    assert.equal(init1.schemaVersion, LATEST_SCHEMA_VERSION);

    const flock1 = new SqliteFlockRepository(driver1, photoDeps);
    const egg1 = new SqliteEggRepository(driver1);
    const health1 = new SqliteHealthRepository(driver1);
    const feed1 = new SqliteFeedRepository(driver1);
    const econ1 = new SqliteEconomyRepository(driver1);
    const rem1 = new SqliteReminderRepository(driver1);

    const coop = await flock1.createCoop({
      name: "Gallinero Sur",
      capacity: 15,
      managementMode: "hybrid",
    });
    const hen = await flock1.createHen({
      coopId: coop.id,
      name: "Pinta",
      ringCode: "B-02",
      breed: "Marans",
      sex: "female",
      status: "active",
      photoUri: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==",
    });
    assert.ok(hen.photoUri?.startsWith("flock-photos/"));

    const today = new Date().toISOString().slice(0, 10);
    await egg1.createCollection({ coopId: coop.id, collectedAt: today, quantity: 10 });
    await health1.createRecord({
      targetType: "hen",
      targetId: hen.id,
      type: "vaccination",
      title: "Vacuna",
      severity: "low",
      status: "active",
      recordedAt: today,
    });
    await feed1.createSupply({ name: "Trigo", category: "scratch", quantity: 25, unit: "kg" });
    await econ1.createOrder(
      {
        buyerId: null,
        buyerNameNote: "Vecino",
        orderDate: today,
        eggQuantity: 6,
        agreedTotalCents: 180,
      },
      egg1
    );
    await rem1.createReminder({
      title: "Revisar ponederos",
      category: "general",
      dueAt: today,
      frequency: "daily",
    });

    const settings = await storage1.getSettings();
    await storage1.saveSettings({ ...settings, locale: "fr", demoDataEnabled: false });
    driver1.close();

    // Launch #2: reopen fresh driver + repositories + photo resolver cache cleared
    clearResolvedPhotoCacheForTests();
    const driver2 = new NodeSqliteTestDriver(dbPath);
    const storage2 = new SqliteFlockStorage({
      driver: driver2,
      settingsStore: store,
      photoDeps,
    });
    await storage2.init();

    const reopenedSettings = await storage2.getSettings();
    assert.equal(reopenedSettings.locale, "fr");

    const summary = await storage2.getDashboardSummary(reopenedSettings);
    assert.equal(summary.activeCoopsCount, 1);
    assert.equal(summary.totalBirdsCount, 1);
    assert.equal(summary.eggsToday, 10);
    assert.equal(summary.pendingOrdersCount, 1);

    const flock2 = new SqliteFlockRepository(driver2, photoDeps);
    const reopenedHens = await flock2.listHens({ includeDemo: false });
    assert.equal(reopenedHens.length, 1);
    assert.equal(reopenedHens[0].photoUri, hen.photoUri);
    const photoSrcAfterRestart = await resolvePhotoDisplaySrc(
      reopenedHens[0].photoUri,
      photoDeps
    );
    assert.ok(photoSrcAfterRestart?.includes("flock-photos/"));

    driver2.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("exports camelCase JSON with inlined photos, restores full backup cleanly, and merges non-duplicate data in SQLite", async () => {
    const driverA = new NodeSqliteTestDriver();
    const storeA = seedLegacyPreferencesStore();
    const { deps: photoDepsA } = createMemoryPhotoDeps();
    await runMigrations(driverA);
    await runPreferencesToSqliteMigration({
      driver: driverA,
      store: storeA,
      photoDeps: photoDepsA,
    });

    const backupA = new SqliteBackupAdapter(driverA, storeA, photoDepsA);
    const exported = await backupA.createFullBackup();
    const validated = validateBackupPayload(JSON.stringify(exported));

    assert.equal(validated.data.settings.locale, "es");
    assert.equal(validated.data.coops[0].locationNote, "Huerta");
    assert.equal(validated.data.hens[0].ringCode, "A-01");
    assert.ok(validated.data.hens[0].photoUri?.startsWith("data:image/jpeg;base64,"));
    assert.equal(validated.data.orders[0].buyerId, "occasional");
    assert.equal(validated.data.creditsState?.balance, 14);
    assert.ok(validated.data.chickenCollection?.unlocked.chicken_001);

    // Restore full backup into clean SQLite + clean Preferences + Filesystem B
    const driverB = new NodeSqliteTestDriver();
    const storeB = createMemoryStore();
    const { deps: photoDepsB, files: filesB } = createMemoryPhotoDeps();
    await runMigrations(driverB);

    const backupB = new SqliteBackupAdapter(driverB, storeB, photoDepsB);
    await backupB.restoreFullBackup(validated);

    // Hen photo in SQLite B must be relative path (no Base64 in SQLite)
    const henRowB = await driverB.getFirstAsync<{ photo_uri: string }>(
      "SELECT photo_uri FROM hens WHERE id = 'hen_1'"
    );
    assert.ok(henRowB?.photo_uri?.startsWith("flock-photos/"));
    assert.equal(filesB.size, 1);
    assert.equal(
      JSON.parse((await storeB.getItem("flock:app_settings:v1"))!).eggPricing.packPriceCents,
      360
    );

    // Add a new coop + new breed unlock in B, then merge non-duplicate into A
    const flockB = new SqliteFlockRepository(driverB, photoDepsB);
    await flockB.createCoop({
      name: "Gallinero Extra",
      capacity: 12,
      managementMode: "group",
    });
    const creditsB = new CreditsRepository(storeB);
    const colB = new CollectionRepository(storeB, creditsB);
    await colB.unlockBreedWithCredits("chicken_002");

    const mergeResult = await backupA.importNonDuplicateData(
      await backupB.createFullBackup()
    );
    assert.equal(mergeResult.addedRecords, 3); // 1 new coop + 1 flock_history entry + 1 new collection breed

    const coopsInA = await new SqliteFlockRepository(driverA, photoDepsA).listCoops(false);
    assert.equal(coopsInA.length, 2);

    const fkCheckA = await driverA.getAllAsync<Record<string, unknown>>(
      "PRAGMA foreign_key_check;"
    );
    assert.equal(fkCheckA.length, 0);

    driverA.close();
    driverB.close();
  });

  it("handles AdMob UMP consent without blocking and grants +1 credit only on confirmed reward", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(2);
    const adService = new RewardedAdService(credits);

    let consentRequested = 0;
    let consentFormShown = 0;
    let initCalled = 0;
    let rewardedListener: ((info: Record<string, unknown>) => void) | null = null;
    let dismissedListener: ((info: Record<string, unknown>) => void) | null = null;

    const globalAny = globalThis as unknown as { window?: unknown };
    const prevWindow = globalAny.window;
    globalAny.window = {
      Capacitor: {
        Plugins: {
          AdMob: {
            async requestConsentInfo() {
              consentRequested += 1;
              return {
                status: "REQUIRED",
                isConsentFormAvailable: true,
                canRequestAds: false,
              };
            },
            async showConsentForm() {
              consentFormShown += 1;
              return {
                status: "OBTAINED",
                isConsentFormAvailable: true,
                canRequestAds: true,
              };
            },
            async initialize() {
              initCalled += 1;
            },
            async prepareRewardVideoAd() {
              return {};
            },
            async addListener(
              eventName: string,
              cb: (info: Record<string, unknown>) => void
            ) {
              if (eventName === "onRewardedVideoAdReward") {
                rewardedListener = cb;
              }
              if (eventName === "onRewardedVideoAdDismissed") {
                dismissedListener = cb;
              }
              return { remove() {} };
            },
            async showRewardVideoAd() {
              rewardedListener?.({ type: "credit", amount: 1 });
              dismissedListener?.({});
              return { type: "credit", amount: 1 };
            },
          },
        },
      },
    };

    try {
      const begin = adService.beginSession();
      assert.equal(begin.ok, true);
      if (begin.ok) {
        const res = await adService.executeNativeSession(begin.session);
        assert.equal(res.outcome, "earned_reward");
        assert.equal(res.creditsGranted, 1);
        assert.equal(res.newBalance, 3);
      }
      assert.equal(consentRequested, 1);
      assert.equal(consentFormShown, 1);
      assert.equal(initCalled, 1);
      assert.equal(adService.getConsentSummary()?.status, "OBTAINED");

      // Early dismiss grants 0 credits
      const earlySession = adService.beginSession();
      assert.equal(earlySession.ok, true);
      if (earlySession.ok) {
        const dismissed = await adService.completeSession(
          earlySession.session.sessionId,
          "dismissed_early"
        );
        assert.equal(dismissed.creditsGranted, 0);
        assert.equal(dismissed.newBalance, 3);
      }
    } finally {
      globalAny.window = prevWindow;
    }
  });
});
