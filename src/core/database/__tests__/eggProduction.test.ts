import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeFlockStats } from "../../analytics/statsEngine";
import { KeyValueBackupAdapter, validateBackupPayload } from "../../backup/backupService";
import {
  DEFAULT_DAILY_EGG_REMINDER,
  type Coop,
  type DailyEggReminderConfig,
  type FlockGroup,
} from "../../models";
import {
  dismissDailyEggReminder,
  markDailyEggReminderNotified,
  shouldFireDailyBrowserNotification,
  shouldShowDailyEggReminder,
  snoozeDailyEggReminder,
} from "../../notifications/notificationService";
import { EconomyValidationError, KeyValueEconomyRepository } from "../economyRepository";
import {
  computeProductionDaySummaryMap,
  computeProductionMetrics,
  EggValidationError,
  getDayProductionStatus,
  KeyValueEggRepository,
  localIsoDateOffset,
} from "../eggRepository";
import type { KeyValueStore } from "../flockRepository";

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
  const eggs = new KeyValueEggRepository(store);
  const econ = new KeyValueEconomyRepository(store);
  const backup = new KeyValueBackupAdapter(store);
  return { store, eggs, econ, backup };
}

const nowIso = "2026-12-12T12:00:00.000Z";

const sampleCoop: Coop = {
  id: "coop-main",
  name: "Gallinero Norte",
  capacity: 30,
  managementMode: "hybrid",
  isActive: true,
  createdAt: nowIso,
  updatedAt: nowIso,
  deletedAt: null,
};

const sampleGroup: FlockGroup = {
  id: "grp-layers",
  coopId: "coop-main",
  name: "Ponedoras Rojas",
  breed: "Isa Brown",
  birdCount: 18,
  purpose: "laying",
  acquiredAt: "2026-01-10",
  createdAt: nowIso,
  updatedAt: nowIso,
  deletedAt: null,
};

