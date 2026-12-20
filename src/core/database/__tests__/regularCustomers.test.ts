import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { KeyValueBackupAdapter, validateBackupPayload } from "../../backup/backupService";
import { DEFAULT_NOTIFICATION_PREFS } from "../../models";
import { computeAutomaticAlerts } from "../../notifications/notificationService";
import {
  advanceRecurringDate,
  computeAllBuyerFinancialSummaries,
  computeBuyerFinancialSummary,
  computeBuyerTimeline,
  computeEggAllocationBreakdown,
  computeRegularCustomersOverview,
  EconomyValidationError,
  generateWeeklyDeliverySchedule,
  getBuyerUsualEggCount,
  KeyValueEconomyRepository,
  resolveUnitEggCount,
} from "../economyRepository";
import { KeyValueEggRepository } from "../eggRepository";
import type { KeyValueStore } from "../flockRepository";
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
  const eggs = new KeyValueEggRepository(store);
  const econ = new KeyValueEconomyRepository(store);
  const backup = new KeyValueBackupAdapter(store);
  return { store, eggs, econ, backup };
}

describe("OILOAK Regular Customers & Recurring Egg Sales", () => {
  it("1. Creates buyers without requiring optional fields and promotes/updates to regular customer", async () => {
    const { econ } = createHarness();

    const sporadic = await econ.createBuyer({ name: "Vecina Marta" });
    assert.equal(sporadic.name, "Vecina Marta");
    assert.equal(sporadic.isRegular, false);
    assert.equal(sporadic.phone, null);
    assert.equal(sporadic.notes, null);

    const updated = await econ.updateBuyer(sporadic.id, {
      isRegular: true,
      customerStatus: "active",
      needState: "needs",
      usualQuantity: 2,
      quantityUnit: "dozen",
      recurrenceFrequency: "weekly",
      preferredDayOfWeek: 5,
      agreedPackSize: 12,
      agreedPackPriceCents: 300,
      nextDeliveryDate: "2026-05-08",
    });

    assert.equal(updated.isRegular, true);
    assert.equal(updated.usualEggCount, 24);
    assert.equal(getBuyerUsualEggCount(updated), 24);

    const events = await econ.listBuyerHistoryEvents(sporadic.id);
    assert.equal(events.some((e) => e.eventType === "registered"), true);
  });

  it("2. Supports units (eggs, half_dozen, dozen, custom) and recurrence frequency date advancement", () => {
    assert.equal(resolveUnitEggCount(10, "eggs"), 10);
    assert.equal(resolveUnitEggCount(3, "half_dozen"), 18);
    assert.equal(resolveUnitEggCount(2, "dozen"), 24);
    assert.equal(resolveUnitEggCount(2, "custom", 30), 60);

    // Weekly on Friday 2026-05-08 -> 2026-05-15
    assert.equal(advanceRecurringDate("2026-05-08", "weekly", null, 5), "2026-05-15");
    // Biweekly -> +14 days
    assert.equal(advanceRecurringDate("2026-05-08", "biweekly", null, 5), "2026-05-22");
    // Monthly -> preserves day of month
    assert.equal(advanceRecurringDate("2026-01-31", "monthly", null, null), "2026-02-28");
    // Custom 10 days
    assert.equal(advanceRecurringDate("2026-05-01", "custom", 10, null), "2026-05-11");
  });

  it("3. Pausing and marking not_now preserves recurring configuration and audits resume events", async () => {
    const { econ } = createHarness();
    const buyer = await econ.createBuyer({
      name: "Restaurante Sol",
      isRegular: true,
      usualQuantity: 3,
      quantityUnit: "dozen",
      recurrenceFrequency: "weekly",
      preferredDayOfWeek: 4,
      agreedPackSize: 12,
      agreedPackPriceCents: 280,
      nextDeliveryDate: "2026-05-07",
    });

    const paused = await econ.updateBuyer(buyer.id, { needState: "paused" });
    assert.equal(paused.needState, "paused");
    assert.equal(paused.usualEggCount, 36);
    assert.equal(paused.recurrenceFrequency, "weekly");
    assert.equal(paused.agreedPackPriceCents, 280);

    const notNow = await econ.updateBuyer(buyer.id, { needState: "not_now" });
    assert.equal(notNow.needState, "not_now");
    assert.equal(notNow.usualEggCount, 36);

    const resumed = await econ.updateBuyer(buyer.id, { needState: "needs" });
    assert.equal(resumed.needState, "needs");

    const events = await econ.listBuyerHistoryEvents(buyer.id);
    assert.equal(events.some((e) => e.eventType === "paused"), true);
    assert.equal(events.some((e) => e.eventType === "resumed"), true);
  });

  it("4. Generates weekly schedule and toggles preparation WITHOUT deducting egg stock", async () => {
    const { econ, eggs } = createHarness();
    await eggs.createCollection({ collectedAt: "2026-05-04", quantity: 30 });

    const b1 = await econ.createBuyer({
      name: "Cliente A",
      isRegular: true,
      needState: "needs",
      usualQuantity: 2,
      quantityUnit: "dozen",
      recurrenceFrequency: "weekly",
      nextDeliveryDate: "2026-05-06",
    });
    const b2 = await econ.createBuyer({
      name: "Cliente B",
      isRegular: true,
      needState: "needs",
      usualQuantity: 1,
      quantityUnit: "dozen",
      recurrenceFrequency: "weekly",
      nextDeliveryDate: "2026-05-08",
    });
    await econ.createBuyer({
      name: "Cliente Pausado",
      isRegular: true,
      needState: "paused",
      usualQuantity: 2,
      quantityUnit: "dozen",
      nextDeliveryDate: "2026-05-07",
    });

    const beforeStock = await eggs.getStockSummary(false);
    assert.equal(beforeStock.available, 30);

    await econ.setDeliveryPlanPrepStatus({
      buyerId: b1.id,
      scheduledDate: "2026-05-06",
      prepStatus: "prepared",
    });

    const afterPrepStock = await eggs.getStockSummary(false);
    assert.equal(afterPrepStock.available, 30);

    const plans = await econ.listDeliveryPlans("2026-05-04", "2026-05-10");
    const schedule = generateWeeklyDeliverySchedule({
      buyers: [b1, b2],
      deliveryPlans: plans,
      sales: [],
      availableEggs: afterPrepStock.available,
      weekReferenceDate: "2026-05-06",
      todayIso: "2026-05-04",
    });

    assert.equal(schedule.weekStart, "2026-05-04");
    assert.equal(schedule.weekEnd, "2026-05-10");
    assert.equal(schedule.items.length, 2);
    assert.equal(schedule.totalRemainingEggs, 36);
    assert.equal(schedule.shortageEggs, 6);
    assert.equal(schedule.items[0].prepStatus, "prepared");
  });

  it("5 & 6. Registers full & partial deliveries with price override and validates/deducts inventory cleanly", async () => {
    const { econ, eggs } = createHarness();
    await eggs.createCollection({ collectedAt: "2026-05-04", quantity: 20 });

    const buyer = await econ.createBuyer({
      name: "Panadería Norte",
      isRegular: true,
      needState: "needs",
      usualQuantity: 2,
      quantityUnit: "dozen", // 24
      recurrenceFrequency: "weekly",
      preferredDayOfWeek: 2,
      agreedPackSize: 12,
      agreedPackPriceCents: 300,
      nextDeliveryDate: "2026-05-05",
    });

    // Reject if requesting more eggs than stock (24 > 20)
    await assert.rejects(
      econ.registerRecurringDelivery(
        {
          buyerId: buyer.id,
          scheduledDate: "2026-05-05",
          soldAt: "2026-05-05",
          eggQuantity: 24,
          unitPackSize: 12,
          unitPackPriceCents: 300,
        },
        eggs
      ),
      (err: unknown) =>
        err instanceof EconomyValidationError && err.code === "ECON_INSUFFICIENT_EGG_STOCK"
    );

    // Partial delivery (18 eggs) at custom promo price (250 cents/dozen)
    const { sale, plan, buyer: updatedBuyer } = await econ.registerRecurringDelivery(
      {
        buyerId: buyer.id,
        scheduledDate: "2026-05-05",
        soldAt: "2026-05-05",
        eggQuantity: 18,
        unitPackSize: 12,
        unitPackPriceCents: 250,
        initialPaidCents: 0,
      },
      eggs
    );

    assert.equal(sale.eggQuantity, 18);
    assert.equal(sale.totalCents, 375);
    assert.equal(sale.paymentStatus, "pending");
    assert.equal(sale.isRecurringDelivery, true);
    assert.equal(plan.prepStatus, "delivered");
    assert.equal(updatedBuyer.lastPurchaseAt, "2026-05-05");
    assert.equal(updatedBuyer.nextDeliveryDate, "2026-05-12");

    const stock = await eggs.getStockSummary(false);
    assert.equal(stock.available, 2);
    assert.equal(stock.sold, 18);

    const schedule = generateWeeklyDeliverySchedule({
      buyers: [updatedBuyer],
      deliveryPlans: [plan],
      sales: [sale],
      availableEggs: stock.available,
      weekReferenceDate: "2026-05-05",
      todayIso: "2026-05-05",
    });
    const deliveredItem = schedule.items.find((i) => i.scheduledDate === "2026-05-05");
    assert.equal(deliveredItem?.deliveryStatus, "partial");
  });

  it("7 & 8. Handles full, partial & multi-sale payments, rejects overpayment, and separates allocation metrics", async () => {
    const { econ, eggs } = createHarness();
    await eggs.createCollection({ collectedAt: "2026-05-01", quantity: 100 });

    const buyer = await econ.createBuyer({
      name: "Carlos Gómez",
      isRegular: true,
      needState: "needs",
      usualQuantity: 1,
      quantityUnit: "dozen",
      recurrenceFrequency: "weekly",
      agreedPackSize: 12,
      agreedPackPriceCents: 300,
      nextDeliveryDate: "2026-05-18",
    });

    const d1 = await econ.registerRecurringDelivery(
      {
        buyerId: buyer.id,
        scheduledDate: "2026-05-04",
        soldAt: "2026-05-04",
        eggQuantity: 12,
        unitPackSize: 12,
        unitPackPriceCents: 300,
        initialPaidCents: 0,
        advanceNextDelivery: false,
      },
      eggs
    );
    const d2 = await econ.registerRecurringDelivery(
      {
        buyerId: buyer.id,
        scheduledDate: "2026-05-11",
        soldAt: "2026-05-11",
        eggQuantity: 12,
        unitPackSize: 12,
        unitPackPriceCents: 300,
        initialPaidCents: 0,
        advanceNextDelivery: false,
      },
      eggs
    );

    // Reject single-sale or multi-sale overpayment
    await assert.rejects(
      econ.recordMultiSalePayment({
        buyerId: buyer.id,
        totalAmountCents: 700,
        paidAt: "2026-05-12",
        method: "transfer",
      }),
      (err: unknown) =>
        err instanceof EconomyValidationError && err.code === "ECON_PAYMENT_EXCEEDS_DEBT"
    );

    // Multi-sale payment of 450 settles d1 (300) and partially covers d2 (150)
    const { payments, updatedSales } = await econ.recordMultiSalePayment({
      buyerId: buyer.id,
      totalAmountCents: 450,
      paidAt: "2026-05-12",
      method: "bizum",
    });

    assert.equal(payments.length, 2);
    assert.equal(updatedSales[0].id, d1.sale.id);
    assert.equal(updatedSales[0].paymentStatus, "paid");
    assert.equal(updatedSales[1].id, d2.sale.id);
    assert.equal(updatedSales[1].paidCents, 150);
    assert.equal(updatedSales[1].paymentStatus, "partial");

    // Reserve formal order (6 eggs) and compute EggAllocationBreakdown
    await econ.createOrder(
      {
        buyerId: buyer.id,
        orderDate: "2026-05-15",
        dueDate: "2026-05-17",
        eggQuantity: 6,
        agreedTotalCents: 180,
      },
      eggs
    );

    const allBuyers = await econ.listBuyers();
    const allSales = await econ.listSales();
    const allOrders = await econ.listOrders();
    const allPayments = await econ.listPayments();
    const allPlans = await econ.listDeliveryPlans();
    const stock = await eggs.getStockSummary(false);

    // Orders no longer deduct egg stock: 100 collected - 24 sold = 76 available
    assert.equal(stock.available, 76);

    const weekSchedule = generateWeeklyDeliverySchedule({
      buyers: allBuyers,
      deliveryPlans: allPlans,
      sales: allSales,
      availableEggs: stock.available,
      weekReferenceDate: "2026-05-18",
      todayIso: "2026-05-18",
    });
    const allocation = computeEggAllocationBreakdown(stock, weekSchedule, allSales, allOrders);
    assert.equal(allocation.availableEggs, 76);
    assert.equal(allocation.requestedRecurringEggs, 12);
    assert.equal(allocation.reservedOrderEggs, 6);
    assert.equal(allocation.deliveredEggs, 24);
    assert.equal(allocation.billedCents, 600);
    assert.equal(allocation.collectedCents, 450);
    assert.equal(allocation.pendingReceivablesCents, 150);

    const financial = computeBuyerFinancialSummary(buyer, allSales, allPayments);
    assert.equal(financial.totalEggsPurchased, 24);
    assert.equal(financial.totalPurchasedCents, 600);
    assert.equal(financial.totalPaidCents, 450);
    assert.equal(financial.totalOwedCents, 150);
    assert.equal(financial.lastPaymentAt, "2026-05-12");

    const overview = computeRegularCustomersOverview(allBuyers, weekSchedule, allSales, "2026-05-18");
    assert.equal(overview.activeRegularCount, 1);
    assert.equal(overview.customersWithDebtCount, 1);
    assert.equal(overview.committedDozens, 1);
  });

  it("9. Builds chronological customer timeline and filters by month, year, and custom date range", async () => {
    const { econ, eggs } = createHarness();
    await eggs.createCollection({ collectedAt: "2025-12-01", quantity: 100 });

    const buyer = await econ.createBuyer({
      name: "Tienda Barrio",
      isRegular: true,
      usualQuantity: 1,
      quantityUnit: "dozen",
      recurrenceFrequency: "weekly",
    });

    await econ.updateBuyer(buyer.id, { usualQuantity: 2, quantityUnit: "dozen" });
    await econ.registerRecurringDelivery(
      {
        buyerId: buyer.id,
        scheduledDate: "2025-12-20",
        soldAt: "2025-12-20",
        eggQuantity: 12,
        unitPackSize: 12,
        unitPackPriceCents: 300,
        initialPaidCents: 300,
      },
      eggs
    );
    await econ.registerRecurringDelivery(
      {
        buyerId: buyer.id,
        scheduledDate: "2026-02-10",
        soldAt: "2026-02-10",
        eggQuantity: 24,
        unitPackSize: 12,
        unitPackPriceCents: 300,
        initialPaidCents: 0,
      },
      eggs
    );

    const [orders, sales, payments, events] = await Promise.all([
      econ.listOrders(),
      econ.listSales(),
      econ.listPayments(),
      econ.listBuyerHistoryEvents(buyer.id),
    ]);

    const all = computeBuyerTimeline({
      buyerId: buyer.id,
      orders,
      sales,
      payments,
      events,
    });
    assert.equal(all.totalEggs, 36);
    assert.equal(all.totalBilledCents, 900);
    assert.equal(all.entries.some((e) => e.eventType === "quantity_changed"), true);

    const febOnly = computeBuyerTimeline({
      buyerId: buyer.id,
      orders,
      sales,
      payments,
      events,
      filter: { month: "2026-02" },
    });
    assert.equal(febOnly.totalEggs, 24);
    assert.equal(febOnly.totalBilledCents, 600);

    const year2025 = computeBuyerTimeline({
      buyerId: buyer.id,
      orders,
      sales,
      payments,
      events,
      filter: { year: "2025" },
    });
    assert.equal(year2025.totalEggs, 12);

    const customRange = computeBuyerTimeline({
      buyerId: buyer.id,
      orders,
      sales,
      payments,
      events,
      filter: { fromDate: "2026-01-01", toDate: "2026-03-01" },
    });
    assert.equal(customRange.totalEggs, 24);
  });

  it("10. Guarantees zero duplicate sales or inventory movements for the same delivery occurrence", async () => {
    const { econ, eggs } = createHarness();
    await eggs.createCollection({ collectedAt: "2026-05-01", quantity: 50 });

    const buyer = await econ.createBuyer({
      name: "Sin Duplicados",
      isRegular: true,
      usualQuantity: 1,
      quantityUnit: "dozen",
      nextDeliveryDate: "2026-05-08",
    });

    const first = await econ.registerRecurringDelivery(
      {
        buyerId: buyer.id,
        scheduledDate: "2026-05-08",
        soldAt: "2026-05-08",
        eggQuantity: 12,
        unitPackSize: 12,
        unitPackPriceCents: 300,
      },
      eggs
    );

    await assert.rejects(
      econ.registerRecurringDelivery(
        {
          buyerId: buyer.id,
          planId: first.plan.id,
          scheduledDate: "2026-05-08",
          soldAt: "2026-05-08",
          eggQuantity: 12,
          unitPackSize: 12,
          unitPackPriceCents: 300,
        },
        eggs
      ),
      (err: unknown) =>
        err instanceof EconomyValidationError && err.code === "ECON_DUPLICATE_DELIVERY"
    );

    const sales = await econ.listSales();
    const movements = await eggs.listMovements(false);
    assert.equal(sales.length, 1);
    assert.equal(movements.filter((m) => m.movementType === "sale").length, 1);
  });

  it("11. Maintains full stock, payment, plan, and debt integrity on delivery edit and cancellation", async () => {
    const { econ, eggs, backup } = createHarness();
    await eggs.createCollection({ collectedAt: "2026-05-01", quantity: 40 });

    const buyer = await econ.createBuyer({
      name: "Cafetería Plaza",
      isRegular: true,
      usualQuantity: 1,
      quantityUnit: "dozen",
      nextDeliveryDate: "2026-05-08",
    });

    const { sale } = await econ.registerRecurringDelivery(
      {
        buyerId: buyer.id,
        scheduledDate: "2026-05-08",
        soldAt: "2026-05-08",
        eggQuantity: 12,
        unitPackSize: 12,
        unitPackPriceCents: 300,
        initialPaidCents: 100,
      },
      eggs
    );

    // Correct delivery from 12 -> 18 eggs (total 450)
    const edited = await econ.correctDeliverySale(
      sale.id,
      { eggQuantity: 18, unitPackSize: 12, unitPackPriceCents: 300 },
      eggs
    );
    assert.equal(edited.eggQuantity, 18);
    assert.equal(edited.totalCents, 450);
    assert.equal(edited.paidCents, 100);
    assert.equal((await eggs.getStockSummary(false)).available, 22);

    // Backup roundtrip preserves delivery plans, history events, and regular buyer config
    const payload = await backup.createFullBackup();
    assert.equal(payload.data.deliveryPlans?.length, 1);
    assert.ok((payload.data.buyerHistoryEvents?.length ?? 0) >= 2);
    const validated = validateBackupPayload(JSON.stringify(payload));
    await backup.restoreFullBackup(validated);
    assert.equal((await econ.listDeliveryPlans()).length, 1);

    // Cancel delivery: restores all 18 eggs, voids payment, reverts plan to pending, zeroes debt
    await econ.cancelSale(sale.id, eggs);
    assert.equal((await eggs.getStockSummary(false)).available, 40);

    const plans = await econ.listDeliveryPlans();
    assert.equal(plans[0].prepStatus, "pending");
    assert.equal(plans[0].saleId, null);

    const summaries = computeAllBuyerFinancialSummaries(
      await econ.listBuyers(),
      await econ.listSales(),
      await econ.listPayments()
    );
    assert.equal(summaries[0].totalOwedCents, 0);
    assert.equal(summaries[0].totalPurchasedCents, 0);

    // Verify automatic alerts include upcoming/overdue regular deliveries
    const alerts = computeAutomaticAlerts({
      healthRecords: [],
      kitItems: [],
      feedSupplies: [],
      orders: [],
      sales: await econ.listSales(),
      buyers: await econ.listBuyers(),
      prefs: DEFAULT_NOTIFICATION_PREFS,
      referenceDate: new Date("2026-05-14T12:00:00Z"),
    });
    assert.equal(alerts.some((a) => a.route === `/buyers/${buyer.id}`), true);

    // Verify Migration v8, v9 & v10 exist & match LATEST_SCHEMA_VERSION
    assert.ok(LATEST_SCHEMA_VERSION >= 10);
    assert.ok(MIGRATIONS.some((m) => m.version === 8 && m.up.some((s) => s.includes("delivery_plans"))));
    assert.ok(MIGRATIONS.some((m) => m.version === 9 && m.up.some((s) => s.includes("due_time"))));
    assert.ok(MIGRATIONS.some((m) => m.version === 10 && m.up.some((s) => s.includes("entry_kind"))));
  });
});

