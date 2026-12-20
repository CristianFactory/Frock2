import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeFlockStats } from "../../analytics/statsEngine";
import { KeyValueBackupAdapter, validateBackupPayload } from "../../backup/backupService";
import { FLOCK_UI_COPY } from "../../../i18n/uiCopy";
import { KeyValueEconomyRepository } from "../economyRepository";
import {
  computeEggDestinationSummary,
  computeProductionMetrics,
  EggValidationError,
  KeyValueEggRepository,
  localIsoDateOffset,
} from "../eggRepository";
import { KeyValueFlockRepository, type KeyValueStore } from "../flockRepository";
import { computeTotalBirdsCount } from "../flockStorage";
import { LATEST_SCHEMA_VERSION, MIGRATIONS } from "../migrations";

function createMemoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    async getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    async setItem(key: string, value: string) {
      data.set(key, value);
    },
  };
}

function createHarness() {
  const store = createMemoryStore();
  const flock = new KeyValueFlockRepository(store);
  const eggs = new KeyValueEggRepository(store);
  const econ = new KeyValueEconomyRepository(store);
  const backup = new KeyValueBackupAdapter(store);
  return { store, flock, eggs, econ, backup };
}

describe("OILOAK Usability Improvements: Production, Groups-First Hens, and Autoconsumo", () => {
  it("1. Production reminders: tracks unlogged today/yesterday, clears after entry, keeps real retroactive dates, and handles 0 eggs cleanly", async () => {
    const { eggs } = createHarness();
    const refDate = new Date(2026, 11, 13, 10, 0); // 2026-12-13 local
    const todayIso = localIsoDateOffset(0, refDate);
    const yesterdayIso = localIsoDateOffset(-1, refDate);
    const twoDaysAgoIso = localIsoDateOffset(-2, refDate);

    // Initially both today and yesterday are unlogged
    let metrics = computeProductionMetrics([], [], [], refDate);
    assert.equal(metrics.todayStatus, "unlogged");
    assert.equal(metrics.yesterdayStatus, "unlogged");

    // Register today (24 eggs)
    await eggs.createCollection({ collectedAt: todayIso, quantity: 24 });
    let all = await eggs.listCollections({ includeDemo: false });
    metrics = computeProductionMetrics(all, [], [], refDate);
    assert.equal(metrics.todayStatus, "recorded");
    assert.equal(metrics.yesterdayStatus, "unlogged");
    assert.equal(metrics.today, 24);
    assert.equal((await eggs.getStockSummary(false)).available, 24);

    // Register yesterday retroactively (18 eggs) -> preserves real date and clears yesterday prompt
    const yCol = await eggs.createCollection({ collectedAt: yesterdayIso, quantity: 18 });
    assert.equal(yCol.collectedAt, yesterdayIso);
    all = await eggs.listCollections({ includeDemo: false });
    metrics = computeProductionMetrics(all, [], [], refDate);
    assert.equal(metrics.todayStatus, "recorded");
    assert.equal(metrics.yesterdayStatus, "recorded");
    assert.equal((await eggs.getStockSummary(false)).available, 42);

    // Multiple entries same day accumulate instead of overwriting
    await eggs.createCollection({ collectedAt: todayIso, quantity: 6 });
    all = await eggs.listCollections({ includeDemo: false });
    metrics = computeProductionMetrics(all, [], [], refDate);
    assert.equal(metrics.today, 30);
    assert.equal((await eggs.getStockSummary(false)).available, 48);

    // Explicit 0 marks day as registered (zero_confirmed), while earlier unlogged days stay unlogged
    await eggs.confirmZeroDay({ collectedAt: twoDaysAgoIso });
    all = await eggs.listCollections({ includeDemo: false });
    metrics = computeProductionMetrics(all, [], [], refDate);
    assert.equal(metrics.loggedDays7d, 3); // today, yesterday, twoDaysAgo (NOT 7 days!)
    assert.equal(metrics.dailyAverage7d, 16); // (30 + 18 + 0) / 3 confirmed days
  });

  it("2. Simplified hen groups: name + count only (no mandatory breed/individual cards), exact edits 16->18, and zero double counting", async () => {
    const { flock } = createHarness();
    const coop = await flock.createCoop({
      name: "Gallinero Norte",
      capacity: 60,
      managementMode: "hybrid",
    });

    // Create group with only name and birdCount (no breed, no individual Hen cards created)
    const g1 = await flock.createGroup({
      coopId: coop.id,
      name: "Lote Principal",
      birdCount: 16,
      approxAgeMonths: 8,
      hatchDate: "2026-04-01",
    });
    assert.equal(g1.breed, "");
    assert.equal(g1.birdCount, 16);
    assert.equal(g1.approxAgeMonths, 8);
    assert.equal(g1.hatchDate, "2026-04-01");
    assert.equal((await flock.listHens({ includeDemo: false })).length, 0);

    let statsList = await flock.listCoopStats(false);
    assert.equal(statsList[0].effectiveBirdCount, 16);

    // Editing birdCount 16 -> 18 replaces count cleanly (never 16 + 18 = 34)
    await flock.updateGroup(g1.id, { birdCount: 18 });
    statsList = await flock.listCoopStats(false);
    assert.equal(statsList[0].effectiveBirdCount, 18);

    // Adding a second group sums accurately (18 + 8 = 26)
    await flock.createGroup({
      coopId: coop.id,
      name: "Pollitas Blancas",
      birdCount: 8,
    });
    let totalBirds = computeTotalBirdsCount(
      await flock.listGroups({ includeDemo: false }),
      await flock.listHens({ includeDemo: false })
    );
    assert.equal(totalBirds, 26);

    // Individual mode (advanced): adding an ungrouped hen adds +1 (= 27)
    await flock.createHen({
      coopId: coop.id,
      ringCode: "H-101",
      breed: "Sussex",
      name: "Pinta",
      sex: "female",
      status: "active",
    });
    // Adding an individual hen linked to g1 MUST NOT double-count (stays 27)
    await flock.createHen({
      coopId: coop.id,
      groupId: g1.id,
      ringCode: "H-102",
      breed: "Isa Brown",
      name: "Roja",
      sex: "female",
      status: "active",
    });

    const groupsAfter = await flock.listGroups({ includeDemo: false });
    const hensAfter = await flock.listHens({ includeDemo: false });
    statsList = await flock.listCoopStats(false);
    totalBirds = computeTotalBirdsCount(groupsAfter, hensAfter);

    assert.equal(statsList[0].effectiveBirdCount, 27);
    assert.equal(totalBirds, 27);
  });

  it("3. Autoconsumo: deducts stock accurately, enforces stock bounds, isolates from sales/breakage, and supports edit & annul", async () => {
    const { flock, eggs } = createHarness();
    const refDate = new Date(2026, 11, 13, 14, 0);
    const todayIso = localIsoDateOffset(0, refDate);
    const yesterdayIso = localIsoDateOffset(-1, refDate);

    const coop = await flock.createCoop({ name: "Corral", capacity: 30, managementMode: "group" });
    const grp = await flock.createGroup({ coopId: coop.id, name: "Rojas", birdCount: 15 });

    await eggs.createCollection({
      collectedAt: todayIso,
      quantity: 24,
      coopId: coop.id,
      groupId: grp.id,
    });
    await eggs.createCollection({
      collectedAt: yesterdayIso,
      quantity: 18,
      coopId: coop.id,
      groupId: grp.id,
    });
    assert.equal((await eggs.getStockSummary(false)).available, 42);

    // Consume 6 eggs at home
    const c1 = await eggs.recordMovement({
      movementType: "consumption",
      quantity: 6,
      occurredAt: todayIso,
      coopId: coop.id,
      groupId: grp.id,
      notes: "Tortilla familiar",
    });
    assert.equal(c1.coopId, coop.id);
    assert.equal(c1.groupId, grp.id);

    let stock = await eggs.getStockSummary(false);
    assert.equal(stock.available, 36);
    assert.equal(stock.consumed, 6);
    assert.equal(stock.sold, 0);
    assert.equal(stock.broken, 0);

    // Cannot consume more than available (40 > 36)
    await assert.rejects(
      () =>
        eggs.recordMovement({
          movementType: "consumption",
          quantity: 40,
          occurredAt: todayIso,
        }),
      (err: unknown) => err instanceof EggValidationError && err.code === "EGG_INSUFFICIENT_STOCK"
    );

    // Edit autoconsumo 6 -> 12
    const updated = await eggs.updateMovement(c1.id, { quantity: 12, notes: "Semana en casa" });
    assert.equal(updated.quantity, 12);
    assert.equal(updated.notes, "Semana en casa");

    stock = await eggs.getStockSummary(false);
    assert.equal(stock.available, 30);
    assert.equal(stock.consumed, 12);

    // Check statsEngine & computeEggDestinationSummary separation
    const collections = await eggs.listCollections({ includeDemo: false });
    const movements = await eggs.listMovements(false);

    const dayDest = computeEggDestinationSummary(collections, movements, [], "day", refDate);
    assert.equal(dayDest.collected, 24);
    assert.equal(dayDest.consumed, 12);
    assert.equal(dayDest.sold, 0);
    assert.equal(dayDest.available, 30);

    const weekDest = computeEggDestinationSummary(collections, movements, [], "week", refDate);
    assert.equal(weekDest.collected, 42);
    assert.equal(weekDest.consumed, 12);
    assert.equal(weekDest.sold, 0);
    assert.equal(weekDest.available, 30);

    const stats = computeFlockStats(
      {
        collections,
        movements,
        sales: [],
        expenses: [],
        coops: [coop],
        groups: [grp],
        hens: [],
        buyers: [],
      },
      { period: "month", coopId: "all", groupId: "all" },
      refDate
    );
    assert.equal(stats.eggsInPeriod, 42);
    assert.equal(stats.eggsConsumedInPeriod, 12);
    assert.equal(stats.eggsSoldInPeriod, 0);
    assert.equal(stats.collectedIncomeCents, 0);
    assert.equal(stats.eggsBrokenInPeriod, 0);
    assert.equal(stats.availableEggsNow, 30);

    // Annul autoconsumo -> returns all 12 eggs to available stock
    await eggs.deleteMovement(c1.id);
    stock = await eggs.getStockSummary(false);
    assert.equal(stock.available, 42);
    assert.equal(stock.consumed, 0);
  });

  it("4. Compatibility: integrates with orders/sales/deliveries, JSON backup import/restore, schema v11, and all 5 locales", async () => {
    const { flock, eggs, econ, backup } = createHarness();
    const refDate = new Date(2026, 11, 13, 12, 0);
    const todayIso = localIsoDateOffset(0, refDate);

    const coop = await flock.createCoop({ name: "Norte", capacity: 30, managementMode: "group" });
    const grp = await flock.createGroup({
      coopId: coop.id,
      name: "Ponedoras",
      birdCount: 14,
      approxAgeMonths: 6,
    });
    await eggs.createCollection({
      collectedAt: todayIso,
      quantity: 30,
      coopId: coop.id,
      groupId: grp.id,
    });

    // Autoconsumo of 6 eggs -> 24 available
    await eggs.recordMovement({
      movementType: "consumption",
      quantity: 6,
      occurredAt: todayIso,
      coopId: coop.id,
      groupId: grp.id,
    });

    // Order + delivery of 12 eggs -> 12 available, no double counting in destination summary
    const buyer = await econ.createBuyer({ name: "Vecina Ana", agreedPackSize: 12, agreedPackPriceCents: 400 });
    const order = await econ.createOrder(
      {
        buyerId: buyer.id,
        orderDate: todayIso,
        dueDate: todayIso,
        eggQuantity: 12,
        agreedTotalCents: 400,
      },
      eggs
    );
    await econ.deliverOrder(
      {
        orderId: order.id,
        deliveredEggQuantity: 12,
        soldAt: todayIso,
        paidCents: 400,
      },
      eggs
    );

    const collections = await eggs.listCollections({ includeDemo: false });
    const movements = await eggs.listMovements(false);
    const sales = await econ.listSales();
    const dest = computeEggDestinationSummary(collections, movements, sales, "month", refDate);

    assert.equal(dest.collected, 30);
    assert.equal(dest.sold, 12);
    assert.equal(dest.consumed, 6);
    assert.equal(dest.available, 12);

    // Backup export + non-duplicate import into clean store
    const exported = await backup.createFullBackup();
    const validated = validateBackupPayload(JSON.stringify(exported));
    const targetHarness = createHarness();
    await targetHarness.backup.importNonDuplicateData(validated);
    const importedGroups = await targetHarness.flock.listGroups({ includeDemo: false });
    const importedMovements = await targetHarness.eggs.listMovements(false);
    assert.equal(importedGroups[0].approxAgeMonths, 6);
    assert.equal(importedMovements.filter((m) => m.movementType === "consumption").length, 1);

    // Schema v11 migration check
    assert.ok(LATEST_SCHEMA_VERSION >= 11);
    const v11 = MIGRATIONS.find((m) => m.version === 11);
    assert.ok(v11);
    assert.ok(v11.up.some((s: string) => s.includes("approx_age_months")));
    assert.ok(v11.up.some((s: string) => s.includes("group_id")));

    // Multilingual check: es, fr, en, eu, pt all populate new copy cleanly
    for (const loc of ["es", "fr", "en", "eu", "pt"] as const) {
      const c = FLOCK_UI_COPY[loc];
      assert.ok(c.dashboard.quickActions.registerAutoconsumo.length > 0);
      assert.ok(c.eggs.collectionReminders.todayTitle.length > 0);
      assert.ok(c.eggs.collectionReminders.yesterdayTitle.length > 0);
      assert.ok(c.eggs.destinationSummary.consumed.length > 0);
      assert.ok(c.eggs.autoconsumo.saveCta.length > 0);
      assert.ok(c.flock.addHensFlow.createGroupTitle.length > 0);
      assert.ok(c.flock.addHensFlow.individualModeTitle.length > 0);
    }
  });
});