describe("OILOAK Ultra-Fast Daily & Retroactive Egg Production", () => {
  it("1. Records today's collection and updates status, last collection, metrics, and stock", async () => {
    const { eggs } = createHarness();
    const refDate = new Date(2026, 11, 12, 14, 30); // 2026-12-12 local
    const todayIso = localIsoDateOffset(0, refDate);

    const created = await eggs.createCollection({
      collectedAt: todayIso,
      collectedTime: "09:15",
      quantity: 18,
      coopId: sampleCoop.id,
      groupId: sampleGroup.id,
    });

    assert.equal(created.entryKind, "collection");
    assert.equal(created.quantity, 18);

    const all = await eggs.listCollections({ includeDemo: false });
    const metrics = computeProductionMetrics(all, [sampleCoop], [sampleGroup], refDate);
    assert.equal(metrics.today, 18);
    assert.equal(metrics.todayStatus, "recorded");
    assert.equal(metrics.lastTodayCollection?.id, created.id);
    assert.equal(metrics.lastTodayCollection?.collectedTime, "09:15");
    assert.equal(metrics.last7Days, 18);
    assert.equal(metrics.loggedDays7d, 1);

    const stock = await eggs.getStockSummary(false);
    assert.equal(stock.collectedGross, 18);
    assert.equal(stock.available, 18);
  });

  it("2. Records yesterday's forgotten collection retroactively without changing today's count", async () => {
    const { eggs } = createHarness();
    const refDate = new Date(2026, 11, 12, 11, 0);
    const yesterdayIso = localIsoDateOffset(-1, refDate);

    let metrics = computeProductionMetrics(
      await eggs.listCollections({ includeDemo: false }),
      [sampleCoop],
      [sampleGroup],
      refDate
    );
    assert.equal(metrics.todayStatus, "unlogged");
    assert.equal(metrics.yesterdayDate, yesterdayIso);
    assert.equal(metrics.yesterdayStatus, "unlogged");

    await eggs.createCollection({
      collectedAt: yesterdayIso,
      collectedTime: "18:45",
      quantity: 24,
      coopId: sampleCoop.id,
    });

    const all = await eggs.listCollections({ includeDemo: false });
    metrics = computeProductionMetrics(all, [sampleCoop], [sampleGroup], refDate);

    assert.equal(metrics.today, 0);
    assert.equal(metrics.todayStatus, "unlogged");
    assert.equal(metrics.yesterdayStatus, "recorded");
    assert.equal(metrics.last7Days, 24);
    assert.equal(metrics.dailySeries7d.find((d) => d.date === yesterdayIso)?.total, 24);
    assert.equal((await eggs.getStockSummary(false)).available, 24);
  });

  it("3. Records a collection from the previous week and updates monthly, annual, period stats, and inventory", async () => {
    const { eggs } = createHarness();
    const refDate = new Date(2026, 11, 12, 12, 0); // 2026-12-12
    const lastWeekIso = localIsoDateOffset(-9, refDate); // 2026-12-03

    await eggs.createCollection({
      collectedAt: lastWeekIso,
      quantity: 30,
      coopId: sampleCoop.id,
    });

    const all = await eggs.listCollections({ includeDemo: false });
    const metrics = computeProductionMetrics(all, [sampleCoop], [sampleGroup], refDate);

    assert.equal(metrics.today, 0);
    assert.equal(metrics.last7Days, 0);
    assert.equal(metrics.previous7Days, 30);
    assert.equal(metrics.thisMonth, 30);
    assert.equal(metrics.thisYear, 30);

    const stats30 = computeFlockStats(
      {
        collections: all,
        sales: [],
        expenses: [],
        coops: [sampleCoop],
        groups: [sampleGroup],
        hens: [],
        buyers: [],
      },
      { period: "30d", coopId: "all", groupId: "all" },
      refDate
    );
    assert.equal(stats30.eggsInPeriod, 30);
    assert.equal(stats30.annualEggs, 30);
    assert.equal(stats30.dailyAverage, 30);
    assert.equal((await eggs.getStockSummary(false)).available, 30);
  });

  it("4. Supports two collections on the same day without overwriting or losing the first", async () => {
    const { eggs } = createHarness();
    const refDate = new Date(2026, 11, 12, 19, 0);
    const todayIso = localIsoDateOffset(0, refDate);

    const morning = await eggs.createCollection({
      collectedAt: todayIso,
      collectedTime: "08:30",
      quantity: 12,
      coopId: sampleCoop.id,
      notes: "Mañana",
    });
    const afternoon = await eggs.createCollection({
      collectedAt: todayIso,
      collectedTime: "18:00",
      quantity: 14,
      coopId: sampleCoop.id,
      notes: "Tarde",
    });

    const dayCollections = await eggs.listCollections({
      includeDemo: false,
      date: todayIso,
    });
    assert.equal(dayCollections.length, 2);
    assert.ok(dayCollections.some((c) => c.id === morning.id && c.quantity === 12));
    assert.ok(dayCollections.some((c) => c.id === afternoon.id && c.quantity === 14));

    const metrics = computeProductionMetrics(dayCollections, [sampleCoop], [sampleGroup], refDate);
    assert.equal(metrics.today, 26);
    assert.equal(metrics.lastTodayCollection?.id, afternoon.id);
    assert.equal((await eggs.getStockSummary(false)).available, 26);
  });

  it("5. Modifies a previous collection and enforces stock integrity against sold eggs", async () => {
    const { eggs } = createHarness();
    const refDate = new Date(2026, 11, 12, 12, 0);
    const pastIso = localIsoDateOffset(-4, refDate);

    const col = await eggs.createCollection({
      collectedAt: pastIso,
      quantity: 20,
      brokenCount: 2,
    });
    assert.equal((await eggs.getStockSummary(false)).available, 18);

    // Increase quantity and clear broken count
    const edited = await eggs.updateCollection(col.id, {
      quantity: 25,
      brokenCount: 1,
      notes: "Corregido",
    });
    assert.equal(edited.quantity, 25);
    assert.equal((await eggs.getStockSummary(false)).available, 24);

    // Record outbound sale of 20 eggs
    await eggs.recordMovement({
      movementType: "sale",
      quantity: 20,
      occurredAt: localIsoDateOffset(-1, refDate),
      referenceType: "manual",
    });
    assert.equal((await eggs.getStockSummary(false)).available, 4);

    // Lowering below 20 net eggs must fail cleanly
    await assert.rejects(
      () => eggs.updateCollection(col.id, { quantity: 15, brokenCount: 0 }),
      (err: unknown) => err instanceof EggValidationError && err.code === "EGG_INSUFFICIENT_STOCK"
    );

    // Lowering to 21 gross / 1 broken (= 20 net) succeeds
    await eggs.updateCollection(col.id, { quantity: 21, brokenCount: 1 });
    assert.equal((await eggs.getStockSummary(false)).available, 0);
  });

  it("6. Handles confirmed zero-egg days cleanly, avoids duplicates, and transitions cleanly with positive entries", async () => {
    const { eggs } = createHarness();
    const refDate = new Date(2026, 11, 12, 15, 0);
    const day1 = localIsoDateOffset(-2, refDate);
    const day2 = localIsoDateOffset(-1, refDate);

    // Confirm zero day on day1
    const zero1 = await eggs.confirmZeroDay({
      collectedAt: day1,
      coopId: sampleCoop.id,
      notes: "Mudanza",
    });
    assert.equal(zero1.entryKind, "zero_confirmed");
    assert.equal(zero1.quantity, 0);

    // Confirming again on the same date + coop updates without creating a duplicate row
    const zero1Updated = await eggs.confirmZeroDay({
      collectedAt: day1,
      coopId: sampleCoop.id,
      notes: "Actualizado",
    });
    assert.equal(zero1Updated.id, zero1.id);
    assert.equal(zero1Updated.notes, "Actualizado");
    assert.equal((await eggs.listCollections({ includeDemo: false, date: day1 })).length, 1);
    assert.equal((await eggs.getStockSummary(false)).available, 0);

    // Status is zero_confirmed and counts in confirmed days average
    await eggs.createCollection({ collectedAt: day2, quantity: 10 });
    let all = await eggs.listCollections({ includeDemo: false });
    assert.equal(getDayProductionStatus(all, day1), "zero_confirmed");
    assert.equal(getDayProductionStatus(all, day2), "recorded");

    let metrics = computeProductionMetrics(all, [sampleCoop], [sampleGroup], refDate);
    assert.equal(metrics.loggedDays7d, 2);
    assert.equal(metrics.dailyAverage7d, 5); // (0 + 10) / 2 confirmed days

    // Cannot confirm zero on a day that already has positive production
    await assert.rejects(
      () => eggs.confirmZeroDay({ collectedAt: day2 }),
      (err: unknown) => err instanceof EggValidationError && err.code === "EGG_DATE_HAS_PRODUCTION"
    );

    // Adding a positive collection on day1 clears the zero_confirmed marker
    await eggs.createCollection({
      collectedAt: day1,
      coopId: sampleCoop.id,
      quantity: 6,
    });
    all = await eggs.listCollections({ includeDemo: false });
    assert.equal(getDayProductionStatus(all, day1), "recorded");
    const day1Rows = all.filter((c) => c.collectedAt === day1);
    assert.equal(day1Rows.length, 1);
    assert.equal(day1Rows[0].quantity, 6);

    // Deleting the record reverts day1 to unlogged
    await eggs.deleteCollection(day1Rows[0].id);
    all = await eggs.listCollections({ includeDemo: false });
    assert.equal(getDayProductionStatus(all, day1), "unlogged");
  });

  it("7. Distinguishes unlogged days from zero-egg days without diluting averages", async () => {
    const { eggs } = createHarness();
    const refDate = new Date(2026, 11, 12, 12, 0);
    const d0 = localIsoDateOffset(0, refDate);
    const d1 = localIsoDateOffset(-1, refDate);
    const d2 = localIsoDateOffset(-2, refDate);
    const d3 = localIsoDateOffset(-3, refDate);

    // Only 2 days logged: d0 = 12, d2 = 18. d1 and d3 are UNLOGGED.
    await eggs.createCollection({ collectedAt: d0, quantity: 12 });
    await eggs.createCollection({ collectedAt: d2, quantity: 18 });

    const all = await eggs.listCollections({ includeDemo: false });
    const summaryMap = computeProductionDaySummaryMap(all);

    assert.equal(getDayProductionStatus(all, d1), "unlogged");
    assert.equal(getDayProductionStatus(all, d3), "unlogged");
    assert.equal(summaryMap.get(d1), undefined);
    assert.equal(summaryMap.get(d0)?.status, "recorded");

    const metrics = computeProductionMetrics(all, [sampleCoop], [sampleGroup], refDate);
    assert.equal(metrics.loggedDays7d, 2);
    // Must be 15.0 (30 / 2), NOT 30 / 7 = 4.3
    assert.equal(metrics.dailyAverage7d, 15);

    const stats = computeFlockStats(
      {
        collections: all,
        sales: [],
        expenses: [],
        coops: [sampleCoop],
        groups: [sampleGroup],
        hens: [],
        buyers: [],
      },
      { period: "7d", coopId: "all", groupId: "all" },
      refDate
    );
    assert.equal(stats.dailyAverage, 15);
  });

  it("8. Updates daily, weekly, monthly, and annual statistics accurately across periods and coops", async () => {
    const { eggs } = createHarness();
    const refDate = new Date(2026, 11, 12, 12, 0);

    await eggs.createCollection({
      collectedAt: "2026-12-12",
      quantity: 10,
      coopId: sampleCoop.id,
      groupId: sampleGroup.id,
    });
    await eggs.createCollection({
      collectedAt: "2026-12-10",
      quantity: 14,
      coopId: sampleCoop.id,
      groupId: sampleGroup.id,
    });
    await eggs.createCollection({
      collectedAt: "2026-12-07",
      quantity: 16,
      coopId: sampleCoop.id,
    });
    await eggs.createCollection({
      collectedAt: "2026-11-20",
      quantity: 20,
      coopId: sampleCoop.id,
    });
    await eggs.confirmZeroDay({
      collectedAt: "2026-12-11",
      coopId: sampleCoop.id,
    });

    const all = await eggs.listCollections({ includeDemo: false });
    const metrics = computeProductionMetrics(all, [sampleCoop], [sampleGroup], refDate);

    assert.equal(metrics.today, 10);
    assert.equal(metrics.last7Days, 40); // Dec 12 + 10 + 7 + 0 on Dec 11
    assert.equal(metrics.loggedDays7d, 4);
    assert.equal(metrics.dailyAverage7d, 10); // 40 / 4 confirmed days
    assert.equal(metrics.thisMonth, 40);
    assert.equal(metrics.thisYear, 60);
    assert.equal(metrics.byCoop[0].total, 60);
    assert.equal(metrics.byGroup[0].total, 24);

    const monthStats = computeFlockStats(
      {
        collections: all,
        sales: [],
        expenses: [],
        coops: [sampleCoop],
        groups: [sampleGroup],
        hens: [],
        buyers: [],
      },
      { period: "month", coopId: "all", groupId: "all" },
      refDate
    );
    assert.equal(monthStats.eggsInPeriod, 40);
    assert.equal(monthStats.annualEggs, 60);
    assert.equal(monthStats.eggsComparison.previous, 20);
    assert.equal(monthStats.eggsComparison.deltaPercent, 100);
    assert.equal(monthStats.dailyAverage, 10);
  });

  it("9. Keeps inventory synchronized across retroactive entries and backup/restore roundtrips", async () => {
    const { eggs, backup } = createHarness();

    await eggs.createCollection({ collectedAt: "2026-12-01", quantity: 12 });
    await eggs.confirmZeroDay({ collectedAt: "2026-12-02" });
    await eggs.createCollection({
      collectedAt: "2026-12-12",
      quantity: 18,
      brokenCount: 2,
    });

    let stock = await eggs.getStockSummary(false);
    assert.equal(stock.collectedGross, 30);
    assert.equal(stock.broken, 2);
    assert.equal(stock.collectedNet, 28);
    assert.equal(stock.available, 28);

    const payload = await backup.createFullBackup();
    const validated = validateBackupPayload(JSON.stringify(payload));
    await backup.restoreFullBackup(validated);

    const restored = await eggs.listCollections({ includeDemo: false });
    assert.equal(restored.length, 3);
    assert.equal(getDayProductionStatus(restored, "2026-12-02"), "zero_confirmed");
    assert.equal((await eggs.getStockSummary(false)).available, 28);
  });

  it("10. Coordinates retroactive production cleanly with pending orders and subsequent sales/deliveries", async () => {
    const { eggs, econ } = createHarness();
    const buyer = await econ.createBuyer({
      name: "Panadería Central",
      isRegular: true,
      agreedPackSize: 12,
      agreedPackPriceCents: 300,
    });

    // Only 12 eggs logged today initially
    await eggs.createCollection({ collectedAt: "2026-12-12", quantity: 12 });

    // Create a pending order for 24 eggs: stock must stay intact (12 available)
    const order = await econ.createOrder(
      {
        buyerId: buyer.id,
        orderDate: "2026-12-12",
        dueDate: "2026-12-13",
        eggQuantity: 24,
        agreedTotalCents: 600,
      },
      eggs
    );
    assert.equal((await eggs.getStockSummary(false)).available, 12);

    // Delivering 24 eggs before logging yesterday's forgotten 18 eggs must fail
    await assert.rejects(
      () =>
        econ.deliverOrder(
          {
            orderId: order.id,
            deliveredEggQuantity: 24,
            soldAt: "2026-12-13",
          },
          eggs
        ),
      (err: unknown) =>
        err instanceof EconomyValidationError && err.code === "ECON_INSUFFICIENT_EGG_STOCK"
    );

    // Recover yesterday's forgotten collection of 18 eggs -> available becomes 30
    const forgotten = await eggs.createCollection({
      collectedAt: "2026-12-11",
      quantity: 18,
    });
    assert.equal((await eggs.getStockSummary(false)).available, 30);

    // Now delivering the order succeeds cleanly and deducts 24 -> 6 left
    const { sale } = await econ.deliverOrder(
      {
        orderId: order.id,
        deliveredEggQuantity: 24,
        soldAt: "2026-12-13",
        paidCents: 600,
      },
      eggs
    );
    assert.equal(sale.eggQuantity, 24);
    assert.equal((await eggs.getStockSummary(false)).available, 6);

    // Cannot delete the retroactive collection once its eggs have been delivered
    await assert.rejects(
      () => eggs.deleteCollection(forgotten.id),
      (err: unknown) => err instanceof EggValidationError && err.code === "EGG_INSUFFICIENT_STOCK"
    );
  });

  it("11. Fires daily reminders cleanly without duplicates and respects logged/zero/snooze/dismiss/weekdays", async () => {
    const { eggs } = createHarness();
    const baseConfig: DailyEggReminderConfig = {
      ...DEFAULT_DAILY_EGG_REMINDER,
      enabled: true,
      time: "20:00",
      weekdays: [0, 1, 2, 3, 4, 5, 6],
    };

    // Dec 12, 2026 is Saturday (getDay() === 6)
    const beforeTime = new Date(2026, 11, 12, 19, 30);
    const atTime = new Date(2026, 11, 12, 20, 5);
    const laterSameDay = new Date(2026, 11, 12, 21, 15);
    const muchLaterSameDay = new Date(2026, 11, 12, 22, 30);

    // Before target time -> suppressed
    assert.equal(shouldShowDailyEggReminder(baseConfig, [], beforeTime), false);
    assert.equal(shouldFireDailyBrowserNotification(baseConfig, [], beforeTime), false);

    // After target time with no today record -> shown & browser notification eligible
    assert.equal(shouldShowDailyEggReminder(baseConfig, [], atTime), true);
    assert.equal(shouldFireDailyBrowserNotification(baseConfig, [], atTime), true);

    // Once notified for today, browser notification must NOT fire a second time on reload
    const notifiedConfig = markDailyEggReminderNotified(baseConfig, atTime);
    assert.equal(shouldShowDailyEggReminder(notifiedConfig, [], laterSameDay), true);
    assert.equal(shouldFireDailyBrowserNotification(notifiedConfig, [], laterSameDay), false);

    // Snooze for 2 hours -> hidden at 21:15, returns at 22:30
    const snoozed = snoozeDailyEggReminder(notifiedConfig, 2, atTime);
    assert.equal(shouldShowDailyEggReminder(snoozed, [], laterSameDay), false);
    assert.equal(shouldShowDailyEggReminder(snoozed, [], muchLaterSameDay), true);

    // Dismiss today ("Ya está registrado" / dismiss) -> suppressed for rest of day
    const dismissed = dismissDailyEggReminder(snoozed, muchLaterSameDay);
    assert.equal(shouldShowDailyEggReminder(dismissed, [], muchLaterSameDay), false);

    // Next day (Sunday, Dec 13) -> active again automatically at 20:05
    const nextDay = new Date(2026, 11, 13, 20, 5);
    assert.equal(shouldShowDailyEggReminder(dismissed, [], nextDay), true);
    assert.equal(shouldFireDailyBrowserNotification(dismissed, [], nextDay), true);

    // Excluded weekday -> suppressed
    const mondayToFriday: DailyEggReminderConfig = {
      ...baseConfig,
      weekdays: [1, 2, 3, 4, 5],
    };
    assert.equal(shouldShowDailyEggReminder(mondayToFriday, [], atTime), false);

    // Once today's production is logged OR marked 0 eggs -> suppressed immediately
    await eggs.confirmZeroDay({ collectedAt: "2026-12-12" });
    let cols = await eggs.listCollections({ includeDemo: false });
    assert.equal(shouldShowDailyEggReminder(baseConfig, cols, atTime), false);
    assert.equal(shouldFireDailyBrowserNotification(baseConfig, cols, atTime), false);

    await eggs.createCollection({ collectedAt: "2026-12-12", quantity: 12 });
    cols = await eggs.listCollections({ includeDemo: false });
    assert.equal(shouldShowDailyEggReminder(baseConfig, cols, atTime), false);
  });
});