describe("OILOAK Quick Orders & 1-Tap Deliveries (María workflow & Integrity)", () => {
  it("Executes 10-step María scenario without premature stock or revenue mutation", async () => {
    const { econ, eggs } = createHarness();
    await eggs.createCollection({ collectedAt: "2026-06-01", quantity: 50 });

    const maria = await econ.createBuyer({
      name: "María López",
      phone: "612345678",
      isRegular: true,
      agreedPackSize: 12,
      agreedPackPriceCents: 250,
      defaultPaymentMethod: "cash",
    });

    // Step 1-2: Order 24 eggs for tomorrow
    const order = await econ.createOrder(
      {
        buyerId: maria.id,
        orderDate: "2026-06-01",
        dueDate: "2026-06-02",
        dueTime: "10:30",
        eggQuantity: 24,
        agreedTotalCents: 500,
      },
      eggs
    );

    assert.equal(order.status, "pending");
    assert.equal(order.dueTime, "10:30");
    assert.equal((await eggs.getStockSummary(false)).available, 50);
    assert.equal((await econ.listSales()).length, 0);
    assert.equal((await econ.listPayments()).length, 0);

    // Step 3-6: Deliver next day, initially unpaid
    const { order: deliveredOrder, sale } = await econ.deliverOrder(
      {
        orderId: order.id,
        deliveredEggQuantity: 24,
        soldAt: "2026-06-02",
        paidCents: 0,
      },
      eggs
    );

    assert.equal(deliveredOrder.status, "delivered");
    assert.equal(deliveredOrder.deliveredEggQuantity, 24);
    assert.equal(deliveredOrder.deliveredAt, "2026-06-02");
    assert.equal(deliveredOrder.saleId, sale.id);
    assert.equal(sale.totalCents, 500);
    assert.equal(sale.paidCents, 0);
    assert.equal(sale.paymentStatus, "pending");
    assert.equal((await eggs.getStockSummary(false)).available, 26);

    let fin = computeBuyerFinancialSummary(
      maria,
      await econ.listSales(),
      await econ.listPayments()
    );
    assert.equal(fin.totalOwedCents, 500);
    assert.equal(fin.totalEggsPurchased, 24);

    // Step 7-10: Payment recorded later
    await econ.recordPayment({
      saleId: sale.id,
      amountCents: 500,
      paidAt: "2026-06-03",
      method: maria.defaultPaymentMethod ?? "cash",
    });

    fin = computeBuyerFinancialSummary(
      maria,
      await econ.listSales(),
      await econ.listPayments()
    );
    assert.equal(fin.totalOwedCents, 0);
    assert.equal(fin.totalPaidCents, 500);
    const settledSale = (await econ.listSales())[0];
    assert.equal(settledSale.paymentStatus, "paid");
  });

  it("Supports partial deliveries, proportional price, and partial payments cleanly", async () => {
    const { econ, eggs } = createHarness();
    await eggs.createCollection({ collectedAt: "2026-06-01", quantity: 40 });

    const buyer = await econ.createBuyer({ name: "Luis" });
    const order = await econ.createOrder({
      buyerId: buyer.id,
      orderDate: "2026-06-01",
      dueDate: "2026-06-02",
      eggQuantity: 24,
      agreedTotalCents: 500,
    });

    // Deliver only 18 instead of 24 -> proportional 375 cents
    const { order: partialOrder, sale } = await econ.deliverOrder(
      {
        orderId: order.id,
        deliveredEggQuantity: 18,
        soldAt: "2026-06-02",
      },
      eggs
    );
    assert.equal(partialOrder.deliveredEggQuantity, 18);
    assert.equal(partialOrder.agreedTotalCents, 375);
    assert.equal(sale.eggQuantity, 18);
    assert.equal(sale.totalCents, 375);
    assert.equal((await eggs.getStockSummary(false)).available, 22);

    // Partial payment 200 -> owed 175
    await econ.recordPayment({
      saleId: sale.id,
      amountCents: 200,
      paidAt: "2026-06-02",
      method: "bizum",
    });

    await assert.rejects(
      econ.recordPayment({
        saleId: sale.id,
        amountCents: 200,
        paidAt: "2026-06-03",
        method: "cash",
      }),
      (err: unknown) =>
        err instanceof EconomyValidationError && err.code === "ECON_PAYMENT_EXCEEDS_DEBT"
    );

    await econ.recordPayment({
      saleId: sale.id,
      amountCents: 175,
      paidAt: "2026-06-03",
      method: "cash",
    });

    const fin = computeBuyerFinancialSummary(
      buyer,
      await econ.listSales(),
      await econ.listPayments()
    );
    assert.equal(fin.totalOwedCents, 0);
    assert.equal(fin.totalPaidCents, 375);
  });

  it("Blocks insufficient stock, blocks duplicate deliveries, and reverts order cleanly on sale cancellation", async () => {
    const { econ, eggs, backup } = createHarness();
    await eggs.createCollection({ collectedAt: "2026-06-01", quantity: 10 });

    const buyer = await econ.createBuyer({
      name: "Ana",
      defaultPaymentMethod: "transfer",
    });
    const orderToCancel = await econ.createOrder({
      buyerId: buyer.id,
      orderDate: "2026-06-01",
      dueDate: "2026-06-02",
      eggQuantity: 6,
      agreedTotalCents: 150,
    });
    await econ.updateOrderStatus(orderToCancel.id, "cancelled");
    assert.equal((await eggs.getStockSummary(false)).available, 10);
    assert.equal((await econ.listSales()).length, 0);

    const bigOrder = await econ.createOrder({
      buyerId: buyer.id,
      orderDate: "2026-06-01",
      dueDate: "2026-06-02",
      eggQuantity: 12,
      agreedTotalCents: 300,
    });

    // Insufficient stock rejected cleanly
    await assert.rejects(
      econ.deliverOrder({ orderId: bigOrder.id, deliveredEggQuantity: 12, soldAt: "2026-06-02" }, eggs),
      (err: unknown) =>
        err instanceof EconomyValidationError && err.code === "ECON_INSUFFICIENT_EGG_STOCK"
    );
    assert.equal((await eggs.getStockSummary(false)).available, 10);
    assert.equal((await econ.listSales()).length, 0);

    // Partial 6 eggs succeeds
    const { sale } = await econ.deliverOrder(
      {
        orderId: bigOrder.id,
        deliveredEggQuantity: 6,
        soldAt: "2026-06-02",
        paidCents: 150,
        paymentMethod: "transfer",
      },
      eggs
    );
    assert.equal((await eggs.getStockSummary(false)).available, 4);

    // Duplicate delivery blocked
    await assert.rejects(
      econ.deliverOrder({ orderId: bigOrder.id, deliveredEggQuantity: 6, soldAt: "2026-06-02" }, eggs),
      (err: unknown) =>
        err instanceof EconomyValidationError && err.code === "ECON_DUPLICATE_DELIVERY"
    );
    assert.equal((await econ.listSales()).length, 1);

    // Backup roundtrip retains defaultPaymentMethod & delivered order fields
    const payload = await backup.createFullBackup();
    const validated = validateBackupPayload(JSON.stringify(payload));
    await backup.restoreFullBackup(validated);
    const restoredBuyer = (await econ.listBuyers()).find((b) => b.id === buyer.id);
    const restoredOrder = (await econ.listOrders()).find((o) => o.id === bigOrder.id);
    assert.equal(restoredBuyer?.defaultPaymentMethod, "transfer");
    assert.equal(restoredOrder?.saleId, sale.id);
    assert.equal(restoredOrder?.deliveredEggQuantity, 6);

    // Cancelling delivered sale restores stock & reverts linked order back to pending
    await econ.cancelSale(sale.id, eggs);
    assert.equal((await eggs.getStockSummary(false)).available, 10);
    const revertedOrder = (await econ.listOrders()).find((o) => o.id === bigOrder.id);
    assert.equal(revertedOrder?.status, "pending");
    assert.equal(revertedOrder?.saleId, null);
    assert.equal(revertedOrder?.deliveredEggQuantity, null);
  });
});
