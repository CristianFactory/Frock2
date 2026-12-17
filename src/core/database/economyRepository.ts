import { AsyncStorage, createRuntimeBackendProxy } from "../platform/webStorage";
import type {
  Buyer,
  BuyerFinancialSummary,
  BuyerHistoryEvent,
  BuyerHistoryEventType,
  BuyerTimelineEntry,
  CustomerNeedState,
  CustomerStatus,
  DebtSummary,
  DeliveryPlanEntry,
  DeliveryPrepStatus,
  EconomySummary,
  EggAllocationBreakdown,
  EggPricingConfig,
  EggQuantityUnit,
  EggStockSummary,
  EntityId,
  Expense,
  ExpenseCategory,
  Order,
  OrderStatus,
  Payment,
  PaymentMethod,
  PaymentStatus,
  RecurrenceFrequency,
  RegularCustomersOverview,
  Sale,
  WeeklyDeliveryItem,
  WeeklyDeliverySchedule,
} from "../models";
import type { DatabaseDriver } from "./driver";
import {
  eggRepository,
  EggValidationError,
  SqliteEggRepository,
  type EggRepository,
} from "./eggRepository";
import type { KeyValueStore } from "./flockRepository";
import { runMigrations } from "./migrations";
import { ExpoSqliteDriver } from "./sqliteDriver";

export interface CreateBuyerInput {
  name: string;
  phone?: string | null;
  email?: string | null;
  addressNote?: string | null;
  preferredPackSize?: number | null;
  notes?: string | null;
  isRegular?: boolean;
  customerStatus?: CustomerStatus;
  needState?: CustomerNeedState;
  usualQuantity?: number | null;
  quantityUnit?: EggQuantityUnit | null;
  customUnitSize?: number | null;
  usualEggCount?: number | null;
  recurrenceFrequency?: RecurrenceFrequency | null;
  customIntervalDays?: number | null;
  preferredDayOfWeek?: number | null;
  agreedPackSize?: number | null;
  agreedPackPriceCents?: number | null;
  nextDeliveryDate?: string | null;
  lastPurchaseAt?: string | null;
  registeredAt?: string | null;
  defaultPaymentMethod?: PaymentMethod | null;
}

export interface CreateSaleInput {
  buyerId?: EntityId | null;
  orderId?: EntityId | null;
  deliveryPlanId?: EntityId | null;
  isRecurringDelivery?: boolean;
  soldAt: string;
  eggQuantity: number;
  unitPackSize: number;
  unitPackPriceCents: number;
  totalCents?: number;
  initialPaidCents?: number;
  paymentMethod?: PaymentMethod;
  notes?: string | null;
}

export interface RegisterRecurringDeliveryInput {
  buyerId: EntityId;
  planId?: EntityId | null;
  scheduledDate?: string | null;
  soldAt: string;
  eggQuantity: number;
  unitPackSize: number;
  unitPackPriceCents: number;
  totalCents?: number;
  initialPaidCents?: number;
  paymentMethod?: PaymentMethod;
  notes?: string | null;
  advanceNextDelivery?: boolean;
}

export interface CorrectDeliveryInput {
  soldAt?: string;
  eggQuantity?: number;
  unitPackSize?: number;
  unitPackPriceCents?: number;
  totalCents?: number;
  notes?: string | null;
}

export interface CreateOrderInput {
  buyerId?: EntityId | null;
  buyerNameNote?: string | null;
  orderDate: string;
  dueDate?: string | null;
  dueTime?: string | null;
  eggQuantity: number;
  agreedTotalCents: number;
  notes?: string | null;
}

export interface DeliverOrderInput {
  orderId: EntityId;
  deliveredEggQuantity?: number;
  soldAt?: string;
  totalCents?: number;
  paidCents?: number;
  paymentMethod?: PaymentMethod;
  notes?: string | null;
}

export interface RecordPaymentInput {
  saleId: EntityId;
  amountCents: number;
  paidAt: string;
  method: PaymentMethod;
  notes?: string | null;
}

export interface RecordMultiSalePaymentInput {
  buyerId: EntityId;
  totalAmountCents: number;
  saleIds?: EntityId[];
  paidAt: string;
  method: PaymentMethod;
  notes?: string | null;
}

export interface SetDeliveryPrepInput {
  buyerId: EntityId;
  scheduledDate: string;
  prepStatus: DeliveryPrepStatus;
  plannedEggs?: number;
  notes?: string | null;
}

export interface CreateExpenseInput {
  category: ExpenseCategory;
  customCategory?: string | null;
  coopId?: EntityId | null;
  title: string;
  amountCents: number;
  incurredAt: string;
  supplier?: string | null;
  notes?: string | null;
}

export class EconomyValidationError extends Error {
  public readonly code:
    | "ECON_BUYER_NAME_REQUIRED"
    | "ECON_QUANTITY_INVALID"
    | "ECON_AMOUNT_INVALID"
    | "ECON_DATE_REQUIRED"
    | "ECON_INSUFFICIENT_EGG_STOCK"
    | "ECON_PAYMENT_EXCEEDS_DEBT"
    | "ECON_SALE_CANCELLED"
    | "ECON_EXPENSE_TITLE_REQUIRED"
    | "ECON_ORDER_FINALIZED"
    | "ECON_DUPLICATE_DELIVERY"
    | "NOT_FOUND";

  constructor(code: EconomyValidationError["code"], message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

export function calculateEggTotalCents(
  eggQuantity: number,
  unitPackSize: number,
  unitPackPriceCents: number
): number {
  if (eggQuantity <= 0 || unitPackSize <= 0 || unitPackPriceCents < 0) {
    return 0;
  }
  return Math.round((eggQuantity / unitPackSize) * unitPackPriceCents);
}

export function resolvePaymentStatus(
  paidCents: number,
  totalCents: number
): PaymentStatus {
  if (paidCents >= totalCents) return "paid";
  if (paidCents > 0) return "partial";
  return "pending";
}

export function getUnitSize(
  unit: EggQuantityUnit | null | undefined,
  customUnitSize?: number | null
): number {
  if (unit === "eggs") return 1;
  if (unit === "half_dozen") return 6;
  if (unit === "custom") return Math.max(1, Math.floor(customUnitSize ?? 1));
  return 12;
}

export function resolveUnitEggCount(
  quantity: number | null | undefined,
  unit: EggQuantityUnit | null | undefined,
  customUnitSize?: number | null
): number {
  if (!quantity || !Number.isFinite(quantity) || quantity <= 0) return 0;
  return Math.max(0, Math.round(quantity * getUnitSize(unit, customUnitSize)));
}

export function getBuyerUsualEggCount(buyer: Buyer): number {
  if (buyer.usualEggCount && buyer.usualEggCount > 0) {
    return Math.round(buyer.usualEggCount);
  }
  if (buyer.usualQuantity && buyer.usualQuantity > 0) {
    return resolveUnitEggCount(
      buyer.usualQuantity,
      buyer.quantityUnit ?? "dozen",
      buyer.customUnitSize
    );
  }
  return buyer.preferredPackSize && buyer.preferredPackSize > 0
    ? Math.round(buyer.preferredPackSize)
    : 0;
}

function addUtcDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function addUtcMonths(isoDate: string, months: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  const targetDay = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)
  ).getUTCDate();
  d.setUTCDate(Math.min(targetDay, lastDay));
  return d.toISOString().slice(0, 10);
}

export function computeInitialNextDeliveryDate(
  preferredDayOfWeek?: number | null,
  referenceDate = new Date().toISOString().slice(0, 10)
): string {
  if (
    preferredDayOfWeek === null ||
    preferredDayOfWeek === undefined ||
    preferredDayOfWeek < 0 ||
    preferredDayOfWeek > 6
  ) {
    return referenceDate;
  }
  const d = new Date(`${referenceDate}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return referenceDate;
  const currentDay = d.getUTCDay();
  const delta = (preferredDayOfWeek - currentDay + 7) % 7;
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export function advanceRecurringDate(
  fromDate: string,
  frequency: RecurrenceFrequency | null | undefined,
  customIntervalDays?: number | null,
  preferredDayOfWeek?: number | null
): string {
  const freq = frequency ?? "weekly";
  let nextDate: string;
  if (freq === "weekly") {
    nextDate = addUtcDays(fromDate, 7);
  } else if (freq === "biweekly") {
    nextDate = addUtcDays(fromDate, 14);
  } else if (freq === "monthly") {
    nextDate = addUtcMonths(fromDate, 1);
  } else {
    const days = Math.max(1, Math.floor(customIntervalDays ?? 7));
    nextDate = addUtcDays(fromDate, days);
  }

  // If weekly/biweekly and a preferred weekday is configured, align within +/- 3 days if drifted
  if (
    (freq === "weekly" || freq === "biweekly") &&
    preferredDayOfWeek !== null &&
    preferredDayOfWeek !== undefined &&
    preferredDayOfWeek >= 0 &&
    preferredDayOfWeek <= 6
  ) {
    const d = new Date(`${nextDate}T12:00:00Z`);
    if (!Number.isNaN(d.getTime())) {
      const diff = (preferredDayOfWeek - d.getUTCDay() + 7) % 7;
      if (diff !== 0) {
        const signedDelta = diff <= 3 ? diff : diff - 7;
        nextDate = addUtcDays(nextDate, signedDelta);
      }
    }
  }
  return nextDate;
}

export function toWeekBoundsIso(
  referenceDate = new Date().toISOString().slice(0, 10)
): { weekStart: string; weekEnd: string } {
  const d = new Date(`${referenceDate}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) {
    return { weekStart: referenceDate, weekEnd: referenceDate };
  }
  // ISO week: Monday = 1 .. Sunday = 0 (mapped to 7)
  const day = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
  const monday = addUtcDays(referenceDate, -(day - 1));
  const sunday = addUtcDays(monday, 6);
  return { weekStart: monday, weekEnd: sunday };
}

export function computeBuyerSummaries(
  buyers: Buyer[],
  sales: Sale[]
): DebtSummary[] {
  const activeSales = sales.filter((s) => !s.deletedAt && !s.isCancelled);
  return buyers
    .filter((b) => !b.deletedAt)
    .map((buyer) => {
      const buyerSales = activeSales.filter((s) => s.buyerId === buyer.id);
      const totalPurchasedCents = buyerSales.reduce((acc, s) => acc + s.totalCents, 0);
      const totalOwedCents = buyerSales.reduce(
        (acc, s) => acc + Math.max(0, s.totalCents - s.paidCents),
        0
      );
      const unpaidSalesCount = buyerSales.filter(
        (s) => s.totalCents - s.paidCents > 0
      ).length;
      return {
        buyerId: buyer.id,
        buyerName: buyer.name,
        totalPurchasedCents,
        totalOwedCents,
        unpaidSalesCount,
      };
    });
}

export function computeBuyerFinancialSummary(
  buyer: Buyer,
  sales: Sale[],
  payments: Payment[]
): BuyerFinancialSummary {
  const buyerSales = sales.filter(
    (s) => !s.deletedAt && !s.isCancelled && s.buyerId === buyer.id
  );
  const activeSaleIds = new Set(buyerSales.map((s) => s.id));
  const buyerPayments = payments.filter(
    (p) =>
      !p.deletedAt &&
      (p.buyerId === buyer.id || (p.saleId && activeSaleIds.has(p.saleId)))
  );

  const totalEggsPurchased = buyerSales.reduce((acc, s) => acc + s.eggQuantity, 0);
  const totalPurchasedCents = buyerSales.reduce((acc, s) => acc + s.totalCents, 0);
  const totalPaidCents = buyerSales.reduce((acc, s) => acc + s.paidCents, 0);
  const totalOwedCents = buyerSales.reduce(
    (acc, s) => acc + Math.max(0, s.totalCents - s.paidCents),
    0
  );
  const unpaidSalesCount = buyerSales.filter(
    (s) => s.totalCents - s.paidCents > 0
  ).length;

  let lastPurchaseAt: string | null = null;
  for (const s of buyerSales) {
    if (!lastPurchaseAt || s.soldAt > lastPurchaseAt) lastPurchaseAt = s.soldAt;
  }

  let lastPaymentAt: string | null = null;
  for (const p of buyerPayments) {
    if (!lastPaymentAt || p.paidAt > lastPaymentAt) lastPaymentAt = p.paidAt;
  }

  return {
    buyerId: buyer.id,
    buyerName: buyer.name,
    totalEggsPurchased,
    totalPurchasedCents,
    totalPaidCents,
    totalOwedCents,
    unpaidSalesCount,
    lastPurchaseAt: lastPurchaseAt ?? buyer.lastPurchaseAt ?? null,
    lastPaymentAt,
  };
}

export function computeAllBuyerFinancialSummaries(
  buyers: Buyer[],
  sales: Sale[],
  payments: Payment[]
): BuyerFinancialSummary[] {
  return buyers
    .filter((b) => !b.deletedAt)
    .map((b) => computeBuyerFinancialSummary(b, sales, payments));
}

function listScheduledDatesInWindow(
  buyer: Buyer,
  weekStart: string,
  weekEnd: string,
  includeOverdueBeforeStart: boolean
): string[] {
  if (
    !buyer.isRegular ||
    buyer.customerStatus === "inactive" ||
    buyer.needState !== "needs"
  ) {
    return [];
  }
  const usualEggs = getBuyerUsualEggCount(buyer);
  if (usualEggs <= 0) return [];

  const dates = new Set<string>();
  const freq = buyer.recurrenceFrequency ?? "weekly";

  if (buyer.nextDeliveryDate) {
    let cursor = buyer.nextDeliveryDate;
    if (cursor < weekStart) {
      if (includeOverdueBeforeStart) {
        dates.add(cursor);
      }
      // Step forward into [weekStart, weekEnd] if recurring within window
      let guard = 0;
      while (cursor < weekStart && guard < 104) {
        cursor = advanceRecurringDate(
          cursor,
          freq,
          buyer.customIntervalDays,
          buyer.preferredDayOfWeek
        );
        guard++;
      }
    }
    let guard = 0;
    while (cursor <= weekEnd && guard < 16) {
      if (cursor >= weekStart) {
        dates.add(cursor);
      }
      cursor = advanceRecurringDate(
        cursor,
        freq,
        buyer.customIntervalDays,
        buyer.preferredDayOfWeek
      );
      guard++;
    }
  } else if (
    buyer.preferredDayOfWeek !== null &&
    buyer.preferredDayOfWeek !== undefined
  ) {
    const candidate = computeInitialNextDeliveryDate(buyer.preferredDayOfWeek, weekStart);
    if (candidate >= weekStart && candidate <= weekEnd) {
      dates.add(candidate);
    }
  }

  return Array.from(dates).sort();
}

export function generateWeeklyDeliverySchedule(input: {
  buyers: Buyer[];
  deliveryPlans: DeliveryPlanEntry[];
  sales: Sale[];
  availableEggs: number;
  weekReferenceDate?: string;
  todayIso?: string;
}): WeeklyDeliverySchedule {
  const todayIso = input.todayIso ?? new Date().toISOString().slice(0, 10);
  const { weekStart, weekEnd } = toWeekBoundsIso(input.weekReferenceDate ?? todayIso);
  const isCurrentOrFutureWeek = weekEnd >= todayIso && weekStart <= todayIso;

  const activeBuyers = input.buyers.filter((b) => !b.deletedAt);
  const buyerById = new Map(activeBuyers.map((b) => [b.id, b]));
  const activeSales = input.sales.filter((s) => !s.deletedAt && !s.isCancelled);
  const saleById = new Map(activeSales.map((s) => [s.id, s]));

  const planByKey = new Map<string, DeliveryPlanEntry>();
  for (const plan of input.deliveryPlans) {
    if (plan.deletedAt) continue;
    planByKey.set(`${plan.buyerId}:${plan.scheduledDate}`, plan);
  }

  const candidateKeys = new Set<string>();
  for (const buyer of activeBuyers) {
    const dates = listScheduledDatesInWindow(
      buyer,
      weekStart,
      weekEnd,
      isCurrentOrFutureWeek
    );
    for (const dt of dates) {
      candidateKeys.add(`${buyer.id}:${dt}`);
    }
  }

  for (const plan of input.deliveryPlans) {
    if (plan.deletedAt) continue;
    if (!buyerById.has(plan.buyerId)) continue;
    if (
      (plan.scheduledDate >= weekStart && plan.scheduledDate <= weekEnd) ||
      (isCurrentOrFutureWeek &&
        plan.scheduledDate < weekStart &&
        (plan.prepStatus === "pending" || plan.prepStatus === "prepared"))
    ) {
      candidateKeys.add(`${plan.buyerId}:${plan.scheduledDate}`);
    }
  }

  const items: WeeklyDeliveryItem[] = [];
  for (const key of candidateKeys) {
    const sep = key.lastIndexOf(":");
    const buyerId = key.slice(0, sep);
    const scheduledDate = key.slice(sep + 1);
    const buyer = buyerById.get(buyerId);
    if (!buyer) continue;

    const plan = planByKey.get(key) ?? null;
    const linkedSale = plan?.saleId ? saleById.get(plan.saleId) ?? null : null;

    // If buyer paused / not_now and there is no active sale or prepared plan in progress, omit unstarted future occurrences
    if (
      !linkedSale &&
      !plan &&
      (buyer.customerStatus === "inactive" || buyer.needState !== "needs")
    ) {
      continue;
    }

    const plannedEggs =
      plan && plan.plannedEggs > 0
        ? plan.plannedEggs
        : getBuyerUsualEggCount(buyer) || linkedSale?.eggQuantity || 0;
    if (plannedEggs <= 0 && !linkedSale) continue;

    let prepStatus: DeliveryPrepStatus = plan?.prepStatus ?? "pending";
    if (linkedSale) {
      prepStatus = "delivered";
    }

    let deliveryStatus: WeeklyDeliveryItem["deliveryStatus"] = "pending";
    if (linkedSale) {
      deliveryStatus = linkedSale.eggQuantity < plannedEggs ? "partial" : "delivered";
    } else if (prepStatus === "skipped") {
      deliveryStatus = "skipped";
    }

    const paymentStatus: WeeklyDeliveryItem["paymentStatus"] = linkedSale
      ? linkedSale.paymentStatus
      : "unbilled";

    const isOverdue =
      deliveryStatus === "pending" && scheduledDate < todayIso;

    items.push({
      key,
      planId: plan?.id ?? null,
      buyer,
      scheduledDate,
      plannedEggs,
      deliveredEggs: linkedSale ? linkedSale.eggQuantity : 0,
      prepStatus,
      deliveryStatus,
      paymentStatus,
      saleId: linkedSale?.id ?? null,
      totalCents: linkedSale ? linkedSale.totalCents : 0,
      paidCents: linkedSale ? linkedSale.paidCents : 0,
      isOverdue,
    });
  }

  items.sort((a, b) => {
    if (a.scheduledDate !== b.scheduledDate) {
      return a.scheduledDate.localeCompare(b.scheduledDate);
    }
    return a.buyer.name.localeCompare(b.buyer.name);
  });

  const totalPlannedEggs = items
    .filter((i) => i.deliveryStatus !== "skipped")
    .reduce((acc, i) => acc + i.plannedEggs, 0);

  const totalRemainingEggs = items
    .filter((i) => i.deliveryStatus === "pending")
    .reduce((acc, i) => acc + i.plannedEggs, 0);

  const shortageEggs = Math.max(0, totalRemainingEggs - input.availableEggs);

  return {
    weekStart,
    weekEnd,
    items,
    totalPlannedEggs,
    totalRemainingEggs,
    availableEggs: input.availableEggs,
    shortageEggs,
  };
}

export function computeRegularCustomersOverview(
  buyers: Buyer[],
  weeklySchedule: WeeklyDeliverySchedule,
  sales: Sale[],
  referenceDate = new Date().toISOString().slice(0, 10)
): RegularCustomersOverview {
  const regularBuyers = buyers.filter((b) => !b.deletedAt && b.isRegular);
  const activeRegular = regularBuyers.filter((b) => b.customerStatus !== "inactive");
  const needingEggs = activeRegular.filter((b) => b.needState === "needs");

  const activeSales = sales.filter((s) => !s.deletedAt && !s.isCancelled);
  const debtByBuyer = new Map<string, number>();
  for (const s of activeSales) {
    if (!s.buyerId) continue;
    const rem = Math.max(0, s.totalCents - s.paidCents);
    if (rem > 0) {
      debtByBuyer.set(s.buyerId, (debtByBuyer.get(s.buyerId) ?? 0) + rem);
    }
  }

  const customersWithDebtCount = regularBuyers.filter(
    (b) => (debtByBuyer.get(b.id) ?? 0) > 0
  ).length;

  const committedEggs = needingEggs.reduce(
    (acc, b) => acc + getBuyerUsualEggCount(b),
    0
  );
  const committedDozens = Math.round((committedEggs / 12) * 10) / 10;

  const pendingDeliveriesCount = weeklySchedule.items.filter(
    (i) => i.deliveryStatus === "pending" && i.scheduledDate <= referenceDate
  ).length;

  const scheduledUpcomingCount = weeklySchedule.items.filter(
    (i) => i.deliveryStatus === "pending" && i.scheduledDate >= referenceDate
  ).length;

  return {
    activeRegularCount: activeRegular.length,
    needingEggsCount: needingEggs.length,
    scheduledUpcomingCount,
    pendingDeliveriesCount,
    customersWithDebtCount,
    committedEggs,
    committedDozens,
  };
}

export function computeEggAllocationBreakdown(
  stock: EggStockSummary,
  weeklySchedule: WeeklyDeliverySchedule,
  sales: Sale[],
  orders?: Order[]
): EggAllocationBreakdown {
  const activeSales = sales.filter((s) => !s.deletedAt && !s.isCancelled);
  const billedCents = activeSales.reduce((acc, s) => acc + s.totalCents, 0);
  const collectedCents = activeSales.reduce((acc, s) => acc + s.paidCents, 0);
  const pendingReceivablesCents = activeSales.reduce(
    (acc, s) => acc + Math.max(0, s.totalCents - s.paidCents),
    0
  );
  const openOrderEggs = orders
    ? orders
        .filter((o) => !o.deletedAt && (o.status === "pending" || o.status === "prepared"))
        .reduce((acc, o) => acc + o.eggQuantity, 0)
    : stock.reserved;

  return {
    availableEggs: stock.available,
    requestedRecurringEggs: weeklySchedule.totalRemainingEggs,
    reservedOrderEggs: openOrderEggs,
    deliveredEggs: stock.sold,
    billedCents,
    collectedCents,
    pendingReceivablesCents,
  };
}

export function computeBuyerTimeline(input: {
  buyerId: EntityId;
  orders: Order[];
  sales: Sale[];
  payments: Payment[];
  events: BuyerHistoryEvent[];
  filter?: {
    month?: string; // YYYY-MM
    year?: string; // YYYY
    fromDate?: string; // YYYY-MM-DD
    toDate?: string; // YYYY-MM-DD
  };
}): {
  entries: BuyerTimelineEntry[];
  totalEggs: number;
  totalBilledCents: number;
  totalPaidCents: number;
  pendingDebtCents: number;
} {
  const { buyerId, orders, sales, payments, events, filter } = input;
  const raw: BuyerTimelineEntry[] = [];

  for (const o of orders) {
    if (o.deletedAt || o.buyerId !== buyerId) continue;
    raw.push({
      id: `ord-${o.id}`,
      kind: "order",
      occurredAt: o.orderDate,
      sortKey: `${o.orderDate}|${o.createdAt}`,
      eggQuantity: o.eggQuantity,
      amountCents: o.agreedTotalCents,
      orderStatus: o.status,
      orderId: o.id,
      notes: o.notes ?? null,
    });
  }

  const buyerSales = sales.filter((s) => !s.deletedAt && s.buyerId === buyerId);
  const buyerSaleIds = new Set(buyerSales.map((s) => s.id));

  for (const s of buyerSales) {
    raw.push({
      id: `sale-${s.id}`,
      kind: "delivery",
      occurredAt: s.soldAt,
      sortKey: `${s.soldAt}|${s.createdAt}`,
      eggQuantity: s.eggQuantity,
      amountCents: s.totalCents,
      paidCents: s.paidCents,
      paymentStatus: s.paymentStatus,
      isCancelled: Boolean(s.isCancelled),
      saleId: s.id,
      orderId: s.orderId ?? null,
      notes: s.notes ?? null,
    });
  }

  for (const p of payments) {
    if (
      p.deletedAt ||
      (p.buyerId !== buyerId && !(p.saleId && buyerSaleIds.has(p.saleId)))
    ) {
      continue;
    }
    raw.push({
      id: `pay-${p.id}`,
      kind: "payment",
      occurredAt: p.paidAt,
      sortKey: `${p.paidAt}|${p.createdAt}`,
      amountCents: p.amountCents,
      paymentMethod: p.method,
      saleId: p.saleId ?? null,
      orderId: p.orderId ?? null,
      notes: p.notes ?? null,
    });
  }

  for (const ev of events) {
    if (ev.buyerId !== buyerId) continue;
    // Skip redundant delivery/payment event rows because Sale & Payment rows already represent them richly,
    // except delivery_cancelled / delivery_updated / config events which add audit visibility.
    if (ev.eventType === "delivery" || ev.eventType === "payment") continue;
    raw.push({
      id: `ev-${ev.id}`,
      kind: "config_event",
      occurredAt: ev.occurredAt,
      sortKey: `${ev.occurredAt}|${ev.createdAt}`,
      eventType: ev.eventType,
      previousValue: ev.previousValue ?? null,
      newValue: ev.newValue ?? null,
      eggQuantity: ev.eggQuantity ?? null,
      amountCents: ev.amountCents ?? null,
      saleId: ev.saleId ?? null,
      notes: ev.notes ?? null,
    });
  }

  const matchesFilter = (date: string) => {
    if (!filter) return true;
    if (filter.month && !date.startsWith(filter.month)) return false;
    if (filter.year && !date.startsWith(filter.year)) return false;
    if (filter.fromDate && date < filter.fromDate) return false;
    if (filter.toDate && date > filter.toDate) return false;
    return true;
  };

  const entries = raw
    .filter((entry) => matchesFilter(entry.occurredAt))
    .sort((a, b) => b.sortKey.localeCompare(a.sortKey));

  const filteredActiveSales = buyerSales.filter(
    (s) => !s.isCancelled && matchesFilter(s.soldAt)
  );
  const totalEggs = filteredActiveSales.reduce((acc, s) => acc + s.eggQuantity, 0);
  const totalBilledCents = filteredActiveSales.reduce((acc, s) => acc + s.totalCents, 0);
  const totalPaidCents = filteredActiveSales.reduce((acc, s) => acc + s.paidCents, 0);
  const pendingDebtCents = filteredActiveSales.reduce(
    (acc, s) => acc + Math.max(0, s.totalCents - s.paidCents),
    0
  );

  return {
    entries,
    totalEggs,
    totalBilledCents,
    totalPaidCents,
    pendingDebtCents,
  };
}

export function computeEconomySummary(
  sales: Sale[],
  expenses: Expense[],
  orders: Order[],
  availableEggs: number,
  pricing: EggPricingConfig
): EconomySummary {
  const activeSales = sales.filter((s) => !s.deletedAt && !s.isCancelled);
  const activeExpenses = expenses.filter((e) => !e.deletedAt);
  const pendingOrders = orders.filter(
    (o) => !o.deletedAt && (o.status === "pending" || o.status === "prepared")
  );

  const totalSalesCollectedCents = activeSales.reduce((acc, s) => acc + s.paidCents, 0);
  const totalSalesBilledCents = activeSales.reduce((acc, s) => acc + s.totalCents, 0);
  const totalExpensesCents = activeExpenses.reduce((acc, e) => acc + e.amountCents, 0);
  const pendingReceivablesCents = activeSales.reduce(
    (acc, s) => acc + Math.max(0, s.totalCents - s.paidCents),
    0
  );
  const totalEggsSold = activeSales.reduce((acc, s) => acc + s.eggQuantity, 0);
  const estimatedStockValueCents = calculateEggTotalCents(
    availableEggs,
    pricing.packSize,
    pricing.packPriceCents
  );

  return {
    totalSalesCollectedCents,
    totalSalesBilledCents,
    totalExpensesCents,
    netProfitCents: totalSalesCollectedCents - totalExpensesCents,
    pendingReceivablesCents,
    pendingOrdersCount: pendingOrders.length,
    totalEggsSold,
    availableEggs,
    estimatedStockValueCents,
  };
}

export interface EconomyRepository {
  listBuyers(): Promise<Buyer[]>;
  createBuyer(input: CreateBuyerInput): Promise<Buyer>;
  updateBuyer(id: EntityId, input: Partial<CreateBuyerInput>): Promise<Buyer>;
  deleteBuyer(id: EntityId): Promise<void>;

  listSales(): Promise<Sale[]>;
  createSale(input: CreateSaleInput, eggs?: EggRepository): Promise<Sale>;
  cancelSale(saleId: EntityId, eggs?: EggRepository): Promise<void>;
  correctDeliverySale(
    saleId: EntityId,
    input: CorrectDeliveryInput,
    eggs?: EggRepository
  ): Promise<Sale>;
  registerRecurringDelivery(
    input: RegisterRecurringDeliveryInput,
    eggs?: EggRepository
  ): Promise<{ sale: Sale; plan: DeliveryPlanEntry; buyer: Buyer }>;

  listOrders(): Promise<Order[]>;
  createOrder(input: CreateOrderInput, eggs?: EggRepository): Promise<Order>;
  deliverOrder(
    input: DeliverOrderInput,
    eggs?: EggRepository
  ): Promise<{ order: Order; sale: Sale }>;
  updateOrderStatus(
    orderId: EntityId,
    nextStatus: OrderStatus,
    eggs?: EggRepository,
    deliveryPayment?: { paidCents: number; method: PaymentMethod }
  ): Promise<Order>;

  listPayments(saleId?: EntityId): Promise<Payment[]>;
  recordPayment(input: RecordPaymentInput): Promise<Payment>;
  recordMultiSalePayment(
    input: RecordMultiSalePaymentInput
  ): Promise<{ payments: Payment[]; updatedSales: Sale[] }>;
  deletePayment(paymentId: EntityId): Promise<void>;

  listDeliveryPlans(startDate?: string, endDate?: string): Promise<DeliveryPlanEntry[]>;
  setDeliveryPlanPrepStatus(input: SetDeliveryPrepInput): Promise<DeliveryPlanEntry>;
  listBuyerHistoryEvents(buyerId?: EntityId): Promise<BuyerHistoryEvent[]>;

  listExpenses(): Promise<Expense[]>;
  createExpense(input: CreateExpenseInput): Promise<Expense>;
  deleteExpense(id: EntityId): Promise<void>;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

function normalizeBuyerFields(
  input: Partial<CreateBuyerInput>,
  base: Partial<Buyer>,
  today: string
): Omit<Buyer, "id" | "createdAt" | "updatedAt" | "deletedAt"> {
  const isRegular = input.isRegular ?? base.isRegular ?? false;
  const customerStatus: CustomerStatus =
    input.customerStatus ?? base.customerStatus ?? "active";
  const needState: CustomerNeedState =
    input.needState ?? base.needState ?? "needs";
  const quantityUnit: EggQuantityUnit =
    input.quantityUnit ?? base.quantityUnit ?? "dozen";
  const customUnitSize =
    input.customUnitSize !== undefined
      ? input.customUnitSize
      : base.customUnitSize ?? null;
  const usualQuantity =
    input.usualQuantity !== undefined
      ? input.usualQuantity
      : base.usualQuantity ?? null;

  let usualEggCount: number | null;
  if (input.usualEggCount !== undefined) {
    usualEggCount =
      input.usualEggCount && input.usualEggCount > 0
        ? Math.round(input.usualEggCount)
        : null;
  } else if (usualQuantity !== null && usualQuantity !== undefined && usualQuantity > 0) {
    usualEggCount = resolveUnitEggCount(usualQuantity, quantityUnit, customUnitSize);
  } else {
    usualEggCount = base.usualEggCount ?? null;
  }

  const recurrenceFrequency =
    input.recurrenceFrequency !== undefined
      ? input.recurrenceFrequency
      : base.recurrenceFrequency ?? (isRegular ? "weekly" : null);
  const customIntervalDays =
    input.customIntervalDays !== undefined
      ? input.customIntervalDays
      : base.customIntervalDays ?? null;
  const preferredDayOfWeek =
    input.preferredDayOfWeek !== undefined
      ? input.preferredDayOfWeek
      : base.preferredDayOfWeek ?? null;
  const agreedPackSize =
    input.agreedPackSize !== undefined
      ? input.agreedPackSize
      : base.agreedPackSize ?? null;
  const agreedPackPriceCents =
    input.agreedPackPriceCents !== undefined
      ? input.agreedPackPriceCents
      : base.agreedPackPriceCents ?? null;

  let nextDeliveryDate =
    input.nextDeliveryDate !== undefined
      ? input.nextDeliveryDate?.trim() || null
      : base.nextDeliveryDate ?? null;
  if (isRegular && !nextDeliveryDate && preferredDayOfWeek !== null && preferredDayOfWeek !== undefined) {
    nextDeliveryDate = computeInitialNextDeliveryDate(preferredDayOfWeek, today);
  }

  return {
    name: (input.name ?? base.name ?? "").trim(),
    phone: input.phone !== undefined ? input.phone?.trim() || null : base.phone ?? null,
    email: input.email !== undefined ? input.email?.trim() || null : base.email ?? null,
    addressNote:
      input.addressNote !== undefined
        ? input.addressNote?.trim() || null
        : base.addressNote ?? null,
    preferredPackSize:
      input.preferredPackSize !== undefined
        ? input.preferredPackSize
        : usualEggCount ?? base.preferredPackSize ?? null,
    notes: input.notes !== undefined ? input.notes?.trim() || null : base.notes ?? null,
    isRegular,
    customerStatus,
    needState,
    usualQuantity,
    quantityUnit,
    customUnitSize,
    usualEggCount,
    recurrenceFrequency,
    customIntervalDays,
    preferredDayOfWeek,
    agreedPackSize,
    agreedPackPriceCents,
    nextDeliveryDate,
    lastPurchaseAt:
      input.lastPurchaseAt !== undefined
        ? input.lastPurchaseAt
        : base.lastPurchaseAt ?? null,
    registeredAt:
      input.registeredAt !== undefined
        ? input.registeredAt?.trim() || today
        : base.registeredAt ?? today,
    defaultPaymentMethod:
      input.defaultPaymentMethod !== undefined
        ? input.defaultPaymentMethod ?? null
        : base.defaultPaymentMethod ?? null,
  };
}

function buildBuyerAuditEvents(
  prev: Buyer,
  next: Buyer,
  occurredAt: string,
  createdAt: string
): BuyerHistoryEvent[] {
  const events: BuyerHistoryEvent[] = [];
  const push = (
    eventType: BuyerHistoryEventType,
    previousValue?: string | null,
    newValue?: string | null,
    eggQuantity?: number | null
  ) => {
    events.push({
      id: generateId("bev"),
      buyerId: next.id,
      eventType,
      previousValue: previousValue ?? null,
      newValue: newValue ?? null,
      eggQuantity: eggQuantity ?? null,
      occurredAt,
      createdAt,
    });
  };

  if (!prev.isRegular && next.isRegular) {
    push("registered", null, String(getBuyerUsualEggCount(next) || 0), getBuyerUsualEggCount(next) || null);
  }

  const prevEggs = getBuyerUsualEggCount(prev);
  const nextEggs = getBuyerUsualEggCount(next);
  if (prev.isRegular && next.isRegular && prevEggs !== nextEggs) {
    push("quantity_changed", String(prevEggs), String(nextEggs), nextEggs);
  }

  if (prev.needState !== next.needState) {
    if (next.needState === "paused") {
      push("paused", prev.needState ?? "needs", "paused");
    } else if (prev.needState === "paused" && next.needState === "needs") {
      push("resumed", "paused", "needs");
    } else if (prev.needState === "not_now" && next.needState === "needs") {
      push("resumed", "not_now", "needs");
    } else {
      push("need_changed", prev.needState ?? null, next.needState ?? null);
    }
  }

  if (
    prev.isRegular &&
    next.isRegular &&
    (prev.recurrenceFrequency !== next.recurrenceFrequency ||
      prev.customIntervalDays !== next.customIntervalDays)
  ) {
    push(
      "frequency_changed",
      prev.recurrenceFrequency ?? null,
      next.recurrenceFrequency ?? null
    );
  }

  if (prev.customerStatus !== next.customerStatus) {
    push(
      "status_changed",
      prev.customerStatus ?? "active",
      next.customerStatus ?? "active"
    );
  }

  return events;
}

export class SqliteEconomyRepository implements EconomyRepository {
  private driver: DatabaseDriver | null = null;
  private customDriver = false;

  constructor(driver?: DatabaseDriver) {
    if (driver) {
      this.driver = driver;
      this.customDriver = true;
    }
  }

  private async ensureDriver(): Promise<DatabaseDriver> {
    if (!this.driver) {
      this.driver = await ExpoSqliteDriver.open("flock.db");
      await runMigrations(this.driver);
    }
    return this.driver;
  }

  private resolveEggs(eggs: EggRepository, driver: DatabaseDriver): EggRepository {
    if (this.customDriver && eggs === eggRepository) {
      return new SqliteEggRepository(driver);
    }
    return eggs;
  }

  private mapBuyer(r: Record<string, unknown>): Buyer {
    return {
      id: String(r.id),
      name: String(r.name),
      phone: r.phone ? String(r.phone) : null,
      email: r.email ? String(r.email) : null,
      addressNote: r.address_note ? String(r.address_note) : null,
      preferredPackSize:
        r.preferred_pack_size !== null && r.preferred_pack_size !== undefined
          ? Number(r.preferred_pack_size)
          : null,
      notes: r.notes ? String(r.notes) : null,
      isRegular: Number(r.is_regular ?? 0) === 1,
      customerStatus: (r.customer_status
        ? String(r.customer_status)
        : "active") as CustomerStatus,
      needState: (r.need_state ? String(r.need_state) : "needs") as CustomerNeedState,
      usualQuantity:
        r.usual_quantity !== null && r.usual_quantity !== undefined
          ? Number(r.usual_quantity)
          : null,
      quantityUnit: (r.quantity_unit
        ? String(r.quantity_unit)
        : "dozen") as EggQuantityUnit,
      customUnitSize:
        r.custom_unit_size !== null && r.custom_unit_size !== undefined
          ? Number(r.custom_unit_size)
          : null,
      usualEggCount:
        r.usual_egg_count !== null && r.usual_egg_count !== undefined
          ? Number(r.usual_egg_count)
          : null,
      recurrenceFrequency: r.recurrence_frequency
        ? (String(r.recurrence_frequency) as RecurrenceFrequency)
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
      nextDeliveryDate: r.next_delivery_date ? String(r.next_delivery_date) : null,
      lastPurchaseAt: r.last_purchase_at ? String(r.last_purchase_at) : null,
      registeredAt: r.registered_at
        ? String(r.registered_at)
        : String(r.created_at).slice(0, 10),
      defaultPaymentMethod: r.default_payment_method
        ? (String(r.default_payment_method) as PaymentMethod)
        : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      deletedAt: r.deleted_at ? String(r.deleted_at) : null,
    };
  }

  private async insertHistoryEvents(
    driver: DatabaseDriver,
    events: BuyerHistoryEvent[]
  ): Promise<void> {
    for (const ev of events) {
      await driver.runAsync(
        `INSERT INTO buyer_history_events
         (id, buyer_id, event_type, previous_value, new_value, egg_quantity, amount_cents, sale_id, payment_id, notes, occurred_at, created_at)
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
  }

  async listBuyers(): Promise<Buyer[]> {
    const driver = await this.ensureDriver();
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      "SELECT * FROM buyers WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%' AND id != 'occasional' ORDER BY name ASC"
    );
    return rows.map((r) => this.mapBuyer(r));
  }

  async createBuyer(input: CreateBuyerInput): Promise<Buyer> {
    const name = input.name.trim();
    if (!name) throw new EconomyValidationError("ECON_BUYER_NAME_REQUIRED");
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const normalized = normalizeBuyerFields(input, {}, today);
    const buyer: Buyer = {
      id: generateId("buy"),
      ...normalized,
      name,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        `INSERT INTO buyers (
          id, name, phone, email, address_note, preferred_pack_size, notes,
          is_regular, customer_status, need_state, usual_quantity, quantity_unit,
          custom_unit_size, usual_egg_count, recurrence_frequency, custom_interval_days,
          preferred_day_of_week, agreed_pack_size, agreed_pack_price_cents,
          next_delivery_date, last_purchase_at, registered_at, default_payment_method, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          buyer.id,
          buyer.name,
          buyer.phone ?? null,
          buyer.email ?? null,
          buyer.addressNote ?? null,
          buyer.preferredPackSize ?? null,
          buyer.notes ?? null,
          buyer.isRegular ? 1 : 0,
          buyer.customerStatus ?? "active",
          buyer.needState ?? "needs",
          buyer.usualQuantity ?? null,
          buyer.quantityUnit ?? "dozen",
          buyer.customUnitSize ?? null,
          buyer.usualEggCount ?? null,
          buyer.recurrenceFrequency ?? null,
          buyer.customIntervalDays ?? null,
          buyer.preferredDayOfWeek ?? null,
          buyer.agreedPackSize ?? null,
          buyer.agreedPackPriceCents ?? null,
          buyer.nextDeliveryDate ?? null,
          buyer.lastPurchaseAt ?? null,
          buyer.registeredAt ?? today,
          buyer.defaultPaymentMethod ?? null,
          buyer.createdAt,
          buyer.updatedAt,
        ]
      );

      if (buyer.isRegular) {
        await this.insertHistoryEvents(driver, [
          {
            id: generateId("bev"),
            buyerId: buyer.id,
            eventType: "registered",
            newValue: String(getBuyerUsualEggCount(buyer) || 0),
            eggQuantity: getBuyerUsualEggCount(buyer) || null,
            occurredAt: buyer.registeredAt ?? today,
            createdAt: now,
          },
        ]);
      }
    });
    return buyer;
  }

  async updateBuyer(id: EntityId, input: Partial<CreateBuyerInput>): Promise<Buyer> {
    const driver = await this.ensureDriver();
    const row = await driver.getFirstAsync<Record<string, unknown>>(
      "SELECT * FROM buyers WHERE id = ? AND deleted_at IS NULL",
      [id]
    );
    if (!row) throw new EconomyValidationError("NOT_FOUND");
    const current = this.mapBuyer(row);
    const name = input.name !== undefined ? input.name.trim() : current.name;
    if (!name) throw new EconomyValidationError("ECON_BUYER_NAME_REQUIRED");

    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const normalized = normalizeBuyerFields(input, current, today);
    const updated: Buyer = {
      ...current,
      ...normalized,
      name,
      updatedAt: now,
    };

    const auditEvents = buildBuyerAuditEvents(current, updated, today, now);

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        `UPDATE buyers SET
          name = ?, phone = ?, email = ?, address_note = ?, preferred_pack_size = ?, notes = ?,
          is_regular = ?, customer_status = ?, need_state = ?, usual_quantity = ?, quantity_unit = ?,
          custom_unit_size = ?, usual_egg_count = ?, recurrence_frequency = ?, custom_interval_days = ?,
          preferred_day_of_week = ?, agreed_pack_size = ?, agreed_pack_price_cents = ?,
          next_delivery_date = ?, last_purchase_at = ?, registered_at = ?, default_payment_method = ?, updated_at = ?
         WHERE id = ?`,
        [
          updated.name,
          updated.phone ?? null,
          updated.email ?? null,
          updated.addressNote ?? null,
          updated.preferredPackSize ?? null,
          updated.notes ?? null,
          updated.isRegular ? 1 : 0,
          updated.customerStatus ?? "active",
          updated.needState ?? "needs",
          updated.usualQuantity ?? null,
          updated.quantityUnit ?? "dozen",
          updated.customUnitSize ?? null,
          updated.usualEggCount ?? null,
          updated.recurrenceFrequency ?? null,
          updated.customIntervalDays ?? null,
          updated.preferredDayOfWeek ?? null,
          updated.agreedPackSize ?? null,
          updated.agreedPackPriceCents ?? null,
          updated.nextDeliveryDate ?? null,
          updated.lastPurchaseAt ?? null,
          updated.registeredAt ?? today,
          updated.defaultPaymentMethod ?? null,
          updated.updatedAt,
          id,
        ]
      );
      if (auditEvents.length > 0) {
        await this.insertHistoryEvents(driver, auditEvents);
      }
    });
    return updated;
  }

  async deleteBuyer(id: EntityId): Promise<void> {
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        "UPDATE buyers SET deleted_at = ?, updated_at = ? WHERE id = ?",
        [now, now, id]
      );
      await driver.runAsync(
        "UPDATE delivery_plans SET deleted_at = ?, updated_at = ? WHERE buyer_id = ? AND deleted_at IS NULL",
        [now, now, id]
      );
    });
  }

  private mapSale(r: Record<string, unknown>): Sale {
    return {
      id: String(r.id),
      buyerId: r.buyer_id ? String(r.buyer_id) : null,
      orderId: r.order_id ? String(r.order_id) : null,
      deliveryPlanId: r.delivery_plan_id ? String(r.delivery_plan_id) : null,
      isRecurringDelivery: Number(r.is_recurring_delivery ?? 0) === 1,
      soldAt: String(r.sold_at),
      eggQuantity: Number(r.egg_quantity),
      unitPackSize: Number(r.unit_pack_size),
      unitPackPriceCents: Number(r.unit_pack_price_cents),
      totalCents: Number(r.total_cents),
      paidCents: Number(r.paid_cents),
      paymentStatus: String(r.payment_status) as PaymentStatus,
      isCancelled: Number(r.is_cancelled ?? 0) === 1,
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      deletedAt: r.deleted_at ? String(r.deleted_at) : null,
    };
  }

  async listSales(): Promise<Sale[]> {
    const driver = await this.ensureDriver();
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      "SELECT * FROM sales WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%' ORDER BY sold_at DESC, created_at DESC"
    );
    return rows.map((r) => this.mapSale(r));
  }

  async createSale(
    input: CreateSaleInput,
    eggs: EggRepository = eggRepository
  ): Promise<Sale> {
    const qty = Math.floor(input.eggQuantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new EconomyValidationError("ECON_QUANTITY_INVALID");
    }
    const soldAt = input.soldAt.trim();
    if (!soldAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const packSize = Math.max(1, Math.floor(input.unitPackSize));
    const packPriceCents = Math.max(0, Math.round(input.unitPackPriceCents));
    const totalCents =
      input.totalCents !== undefined
        ? Math.max(0, Math.round(input.totalCents))
        : calculateEggTotalCents(qty, packSize, packPriceCents);
    const paidCents = Math.max(0, Math.round(input.initialPaidCents ?? 0));
    if (paidCents > totalCents) {
      throw new EconomyValidationError("ECON_PAYMENT_EXCEEDS_DEBT");
    }

    const driver = await this.ensureDriver();
    const resolvedEggs = this.resolveEggs(eggs, driver);
    const saleId = generateId("sale");
    try {
      await resolvedEggs.recordMovement({
        movementType: "sale",
        quantity: qty,
        occurredAt: soldAt,
        referenceType: "sale",
        referenceId: saleId,
        notes: input.notes ?? null,
      });
    } catch (err) {
      if (err instanceof EggValidationError && err.code === "EGG_INSUFFICIENT_STOCK") {
        throw new EconomyValidationError("ECON_INSUFFICIENT_EGG_STOCK");
      }
      throw err;
    }

    const now = new Date().toISOString();
    const sale: Sale = {
      id: saleId,
      buyerId: input.buyerId ?? null,
      orderId: input.orderId ?? null,
      deliveryPlanId: input.deliveryPlanId ?? null,
      isRecurringDelivery: Boolean(input.isRecurringDelivery),
      soldAt,
      eggQuantity: qty,
      unitPackSize: packSize,
      unitPackPriceCents: packPriceCents,
      totalCents,
      paidCents,
      paymentStatus: resolvePaymentStatus(paidCents, totalCents),
      isCancelled: false,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        `INSERT INTO sales
         (id, buyer_id, order_id, delivery_plan_id, is_recurring_delivery, sold_at, egg_quantity, unit_pack_size, unit_pack_price_cents, total_cents, paid_cents, payment_status, is_cancelled, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
        [
          sale.id,
          sale.buyerId ?? null,
          sale.orderId ?? null,
          sale.deliveryPlanId ?? null,
          sale.isRecurringDelivery ? 1 : 0,
          sale.soldAt,
          sale.eggQuantity,
          sale.unitPackSize,
          sale.unitPackPriceCents,
          sale.totalCents,
          sale.paidCents,
          sale.paymentStatus,
          sale.notes ?? null,
          sale.createdAt,
          sale.updatedAt,
        ]
      );
      if (paidCents > 0) {
        await driver.runAsync(
          `INSERT INTO payments (id, buyer_id, sale_id, order_id, amount_cents, paid_at, method, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            generateId("pay"),
            sale.buyerId ?? null,
            sale.id,
            sale.orderId ?? null,
            paidCents,
            soldAt,
            input.paymentMethod ?? "cash",
            sale.notes ?? null,
            now,
            now,
          ]
        );
      }
      if (sale.buyerId) {
        await driver.runAsync(
          `UPDATE buyers SET last_purchase_at = CASE WHEN last_purchase_at IS NULL OR last_purchase_at < ? THEN ? ELSE last_purchase_at END, updated_at = ? WHERE id = ?`,
          [soldAt, soldAt, now, sale.buyerId]
        );
      }
    });

    return sale;
  }

  async registerRecurringDelivery(
    input: RegisterRecurringDeliveryInput,
    eggs: EggRepository = eggRepository
  ): Promise<{ sale: Sale; plan: DeliveryPlanEntry; buyer: Buyer }> {
    const driver = await this.ensureDriver();
    const buyerRow = await driver.getFirstAsync<Record<string, unknown>>(
      "SELECT * FROM buyers WHERE id = ? AND deleted_at IS NULL",
      [input.buyerId]
    );
    if (!buyerRow) throw new EconomyValidationError("NOT_FOUND");
    const buyer = this.mapBuyer(buyerRow);

    const scheduledDate = input.scheduledDate?.trim() || input.soldAt.trim();
    if (!scheduledDate || !input.soldAt.trim()) {
      throw new EconomyValidationError("ECON_DATE_REQUIRED");
    }

    const existingPlanRow = input.planId
      ? await driver.getFirstAsync<Record<string, unknown>>(
          "SELECT * FROM delivery_plans WHERE id = ? AND deleted_at IS NULL",
          [input.planId]
        )
      : await driver.getFirstAsync<Record<string, unknown>>(
          "SELECT * FROM delivery_plans WHERE buyer_id = ? AND scheduled_date = ? AND deleted_at IS NULL",
          [buyer.id, scheduledDate]
        );

    if (existingPlanRow?.sale_id) {
      const existingSale = await driver.getFirstAsync<Record<string, unknown>>(
        "SELECT id, is_cancelled FROM sales WHERE id = ? AND deleted_at IS NULL",
        [String(existingPlanRow.sale_id)]
      );
      if (existingSale && Number(existingSale.is_cancelled ?? 0) === 0) {
        throw new EconomyValidationError("ECON_DUPLICATE_DELIVERY");
      }
    }

    const now = new Date().toISOString();
    const planId = existingPlanRow ? String(existingPlanRow.id) : generateId("plan");
    const plannedEggs = existingPlanRow
      ? Number(existingPlanRow.planned_eggs)
      : getBuyerUsualEggCount(buyer) || Math.floor(input.eggQuantity);

    const sale = await this.createSale(
      {
        buyerId: buyer.id,
        deliveryPlanId: planId,
        isRecurringDelivery: true,
        soldAt: input.soldAt,
        eggQuantity: input.eggQuantity,
        unitPackSize: input.unitPackSize,
        unitPackPriceCents: input.unitPackPriceCents,
        totalCents: input.totalCents,
        initialPaidCents: input.initialPaidCents,
        paymentMethod: input.paymentMethod,
        notes: input.notes ?? null,
      },
      eggs
    );

    const plan: DeliveryPlanEntry = {
      id: planId,
      buyerId: buyer.id,
      scheduledDate,
      plannedEggs,
      prepStatus: "delivered",
      saleId: sale.id,
      notes: input.notes?.trim() || null,
      createdAt: existingPlanRow ? String(existingPlanRow.created_at) : now,
      updatedAt: now,
      deletedAt: null,
    };

    const nextDate =
      input.advanceNextDelivery !== false && buyer.recurrenceFrequency
        ? advanceRecurringDate(
            scheduledDate,
            buyer.recurrenceFrequency,
            buyer.customIntervalDays,
            buyer.preferredDayOfWeek
          )
        : buyer.nextDeliveryDate ?? null;

    const nextLastPurchase =
      !buyer.lastPurchaseAt || sale.soldAt > buyer.lastPurchaseAt
        ? sale.soldAt
        : buyer.lastPurchaseAt;

    await driver.withTransactionAsync(async () => {
      if (existingPlanRow) {
        await driver.runAsync(
          `UPDATE delivery_plans SET prep_status = 'delivered', sale_id = ?, notes = COALESCE(?, notes), updated_at = ? WHERE id = ?`,
          [sale.id, plan.notes ?? null, now, plan.id]
        );
      } else {
        await driver.runAsync(
          `INSERT INTO delivery_plans (id, buyer_id, scheduled_date, planned_eggs, prep_status, sale_id, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'delivered', ?, ?, ?, ?)`,
          [
            plan.id,
            plan.buyerId,
            plan.scheduledDate,
            plan.plannedEggs,
            sale.id,
            plan.notes ?? null,
            now,
            now,
          ]
        );
      }

      await driver.runAsync(
        `UPDATE buyers SET next_delivery_date = ?, last_purchase_at = ?, updated_at = ? WHERE id = ?`,
        [nextDate, nextLastPurchase, now, buyer.id]
      );

      await this.insertHistoryEvents(driver, [
        {
          id: generateId("bev"),
          buyerId: buyer.id,
          eventType: "delivery",
          eggQuantity: sale.eggQuantity,
          amountCents: sale.totalCents,
          saleId: sale.id,
          notes: sale.notes ?? null,
          occurredAt: sale.soldAt,
          createdAt: now,
        },
      ]);
    });

    const updatedBuyer: Buyer = {
      ...buyer,
      nextDeliveryDate: nextDate,
      lastPurchaseAt: nextLastPurchase,
      updatedAt: now,
    };

    return { sale, plan, buyer: updatedBuyer };
  }

  async correctDeliverySale(
    saleId: EntityId,
    input: CorrectDeliveryInput,
    eggs: EggRepository = eggRepository
  ): Promise<Sale> {
    const driver = await this.ensureDriver();
    const row = await driver.getFirstAsync<Record<string, unknown>>(
      "SELECT * FROM sales WHERE id = ? AND deleted_at IS NULL",
      [saleId]
    );
    if (!row) throw new EconomyValidationError("NOT_FOUND");
    const current = this.mapSale(row);
    if (current.isCancelled) throw new EconomyValidationError("ECON_SALE_CANCELLED");

    const nextQty =
      input.eggQuantity !== undefined
        ? Math.floor(input.eggQuantity)
        : current.eggQuantity;
    if (!Number.isFinite(nextQty) || nextQty <= 0) {
      throw new EconomyValidationError("ECON_QUANTITY_INVALID");
    }
    const nextSoldAt =
      input.soldAt !== undefined ? input.soldAt.trim() : current.soldAt;
    if (!nextSoldAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const nextPackSize =
      input.unitPackSize !== undefined
        ? Math.max(1, Math.floor(input.unitPackSize))
        : current.unitPackSize;
    const nextPackPrice =
      input.unitPackPriceCents !== undefined
        ? Math.max(0, Math.round(input.unitPackPriceCents))
        : current.unitPackPriceCents;
    const nextTotal =
      input.totalCents !== undefined
        ? Math.max(0, Math.round(input.totalCents))
        : input.eggQuantity !== undefined ||
            input.unitPackSize !== undefined ||
            input.unitPackPriceCents !== undefined
          ? calculateEggTotalCents(nextQty, nextPackSize, nextPackPrice)
          : current.totalCents;

    if (current.paidCents > nextTotal) {
      throw new EconomyValidationError("ECON_PAYMENT_EXCEEDS_DEBT");
    }

    const resolvedEggs = this.resolveEggs(eggs, driver);
    if (nextQty !== current.eggQuantity || nextSoldAt !== current.soldAt) {
      const movements = await resolvedEggs.listMovements(false);
      const linked = movements.find(
        (m) => m.referenceType === "sale" && m.referenceId === saleId
      );
      if (nextQty > current.eggQuantity) {
        const stock = await resolvedEggs.getStockSummary(false);
        if (nextQty - current.eggQuantity > stock.available) {
          throw new EconomyValidationError("ECON_INSUFFICIENT_EGG_STOCK");
        }
      }
      if (linked) {
        await resolvedEggs.deleteMovement(linked.id);
      }
      await resolvedEggs.recordMovement({
        movementType: "sale",
        quantity: nextQty,
        occurredAt: nextSoldAt,
        referenceType: "sale",
        referenceId: saleId,
        notes: input.notes !== undefined ? input.notes : current.notes ?? null,
      });
    }

    const now = new Date().toISOString();
    const nextStatus = resolvePaymentStatus(current.paidCents, nextTotal);
    const nextNotes =
      input.notes !== undefined ? input.notes?.trim() || null : current.notes ?? null;

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        `UPDATE sales SET sold_at = ?, egg_quantity = ?, unit_pack_size = ?, unit_pack_price_cents = ?, total_cents = ?, payment_status = ?, notes = ?, updated_at = ? WHERE id = ?`,
        [
          nextSoldAt,
          nextQty,
          nextPackSize,
          nextPackPrice,
          nextTotal,
          nextStatus,
          nextNotes,
          now,
          saleId,
        ]
      );
      if (current.orderId) {
        await driver.runAsync(
          `UPDATE orders SET delivered_egg_quantity = ?, delivered_at = ?, agreed_total_cents = ?, updated_at = ? WHERE id = ? AND sale_id = ?`,
          [nextQty, nextSoldAt, nextTotal, now, current.orderId, saleId]
        );
      }
      if (current.buyerId) {
        await this.insertHistoryEvents(driver, [
          {
            id: generateId("bev"),
            buyerId: current.buyerId,
            eventType: "delivery_updated",
            previousValue: `${current.eggQuantity}|${current.totalCents}`,
            newValue: `${nextQty}|${nextTotal}`,
            eggQuantity: nextQty,
            amountCents: nextTotal,
            saleId,
            notes: nextNotes,
            occurredAt: nextSoldAt,
            createdAt: now,
          },
        ]);
      }
    });

    return {
      ...current,
      soldAt: nextSoldAt,
      eggQuantity: nextQty,
      unitPackSize: nextPackSize,
      unitPackPriceCents: nextPackPrice,
      totalCents: nextTotal,
      paymentStatus: nextStatus,
      notes: nextNotes,
      updatedAt: now,
    };
  }

  async cancelSale(
    saleId: EntityId,
    eggs: EggRepository = eggRepository
  ): Promise<void> {
    const driver = await this.ensureDriver();
    const row = await driver.getFirstAsync<Record<string, unknown>>(
      "SELECT * FROM sales WHERE id = ? AND deleted_at IS NULL",
      [saleId]
    );
    if (!row) return;
    const sale = this.mapSale(row);
    if (sale.isCancelled) return;

    const resolvedEggs = this.resolveEggs(eggs, driver);
    const movements = await resolvedEggs.listMovements(false);
    const linked = movements.find(
      (m) => m.referenceType === "sale" && m.referenceId === saleId
    );
    if (linked) {
      await resolvedEggs.deleteMovement(linked.id);
    }

    const now = new Date().toISOString();
    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        "UPDATE sales SET is_cancelled = 1, paid_cents = 0, payment_status = 'pending', updated_at = ? WHERE id = ?",
        [now, saleId]
      );
      await driver.runAsync(
        "UPDATE payments SET deleted_at = ?, updated_at = ? WHERE sale_id = ?",
        [now, now, saleId]
      );
      if (sale.deliveryPlanId) {
        await driver.runAsync(
          "UPDATE delivery_plans SET prep_status = 'pending', sale_id = NULL, updated_at = ? WHERE id = ? AND sale_id = ?",
          [now, sale.deliveryPlanId, saleId]
        );
      } else {
        await driver.runAsync(
          "UPDATE delivery_plans SET prep_status = 'pending', sale_id = NULL, updated_at = ? WHERE sale_id = ?",
          [now, saleId]
        );
      }
      if (sale.orderId) {
        await driver.runAsync(
          "UPDATE orders SET status = 'pending', sale_id = NULL, delivered_egg_quantity = NULL, delivered_at = NULL, updated_at = ? WHERE id = ? AND sale_id = ?",
          [now, sale.orderId, saleId]
        );
      } else {
        await driver.runAsync(
          "UPDATE orders SET status = 'pending', sale_id = NULL, delivered_egg_quantity = NULL, delivered_at = NULL, updated_at = ? WHERE sale_id = ?",
          [now, saleId]
        );
      }
      if (sale.buyerId) {
        const latestRow = await driver.getFirstAsync<{ latest: string | null }>(
          "SELECT MAX(sold_at) as latest FROM sales WHERE buyer_id = ? AND deleted_at IS NULL AND is_cancelled = 0",
          [sale.buyerId]
        );
        await driver.runAsync(
          "UPDATE buyers SET last_purchase_at = ?, updated_at = ? WHERE id = ?",
          [latestRow?.latest ?? null, now, sale.buyerId]
        );
        await this.insertHistoryEvents(driver, [
          {
            id: generateId("bev"),
            buyerId: sale.buyerId,
            eventType: "delivery_cancelled",
            eggQuantity: sale.eggQuantity,
            amountCents: sale.totalCents,
            saleId: sale.id,
            occurredAt: now.slice(0, 10),
            createdAt: now,
          },
        ]);
      }
    });
  }

  private mapOrder(r: Record<string, unknown>): Order {
    return {
      id: String(r.id),
      buyerId: String(r.buyer_id),
      buyerNameNote: r.buyer_name_note ? String(r.buyer_name_note) : null,
      orderDate: String(r.order_date),
      dueDate: r.due_date ? String(r.due_date) : null,
      dueTime: r.due_time ? String(r.due_time) : null,
      eggQuantity: Number(r.egg_quantity),
      agreedTotalCents: Number(r.agreed_total_cents),
      deliveredEggQuantity:
        r.delivered_egg_quantity !== null && r.delivered_egg_quantity !== undefined
          ? Number(r.delivered_egg_quantity)
          : null,
      deliveredAt: r.delivered_at ? String(r.delivered_at) : null,
      saleId: r.sale_id ? String(r.sale_id) : null,
      status: String(r.status) as OrderStatus,
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      deletedAt: r.deleted_at ? String(r.deleted_at) : null,
    };
  }

  async listOrders(): Promise<Order[]> {
    const driver = await this.ensureDriver();
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      "SELECT * FROM orders WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%' ORDER BY order_date DESC, created_at DESC"
    );
    return rows.map((r) => this.mapOrder(r));
  }

  async createOrder(
    input: CreateOrderInput,
    _eggs: EggRepository = eggRepository
  ): Promise<Order> {
    const qty = Math.floor(input.eggQuantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new EconomyValidationError("ECON_QUANTITY_INVALID");
    }
    const orderDate = input.orderDate.trim();
    if (!orderDate) throw new EconomyValidationError("ECON_DATE_REQUIRED");
    const total = Math.max(0, Math.round(input.agreedTotalCents));

    const driver = await this.ensureDriver();
    const orderId = generateId("ord");
    const now = new Date().toISOString();
    const order: Order = {
      id: orderId,
      buyerId: input.buyerId || "occasional",
      buyerNameNote: input.buyerNameNote?.trim() || null,
      orderDate,
      dueDate: input.dueDate?.trim() || null,
      dueTime: input.dueTime?.trim() || null,
      eggQuantity: qty,
      agreedTotalCents: total,
      deliveredEggQuantity: null,
      deliveredAt: null,
      saleId: null,
      status: "pending",
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    const buyerIdForDb = input.buyerId ? input.buyerId : order.buyerId;
    if (!input.buyerId) {
      await driver.runAsync(
        `INSERT OR IGNORE INTO buyers (id, name, created_at, updated_at)
         VALUES ('occasional', 'Cliente ocasional', ?, ?)`,
        [now, now]
      );
    }

    await driver.runAsync(
      `INSERT INTO orders
       (id, buyer_id, buyer_name_note, order_date, due_date, due_time, egg_quantity, agreed_total_cents, status, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
      [
        order.id,
        buyerIdForDb,
        order.buyerNameNote ?? null,
        order.orderDate,
        order.dueDate ?? null,
        order.dueTime ?? null,
        order.eggQuantity,
        order.agreedTotalCents,
        order.notes ?? null,
        order.createdAt,
        order.updatedAt,
      ]
    );

    return order;
  }

  async deliverOrder(
    input: DeliverOrderInput,
    eggs: EggRepository = eggRepository
  ): Promise<{ order: Order; sale: Sale }> {
    const driver = await this.ensureDriver();
    const orderRow = await driver.getFirstAsync<Record<string, unknown>>(
      "SELECT * FROM orders WHERE id = ? AND deleted_at IS NULL",
      [input.orderId]
    );
    if (!orderRow) throw new EconomyValidationError("NOT_FOUND");
    const current = this.mapOrder(orderRow);
    if (current.status === "cancelled") {
      throw new EconomyValidationError("ECON_ORDER_FINALIZED");
    }
    if (current.status === "delivered") {
      throw new EconomyValidationError("ECON_DUPLICATE_DELIVERY");
    }
    if (current.saleId) {
      const existingSale = await driver.getFirstAsync<Record<string, unknown>>(
        "SELECT id, is_cancelled FROM sales WHERE id = ? AND deleted_at IS NULL",
        [current.saleId]
      );
      if (existingSale && Number(existingSale.is_cancelled ?? 0) === 0) {
        throw new EconomyValidationError("ECON_DUPLICATE_DELIVERY");
      }
    }

    const deliveredQty =
      input.deliveredEggQuantity !== undefined
        ? Math.floor(input.deliveredEggQuantity)
        : current.eggQuantity;
    if (!Number.isFinite(deliveredQty) || deliveredQty <= 0) {
      throw new EconomyValidationError("ECON_QUANTITY_INVALID");
    }

    const soldAt = (input.soldAt ?? new Date().toISOString().slice(0, 10)).trim();
    if (!soldAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const agreedTotal =
      input.totalCents !== undefined
        ? Math.max(0, Math.round(input.totalCents))
        : deliveredQty !== current.eggQuantity && current.eggQuantity > 0
          ? Math.max(0, Math.round((deliveredQty / current.eggQuantity) * current.agreedTotalCents))
          : current.agreedTotalCents;

    let buyerDefaultMethod: PaymentMethod = "cash";
    const realBuyerId = current.buyerId === "occasional" ? null : current.buyerId;
    if (realBuyerId) {
      const buyerRow = await driver.getFirstAsync<Record<string, unknown>>(
        "SELECT * FROM buyers WHERE id = ? AND deleted_at IS NULL",
        [realBuyerId]
      );
      if (buyerRow) {
        buyerDefaultMethod =
          (this.mapBuyer(buyerRow).defaultPaymentMethod ?? "cash") as PaymentMethod;
      }
    }

    // Remove any legacy reservation movement before deducting sale stock
    const resolvedEggs = this.resolveEggs(eggs, driver);
    const movements = await resolvedEggs.listMovements(false);
    const reservation = movements.find(
      (m) =>
        m.referenceType === "order" &&
        m.referenceId === current.id &&
        m.movementType === "reservation"
    );
    if (reservation) {
      await resolvedEggs.deleteMovement(reservation.id);
    }

    const deliveryNotes =
      input.notes !== undefined
        ? input.notes?.trim() || null
        : current.notes ?? current.buyerNameNote ?? null;

    const sale = await this.createSale(
      {
        buyerId: realBuyerId,
        orderId: current.id,
        soldAt,
        eggQuantity: deliveredQty,
        unitPackSize: deliveredQty,
        unitPackPriceCents: agreedTotal,
        totalCents: agreedTotal,
        initialPaidCents: input.paidCents ?? 0,
        paymentMethod: input.paymentMethod ?? buyerDefaultMethod,
        notes: deliveryNotes,
      },
      eggs
    );

    const now = new Date().toISOString();
    await driver.runAsync(
      `UPDATE orders SET status = 'delivered', delivered_egg_quantity = ?, delivered_at = ?, sale_id = ?, agreed_total_cents = ?, updated_at = ? WHERE id = ?`,
      [deliveredQty, soldAt, sale.id, agreedTotal, now, current.id]
    );

    const updatedOrder: Order = {
      ...current,
      status: "delivered",
      deliveredEggQuantity: deliveredQty,
      deliveredAt: soldAt,
      saleId: sale.id,
      agreedTotalCents: agreedTotal,
      updatedAt: now,
    };

    return { order: updatedOrder, sale };
  }

  async updateOrderStatus(
    orderId: EntityId,
    nextStatus: OrderStatus,
    eggs: EggRepository = eggRepository,
    deliveryPayment?: { paidCents: number; method: PaymentMethod }
  ): Promise<Order> {
    if (nextStatus === "delivered") {
      const { order } = await this.deliverOrder(
        {
          orderId,
          paidCents: deliveryPayment?.paidCents ?? 0,
          paymentMethod: deliveryPayment?.method,
        },
        eggs
      );
      return order;
    }

    const orders = await this.listOrders();
    const current = orders.find((o) => o.id === orderId);
    if (!current) throw new EconomyValidationError("NOT_FOUND");
    if (current.status === "delivered" || current.status === "cancelled") {
      throw new EconomyValidationError("ECON_ORDER_FINALIZED");
    }

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();

    const resolvedEggs = this.resolveEggs(eggs, driver);
    if (nextStatus === "cancelled") {
      const movements = await resolvedEggs.listMovements(false);
      const reservation = movements.find(
        (m) =>
          m.referenceType === "order" &&
          m.referenceId === orderId &&
          m.movementType === "reservation"
      );
      if (reservation) {
        await resolvedEggs.deleteMovement(reservation.id);
      }
    }

    await driver.runAsync(
      "UPDATE orders SET status = ?, updated_at = ? WHERE id = ?",
      [nextStatus, now, orderId]
    );

    return { ...current, status: nextStatus, updatedAt: now };
  }

  async listPayments(saleId?: EntityId): Promise<Payment[]> {
    const driver = await this.ensureDriver();
    const sql = saleId
      ? "SELECT * FROM payments WHERE deleted_at IS NULL AND sale_id = ? ORDER BY paid_at DESC, created_at DESC"
      : "SELECT * FROM payments WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%' ORDER BY paid_at DESC, created_at DESC";
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      sql,
      saleId ? [saleId] : []
    );
    return rows.map((r) => ({
      id: String(r.id),
      buyerId: r.buyer_id ? String(r.buyer_id) : null,
      saleId: r.sale_id ? String(r.sale_id) : null,
      orderId: r.order_id ? String(r.order_id) : null,
      amountCents: Number(r.amount_cents),
      paidAt: String(r.paid_at),
      method: String(r.method) as PaymentMethod,
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      deletedAt: r.deleted_at ? String(r.deleted_at) : null,
    }));
  }

  async recordPayment(input: RecordPaymentInput): Promise<Payment> {
    const amountCents = Math.round(input.amountCents);
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      throw new EconomyValidationError("ECON_AMOUNT_INVALID");
    }
    const paidAt = input.paidAt.trim();
    if (!paidAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const sales = await this.listSales();
    const sale = sales.find((s) => s.id === input.saleId);
    if (!sale) throw new EconomyValidationError("NOT_FOUND");
    if (sale.isCancelled) throw new EconomyValidationError("ECON_SALE_CANCELLED");

    const remaining = Math.max(0, sale.totalCents - sale.paidCents);
    if (amountCents > remaining) {
      throw new EconomyValidationError("ECON_PAYMENT_EXCEEDS_DEBT");
    }

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const payment: Payment = {
      id: generateId("pay"),
      buyerId: sale.buyerId ?? null,
      saleId: sale.id,
      orderId: sale.orderId ?? null,
      amountCents,
      paidAt,
      method: input.method,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    const nextPaid = sale.paidCents + amountCents;
    const nextStatus = resolvePaymentStatus(nextPaid, sale.totalCents);

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        `INSERT INTO payments (id, buyer_id, sale_id, order_id, amount_cents, paid_at, method, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          payment.id,
          payment.buyerId ?? null,
          payment.saleId ?? null,
          payment.orderId ?? null,
          payment.amountCents,
          payment.paidAt,
          payment.method,
          payment.notes ?? null,
          payment.createdAt,
          payment.updatedAt,
        ]
      );
      await driver.runAsync(
        "UPDATE sales SET paid_cents = ?, payment_status = ?, updated_at = ? WHERE id = ?",
        [nextPaid, nextStatus, now, sale.id]
      );
    });

    return payment;
  }

  async recordMultiSalePayment(
    input: RecordMultiSalePaymentInput
  ): Promise<{ payments: Payment[]; updatedSales: Sale[] }> {
    const totalAmountCents = Math.round(input.totalAmountCents);
    if (!Number.isFinite(totalAmountCents) || totalAmountCents <= 0) {
      throw new EconomyValidationError("ECON_AMOUNT_INVALID");
    }
    const paidAt = input.paidAt.trim();
    if (!paidAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const allSales = await this.listSales();
    const targetSaleIdSet =
      input.saleIds && input.saleIds.length > 0 ? new Set(input.saleIds) : null;

    const candidateSales = allSales
      .filter(
        (s) =>
          !s.deletedAt &&
          !s.isCancelled &&
          s.buyerId === input.buyerId &&
          s.totalCents - s.paidCents > 0 &&
          (!targetSaleIdSet || targetSaleIdSet.has(s.id))
      )
      .sort((a, b) => {
        if (a.soldAt !== b.soldAt) return a.soldAt.localeCompare(b.soldAt);
        return a.createdAt.localeCompare(b.createdAt);
      });

    const totalRemainingDebt = candidateSales.reduce(
      (acc, s) => acc + Math.max(0, s.totalCents - s.paidCents),
      0
    );
    if (totalAmountCents > totalRemainingDebt) {
      throw new EconomyValidationError("ECON_PAYMENT_EXCEEDS_DEBT");
    }

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const payments: Payment[] = [];
    const updatedSales: Sale[] = [];
    let unallocated = totalAmountCents;

    await driver.withTransactionAsync(async () => {
      for (const sale of candidateSales) {
        if (unallocated <= 0) break;
        const saleRemaining = Math.max(0, sale.totalCents - sale.paidCents);
        const applied = Math.min(saleRemaining, unallocated);
        if (applied <= 0) continue;

        const payment: Payment = {
          id: generateId("pay"),
          buyerId: input.buyerId,
          saleId: sale.id,
          orderId: sale.orderId ?? null,
          amountCents: applied,
          paidAt,
          method: input.method,
          notes: input.notes?.trim() || null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
        const nextPaid = sale.paidCents + applied;
        const nextStatus = resolvePaymentStatus(nextPaid, sale.totalCents);

        await driver.runAsync(
          `INSERT INTO payments (id, buyer_id, sale_id, order_id, amount_cents, paid_at, method, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            payment.id,
            payment.buyerId ?? null,
            payment.saleId ?? null,
            payment.orderId ?? null,
            payment.amountCents,
            payment.paidAt,
            payment.method,
            payment.notes ?? null,
            payment.createdAt,
            payment.updatedAt,
          ]
        );
        await driver.runAsync(
          "UPDATE sales SET paid_cents = ?, payment_status = ?, updated_at = ? WHERE id = ?",
          [nextPaid, nextStatus, now, sale.id]
        );

        payments.push(payment);
        updatedSales.push({
          ...sale,
          paidCents: nextPaid,
          paymentStatus: nextStatus,
          updatedAt: now,
        });
        unallocated -= applied;
      }
    });

    return { payments, updatedSales };
  }

  async deletePayment(paymentId: EntityId): Promise<void> {
    const payments = await this.listPayments();
    const payment = payments.find((p) => p.id === paymentId);
    if (!payment || !payment.saleId) return;

    const sales = await this.listSales();
    const sale = sales.find((s) => s.id === payment.saleId);
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();

    await driver.withTransactionAsync(async () => {
      await driver.runAsync(
        "UPDATE payments SET deleted_at = ?, updated_at = ? WHERE id = ?",
        [now, now, paymentId]
      );
      if (sale) {
        const nextPaid = Math.max(0, sale.paidCents - payment.amountCents);
        const nextStatus = resolvePaymentStatus(nextPaid, sale.totalCents);
        await driver.runAsync(
          "UPDATE sales SET paid_cents = ?, payment_status = ?, updated_at = ? WHERE id = ?",
          [nextPaid, nextStatus, now, sale.id]
        );
      }
    });
  }

  async listDeliveryPlans(
    startDate?: string,
    endDate?: string
  ): Promise<DeliveryPlanEntry[]> {
    const driver = await this.ensureDriver();
    const conditions = ["deleted_at IS NULL"];
    const params: string[] = [];
    if (startDate) {
      conditions.push("scheduled_date >= ?");
      params.push(startDate);
    }
    if (endDate) {
      conditions.push("scheduled_date <= ?");
      params.push(endDate);
    }
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      `SELECT * FROM delivery_plans WHERE ${conditions.join(" AND ")} ORDER BY scheduled_date ASC`,
      params
    );
    return rows.map((r) => ({
      id: String(r.id),
      buyerId: String(r.buyer_id),
      scheduledDate: String(r.scheduled_date),
      plannedEggs: Number(r.planned_eggs),
      prepStatus: String(r.prep_status) as DeliveryPrepStatus,
      saleId: r.sale_id ? String(r.sale_id) : null,
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      deletedAt: r.deleted_at ? String(r.deleted_at) : null,
    }));
  }

  async setDeliveryPlanPrepStatus(
    input: SetDeliveryPrepInput
  ): Promise<DeliveryPlanEntry> {
    const driver = await this.ensureDriver();
    const buyerRow = await driver.getFirstAsync<Record<string, unknown>>(
      "SELECT * FROM buyers WHERE id = ? AND deleted_at IS NULL",
      [input.buyerId]
    );
    if (!buyerRow) throw new EconomyValidationError("NOT_FOUND");
    const buyer = this.mapBuyer(buyerRow);
    const scheduledDate = input.scheduledDate.trim();
    if (!scheduledDate) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const now = new Date().toISOString();
    const existing = await driver.getFirstAsync<Record<string, unknown>>(
      "SELECT * FROM delivery_plans WHERE buyer_id = ? AND scheduled_date = ? AND deleted_at IS NULL",
      [input.buyerId, scheduledDate]
    );

    const plannedEggs =
      input.plannedEggs !== undefined
        ? Math.max(0, Math.floor(input.plannedEggs))
        : existing
          ? Number(existing.planned_eggs)
          : getBuyerUsualEggCount(buyer);

    if (existing) {
      await driver.runAsync(
        `UPDATE delivery_plans SET prep_status = ?, planned_eggs = ?, notes = COALESCE(?, notes), updated_at = ? WHERE id = ?`,
        [input.prepStatus, plannedEggs, input.notes ?? null, now, String(existing.id)]
      );
      return {
        id: String(existing.id),
        buyerId: input.buyerId,
        scheduledDate,
        plannedEggs,
        prepStatus: input.prepStatus,
        saleId: existing.sale_id ? String(existing.sale_id) : null,
        notes: input.notes !== undefined ? input.notes : existing.notes ? String(existing.notes) : null,
        createdAt: String(existing.created_at),
        updatedAt: now,
        deletedAt: null,
      };
    }

    const plan: DeliveryPlanEntry = {
      id: generateId("plan"),
      buyerId: input.buyerId,
      scheduledDate,
      plannedEggs,
      prepStatus: input.prepStatus,
      saleId: null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await driver.runAsync(
      `INSERT INTO delivery_plans (id, buyer_id, scheduled_date, planned_eggs, prep_status, sale_id, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
      [
        plan.id,
        plan.buyerId,
        plan.scheduledDate,
        plan.plannedEggs,
        plan.prepStatus,
        plan.notes ?? null,
        plan.createdAt,
        plan.updatedAt,
      ]
    );
    return plan;
  }

  async listBuyerHistoryEvents(buyerId?: EntityId): Promise<BuyerHistoryEvent[]> {
    const driver = await this.ensureDriver();
    const sql = buyerId
      ? "SELECT * FROM buyer_history_events WHERE buyer_id = ? ORDER BY occurred_at DESC, created_at DESC"
      : "SELECT * FROM buyer_history_events ORDER BY occurred_at DESC, created_at DESC";
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      sql,
      buyerId ? [buyerId] : []
    );
    return rows.map((r) => ({
      id: String(r.id),
      buyerId: String(r.buyer_id),
      eventType: String(r.event_type) as BuyerHistoryEventType,
      previousValue: r.previous_value ? String(r.previous_value) : null,
      newValue: r.new_value ? String(r.new_value) : null,
      eggQuantity:
        r.egg_quantity !== null && r.egg_quantity !== undefined
          ? Number(r.egg_quantity)
          : null,
      amountCents:
        r.amount_cents !== null && r.amount_cents !== undefined
          ? Number(r.amount_cents)
          : null,
      saleId: r.sale_id ? String(r.sale_id) : null,
      paymentId: r.payment_id ? String(r.payment_id) : null,
      notes: r.notes ? String(r.notes) : null,
      occurredAt: String(r.occurred_at),
      createdAt: String(r.created_at),
    }));
  }

  async listExpenses(): Promise<Expense[]> {
    const driver = await this.ensureDriver();
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      "SELECT * FROM expenses WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%' ORDER BY incurred_at DESC, created_at DESC"
    );
    return rows.map((r) => ({
      id: String(r.id),
      category: String(r.category) as ExpenseCategory,
      customCategory: r.custom_category ? String(r.custom_category) : null,
      coopId: r.coop_id ? String(r.coop_id) : null,
      title: String(r.title),
      amountCents: Number(r.amount_cents),
      incurredAt: String(r.incurred_at),
      supplier: r.supplier ? String(r.supplier) : null,
      sourceMovementId: r.source_movement_id ? String(r.source_movement_id) : null,
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      deletedAt: r.deleted_at ? String(r.deleted_at) : null,
    }));
  }

  async createExpense(input: CreateExpenseInput): Promise<Expense> {
    const title = input.title.trim();
    if (!title) throw new EconomyValidationError("ECON_EXPENSE_TITLE_REQUIRED");
    const amountCents = Math.round(input.amountCents);
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      throw new EconomyValidationError("ECON_AMOUNT_INVALID");
    }
    const incurredAt = input.incurredAt.trim();
    if (!incurredAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const expense: Expense = {
      id: generateId("exp"),
      category: input.category,
      customCategory: input.customCategory?.trim() || null,
      coopId: input.coopId ?? null,
      title,
      amountCents,
      incurredAt,
      supplier: input.supplier?.trim() || null,
      sourceMovementId: null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await driver.runAsync(
      `INSERT INTO expenses (id, category, custom_category, coop_id, title, amount_cents, incurred_at, supplier, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        expense.id,
        expense.category,
        expense.customCategory ?? null,
        expense.coopId ?? null,
        expense.title,
        expense.amountCents,
        expense.incurredAt,
        expense.supplier ?? null,
        expense.notes ?? null,
        expense.createdAt,
        expense.updatedAt,
      ]
    );
    return expense;
  }

  async deleteExpense(id: EntityId): Promise<void> {
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    await driver.runAsync(
      "UPDATE expenses SET deleted_at = ?, updated_at = ? WHERE id = ?",
      [now, now, id]
    );
  }
}

interface StoredEconomyState {
  buyers: Buyer[];
  sales: Sale[];
  orders: Order[];
  payments: Payment[];
  expenses: Expense[];
  deliveryPlans: DeliveryPlanEntry[];
  buyerHistoryEvents: BuyerHistoryEvent[];
}

const WEB_ECONOMY_KEY = "flock:economy:v6";
const WEB_FEED_KEY = "flock:feed:v5";

export class KeyValueEconomyRepository implements EconomyRepository {
  private store: KeyValueStore;

  constructor(store: KeyValueStore = AsyncStorage) {
    this.store = store;
  }

  private async readState(): Promise<StoredEconomyState> {
    const raw = await this.store.getItem(WEB_ECONOMY_KEY);
    if (!raw) {
      return {
        buyers: [],
        sales: [],
        orders: [],
        payments: [],
        expenses: [],
        deliveryPlans: [],
        buyerHistoryEvents: [],
      };
    }
    try {
      const parsed = JSON.parse(raw) as Partial<StoredEconomyState>;
      return {
        buyers: parsed.buyers ?? [],
        sales: parsed.sales ?? [],
        orders: parsed.orders ?? [],
        payments: parsed.payments ?? [],
        expenses: parsed.expenses ?? [],
        deliveryPlans: parsed.deliveryPlans ?? [],
        buyerHistoryEvents: parsed.buyerHistoryEvents ?? [],
      };
    } catch {
      return {
        buyers: [],
        sales: [],
        orders: [],
        payments: [],
        expenses: [],
        deliveryPlans: [],
        buyerHistoryEvents: [],
      };
    }
  }

  private async writeState(state: StoredEconomyState): Promise<void> {
    await this.store.setItem(WEB_ECONOMY_KEY, JSON.stringify(state));
  }

  async listBuyers(): Promise<Buyer[]> {
    const state = await this.readState();
    return state.buyers
      .filter((b) => !b.deletedAt && b.id !== "occasional")
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async createBuyer(input: CreateBuyerInput): Promise<Buyer> {
    const name = input.name.trim();
    if (!name) throw new EconomyValidationError("ECON_BUYER_NAME_REQUIRED");
    const state = await this.readState();
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const normalized = normalizeBuyerFields(input, {}, today);
    const buyer: Buyer = {
      id: generateId("buy"),
      ...normalized,
      name,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.buyers.push(buyer);
    if (buyer.isRegular) {
      state.buyerHistoryEvents.unshift({
        id: generateId("bev"),
        buyerId: buyer.id,
        eventType: "registered",
        newValue: String(getBuyerUsualEggCount(buyer) || 0),
        eggQuantity: getBuyerUsualEggCount(buyer) || null,
        occurredAt: buyer.registeredAt ?? today,
        createdAt: now,
      });
    }
    await this.writeState(state);
    return buyer;
  }

  async updateBuyer(id: EntityId, input: Partial<CreateBuyerInput>): Promise<Buyer> {
    const state = await this.readState();
    const idx = state.buyers.findIndex((b) => b.id === id && !b.deletedAt);
    if (idx === -1) throw new EconomyValidationError("NOT_FOUND");
    const current = state.buyers[idx];
    const name = input.name !== undefined ? input.name.trim() : current.name;
    if (!name) throw new EconomyValidationError("ECON_BUYER_NAME_REQUIRED");

    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const normalized = normalizeBuyerFields(input, current, today);
    const updated: Buyer = {
      ...current,
      ...normalized,
      name,
      updatedAt: now,
    };
    const auditEvents = buildBuyerAuditEvents(current, updated, today, now);
    state.buyers[idx] = updated;
    if (auditEvents.length > 0) {
      state.buyerHistoryEvents.unshift(...auditEvents);
    }
    await this.writeState(state);
    return updated;
  }

  async deleteBuyer(id: EntityId): Promise<void> {
    const state = await this.readState();
    const idx = state.buyers.findIndex((b) => b.id === id && !b.deletedAt);
    if (idx === -1) return;
    const now = new Date().toISOString();
    state.buyers[idx] = { ...state.buyers[idx], deletedAt: now, updatedAt: now };
    state.deliveryPlans = state.deliveryPlans.map((dp) =>
      dp.buyerId === id && !dp.deletedAt
        ? { ...dp, deletedAt: now, updatedAt: now }
        : dp
    );
    await this.writeState(state);
  }

  async listSales(): Promise<Sale[]> {
    const state = await this.readState();
    return state.sales.filter((s) => !s.deletedAt);
  }

  async createSale(
    input: CreateSaleInput,
    eggs: EggRepository = eggRepository
  ): Promise<Sale> {
    const qty = Math.floor(input.eggQuantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new EconomyValidationError("ECON_QUANTITY_INVALID");
    }
    const soldAt = input.soldAt.trim();
    if (!soldAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const packSize = Math.max(1, Math.floor(input.unitPackSize));
    const packPriceCents = Math.max(0, Math.round(input.unitPackPriceCents));
    const totalCents =
      input.totalCents !== undefined
        ? Math.max(0, Math.round(input.totalCents))
        : calculateEggTotalCents(qty, packSize, packPriceCents);
    const paidCents = Math.max(0, Math.round(input.initialPaidCents ?? 0));
    if (paidCents > totalCents) {
      throw new EconomyValidationError("ECON_PAYMENT_EXCEEDS_DEBT");
    }

    const saleId = generateId("sale");
    try {
      await eggs.recordMovement({
        movementType: "sale",
        quantity: qty,
        occurredAt: soldAt,
        referenceType: "sale",
        referenceId: saleId,
        notes: input.notes ?? null,
      });
    } catch (err) {
      if (err instanceof EggValidationError && err.code === "EGG_INSUFFICIENT_STOCK") {
        throw new EconomyValidationError("ECON_INSUFFICIENT_EGG_STOCK");
      }
      throw err;
    }

    const state = await this.readState();
    const now = new Date().toISOString();
    const sale: Sale = {
      id: saleId,
      buyerId: input.buyerId ?? null,
      orderId: input.orderId ?? null,
      deliveryPlanId: input.deliveryPlanId ?? null,
      isRecurringDelivery: Boolean(input.isRecurringDelivery),
      soldAt,
      eggQuantity: qty,
      unitPackSize: packSize,
      unitPackPriceCents: packPriceCents,
      totalCents,
      paidCents,
      paymentStatus: resolvePaymentStatus(paidCents, totalCents),
      isCancelled: false,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.sales.unshift(sale);

    if (paidCents > 0) {
      state.payments.unshift({
        id: generateId("pay"),
        buyerId: sale.buyerId ?? null,
        saleId: sale.id,
        orderId: sale.orderId ?? null,
        amountCents: paidCents,
        paidAt: soldAt,
        method: input.paymentMethod ?? "cash",
        notes: sale.notes ?? null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
    }

    if (sale.buyerId) {
      state.buyers = state.buyers.map((b) =>
        b.id === sale.buyerId && (!b.lastPurchaseAt || soldAt > b.lastPurchaseAt)
          ? { ...b, lastPurchaseAt: soldAt, updatedAt: now }
          : b
      );
    }

    await this.writeState(state);
    return sale;
  }

  async registerRecurringDelivery(
    input: RegisterRecurringDeliveryInput,
    eggs: EggRepository = eggRepository
  ): Promise<{ sale: Sale; plan: DeliveryPlanEntry; buyer: Buyer }> {
    const initialState = await this.readState();
    const buyerIdx = initialState.buyers.findIndex(
      (b) => b.id === input.buyerId && !b.deletedAt
    );
    if (buyerIdx === -1) throw new EconomyValidationError("NOT_FOUND");
    const buyer = initialState.buyers[buyerIdx];

    const scheduledDate = input.scheduledDate?.trim() || input.soldAt.trim();
    if (!scheduledDate || !input.soldAt.trim()) {
      throw new EconomyValidationError("ECON_DATE_REQUIRED");
    }

    const existingPlanIdx = input.planId
      ? initialState.deliveryPlans.findIndex(
          (p) => p.id === input.planId && !p.deletedAt
        )
      : initialState.deliveryPlans.findIndex(
          (p) =>
            p.buyerId === buyer.id &&
            p.scheduledDate === scheduledDate &&
            !p.deletedAt
        );

    const existingPlan =
      existingPlanIdx !== -1 ? initialState.deliveryPlans[existingPlanIdx] : null;
    if (existingPlan?.saleId) {
      const existingSale = initialState.sales.find(
        (s) => s.id === existingPlan.saleId && !s.deletedAt && !s.isCancelled
      );
      if (existingSale) {
        throw new EconomyValidationError("ECON_DUPLICATE_DELIVERY");
      }
    }

    const planId = existingPlan ? existingPlan.id : generateId("plan");
    const plannedEggs = existingPlan
      ? existingPlan.plannedEggs
      : getBuyerUsualEggCount(buyer) || Math.floor(input.eggQuantity);

    const sale = await this.createSale(
      {
        buyerId: buyer.id,
        deliveryPlanId: planId,
        isRecurringDelivery: true,
        soldAt: input.soldAt,
        eggQuantity: input.eggQuantity,
        unitPackSize: input.unitPackSize,
        unitPackPriceCents: input.unitPackPriceCents,
        totalCents: input.totalCents,
        initialPaidCents: input.initialPaidCents,
        paymentMethod: input.paymentMethod,
        notes: input.notes ?? null,
      },
      eggs
    );

    const freshState = await this.readState();
    const now = new Date().toISOString();
    const plan: DeliveryPlanEntry = {
      id: planId,
      buyerId: buyer.id,
      scheduledDate,
      plannedEggs,
      prepStatus: "delivered",
      saleId: sale.id,
      notes: input.notes?.trim() || existingPlan?.notes || null,
      createdAt: existingPlan?.createdAt ?? now,
      updatedAt: now,
      deletedAt: null,
    };

    const freshPlanIdx = freshState.deliveryPlans.findIndex((p) => p.id === planId);
    if (freshPlanIdx !== -1) {
      freshState.deliveryPlans[freshPlanIdx] = plan;
    } else {
      freshState.deliveryPlans.unshift(plan);
    }

    const freshBuyerIdx = freshState.buyers.findIndex((b) => b.id === buyer.id);
    const currentBuyer = freshState.buyers[freshBuyerIdx] ?? buyer;
    const nextDate =
      input.advanceNextDelivery !== false && currentBuyer.recurrenceFrequency
        ? advanceRecurringDate(
            scheduledDate,
            currentBuyer.recurrenceFrequency,
            currentBuyer.customIntervalDays,
            currentBuyer.preferredDayOfWeek
          )
        : currentBuyer.nextDeliveryDate ?? null;

    const updatedBuyer: Buyer = {
      ...currentBuyer,
      nextDeliveryDate: nextDate,
      lastPurchaseAt:
        !currentBuyer.lastPurchaseAt || sale.soldAt > currentBuyer.lastPurchaseAt
          ? sale.soldAt
          : currentBuyer.lastPurchaseAt,
      updatedAt: now,
    };
    if (freshBuyerIdx !== -1) {
      freshState.buyers[freshBuyerIdx] = updatedBuyer;
    }

    freshState.buyerHistoryEvents.unshift({
      id: generateId("bev"),
      buyerId: buyer.id,
      eventType: "delivery",
      eggQuantity: sale.eggQuantity,
      amountCents: sale.totalCents,
      saleId: sale.id,
      notes: sale.notes ?? null,
      occurredAt: sale.soldAt,
      createdAt: now,
    });

    await this.writeState(freshState);
    return { sale, plan, buyer: updatedBuyer };
  }

  async correctDeliverySale(
    saleId: EntityId,
    input: CorrectDeliveryInput,
    eggs: EggRepository = eggRepository
  ): Promise<Sale> {
    const state = await this.readState();
    const idx = state.sales.findIndex((s) => s.id === saleId && !s.deletedAt);
    if (idx === -1) throw new EconomyValidationError("NOT_FOUND");
    const current = state.sales[idx];
    if (current.isCancelled) throw new EconomyValidationError("ECON_SALE_CANCELLED");

    const nextQty =
      input.eggQuantity !== undefined
        ? Math.floor(input.eggQuantity)
        : current.eggQuantity;
    if (!Number.isFinite(nextQty) || nextQty <= 0) {
      throw new EconomyValidationError("ECON_QUANTITY_INVALID");
    }
    const nextSoldAt =
      input.soldAt !== undefined ? input.soldAt.trim() : current.soldAt;
    if (!nextSoldAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const nextPackSize =
      input.unitPackSize !== undefined
        ? Math.max(1, Math.floor(input.unitPackSize))
        : current.unitPackSize;
    const nextPackPrice =
      input.unitPackPriceCents !== undefined
        ? Math.max(0, Math.round(input.unitPackPriceCents))
        : current.unitPackPriceCents;
    const nextTotal =
      input.totalCents !== undefined
        ? Math.max(0, Math.round(input.totalCents))
        : input.eggQuantity !== undefined ||
            input.unitPackSize !== undefined ||
            input.unitPackPriceCents !== undefined
          ? calculateEggTotalCents(nextQty, nextPackSize, nextPackPrice)
          : current.totalCents;

    if (current.paidCents > nextTotal) {
      throw new EconomyValidationError("ECON_PAYMENT_EXCEEDS_DEBT");
    }

    if (nextQty !== current.eggQuantity || nextSoldAt !== current.soldAt) {
      const movements = await eggs.listMovements(false);
      const linked = movements.find(
        (m) => m.referenceType === "sale" && m.referenceId === saleId
      );
      if (nextQty > current.eggQuantity) {
        const stock = await eggs.getStockSummary(false);
        if (nextQty - current.eggQuantity > stock.available) {
          throw new EconomyValidationError("ECON_INSUFFICIENT_EGG_STOCK");
        }
      }
      if (linked) {
        await eggs.deleteMovement(linked.id);
      }
      await eggs.recordMovement({
        movementType: "sale",
        quantity: nextQty,
        occurredAt: nextSoldAt,
        referenceType: "sale",
        referenceId: saleId,
        notes: input.notes !== undefined ? input.notes : current.notes ?? null,
      });
    }

    const now = new Date().toISOString();
    const nextNotes =
      input.notes !== undefined ? input.notes?.trim() || null : current.notes ?? null;
    const updated: Sale = {
      ...current,
      soldAt: nextSoldAt,
      eggQuantity: nextQty,
      unitPackSize: nextPackSize,
      unitPackPriceCents: nextPackPrice,
      totalCents: nextTotal,
      paymentStatus: resolvePaymentStatus(current.paidCents, nextTotal),
      notes: nextNotes,
      updatedAt: now,
    };

    state.sales[idx] = updated;
    if (current.orderId) {
      state.orders = state.orders.map((o) =>
        o.id === current.orderId && o.saleId === saleId
          ? {
              ...o,
              deliveredEggQuantity: nextQty,
              deliveredAt: nextSoldAt,
              agreedTotalCents: nextTotal,
              updatedAt: now,
            }
          : o
      );
    }
    if (current.buyerId) {
      state.buyerHistoryEvents.unshift({
        id: generateId("bev"),
        buyerId: current.buyerId,
        eventType: "delivery_updated",
        previousValue: `${current.eggQuantity}|${current.totalCents}`,
        newValue: `${nextQty}|${nextTotal}`,
        eggQuantity: nextQty,
        amountCents: nextTotal,
        saleId,
        notes: nextNotes,
        occurredAt: nextSoldAt,
        createdAt: now,
      });
    }
    await this.writeState(state);
    return updated;
  }

  async cancelSale(
    saleId: EntityId,
    eggs: EggRepository = eggRepository
  ): Promise<void> {
    const state = await this.readState();
    const idx = state.sales.findIndex((s) => s.id === saleId && !s.deletedAt);
    if (idx === -1 || state.sales[idx].isCancelled) return;
    const sale = state.sales[idx];

    const movements = await eggs.listMovements(false);
    const linked = movements.find(
      (m) => m.referenceType === "sale" && m.referenceId === saleId
    );
    if (linked) {
      await eggs.deleteMovement(linked.id);
    }

    const now = new Date().toISOString();
    state.sales[idx] = {
      ...sale,
      isCancelled: true,
      paidCents: 0,
      paymentStatus: "pending",
      updatedAt: now,
    };
    state.payments = state.payments.map((p) =>
      p.saleId === saleId ? { ...p, deletedAt: now, updatedAt: now } : p
    );
    state.deliveryPlans = state.deliveryPlans.map((dp) =>
      dp.saleId === saleId || (sale.deliveryPlanId && dp.id === sale.deliveryPlanId)
        ? { ...dp, prepStatus: "pending", saleId: null, updatedAt: now }
        : dp
    );
    state.orders = state.orders.map((o) =>
      o.saleId === saleId || (sale.orderId && o.id === sale.orderId && o.saleId === saleId)
        ? {
            ...o,
            status: "pending",
            saleId: null,
            deliveredEggQuantity: null,
            deliveredAt: null,
            updatedAt: now,
          }
        : o
    );
    if (sale.buyerId) {
      const latestPurchase = state.sales
        .filter((s) => !s.deletedAt && !s.isCancelled && s.buyerId === sale.buyerId)
        .reduce<string | null>(
          (best, s) => (!best || s.soldAt > best ? s.soldAt : best),
          null
        );
      state.buyers = state.buyers.map((b) =>
        b.id === sale.buyerId
          ? { ...b, lastPurchaseAt: latestPurchase, updatedAt: now }
          : b
      );
      state.buyerHistoryEvents.unshift({
        id: generateId("bev"),
        buyerId: sale.buyerId,
        eventType: "delivery_cancelled",
        eggQuantity: sale.eggQuantity,
        amountCents: sale.totalCents,
        saleId: sale.id,
        occurredAt: now.slice(0, 10),
        createdAt: now,
      });
    }
    await this.writeState(state);
  }

  async listOrders(): Promise<Order[]> {
    const state = await this.readState();
    return state.orders.filter((o) => !o.deletedAt);
  }

  async createOrder(
    input: CreateOrderInput,
    _eggs: EggRepository = eggRepository
  ): Promise<Order> {
    const qty = Math.floor(input.eggQuantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new EconomyValidationError("ECON_QUANTITY_INVALID");
    }
    const orderDate = input.orderDate.trim();
    if (!orderDate) throw new EconomyValidationError("ECON_DATE_REQUIRED");
    const total = Math.max(0, Math.round(input.agreedTotalCents));

    const state = await this.readState();
    const orderId = generateId("ord");
    const now = new Date().toISOString();
    const order: Order = {
      id: orderId,
      buyerId: input.buyerId || "occasional",
      buyerNameNote: input.buyerNameNote?.trim() || null,
      orderDate,
      dueDate: input.dueDate?.trim() || null,
      dueTime: input.dueTime?.trim() || null,
      eggQuantity: qty,
      agreedTotalCents: total,
      deliveredEggQuantity: null,
      deliveredAt: null,
      saleId: null,
      status: "pending",
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.orders.unshift(order);
    await this.writeState(state);
    return order;
  }

  async deliverOrder(
    input: DeliverOrderInput,
    eggs: EggRepository = eggRepository
  ): Promise<{ order: Order; sale: Sale }> {
    const state = await this.readState();
    const idx = state.orders.findIndex((o) => o.id === input.orderId && !o.deletedAt);
    if (idx === -1) throw new EconomyValidationError("NOT_FOUND");
    const current = state.orders[idx];
    if (current.status === "cancelled") {
      throw new EconomyValidationError("ECON_ORDER_FINALIZED");
    }
    if (current.status === "delivered") {
      throw new EconomyValidationError("ECON_DUPLICATE_DELIVERY");
    }
    if (current.saleId) {
      const existingSale = state.sales.find(
        (s) => s.id === current.saleId && !s.deletedAt && !s.isCancelled
      );
      if (existingSale) {
        throw new EconomyValidationError("ECON_DUPLICATE_DELIVERY");
      }
    }

    const deliveredQty =
      input.deliveredEggQuantity !== undefined
        ? Math.floor(input.deliveredEggQuantity)
        : current.eggQuantity;
    if (!Number.isFinite(deliveredQty) || deliveredQty <= 0) {
      throw new EconomyValidationError("ECON_QUANTITY_INVALID");
    }

    const soldAt = (input.soldAt ?? new Date().toISOString().slice(0, 10)).trim();
    if (!soldAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const agreedTotal =
      input.totalCents !== undefined
        ? Math.max(0, Math.round(input.totalCents))
        : deliveredQty !== current.eggQuantity && current.eggQuantity > 0
          ? Math.max(0, Math.round((deliveredQty / current.eggQuantity) * current.agreedTotalCents))
          : current.agreedTotalCents;

    const realBuyerId = current.buyerId === "occasional" ? null : current.buyerId;
    const buyer = realBuyerId
      ? state.buyers.find((b) => b.id === realBuyerId && !b.deletedAt)
      : undefined;
    const buyerDefaultMethod: PaymentMethod = buyer?.defaultPaymentMethod ?? "cash";

    const movements = await eggs.listMovements(false);
    const reservation = movements.find(
      (m) =>
        m.referenceType === "order" &&
        m.referenceId === current.id &&
        m.movementType === "reservation"
    );
    if (reservation) {
      await eggs.deleteMovement(reservation.id);
    }

    const deliveryNotes =
      input.notes !== undefined
        ? input.notes?.trim() || null
        : current.notes ?? current.buyerNameNote ?? null;

    const sale = await this.createSale(
      {
        buyerId: realBuyerId,
        orderId: current.id,
        soldAt,
        eggQuantity: deliveredQty,
        unitPackSize: deliveredQty,
        unitPackPriceCents: agreedTotal,
        totalCents: agreedTotal,
        initialPaidCents: input.paidCents ?? 0,
        paymentMethod: input.paymentMethod ?? buyerDefaultMethod,
        notes: deliveryNotes,
      },
      eggs
    );

    const freshState = await this.readState();
    const now = new Date().toISOString();
    const updatedOrder: Order = {
      ...current,
      status: "delivered",
      deliveredEggQuantity: deliveredQty,
      deliveredAt: soldAt,
      saleId: sale.id,
      agreedTotalCents: agreedTotal,
      updatedAt: now,
    };
    const freshIdx = freshState.orders.findIndex((o) => o.id === current.id);
    if (freshIdx !== -1) {
      freshState.orders[freshIdx] = updatedOrder;
    } else {
      freshState.orders.unshift(updatedOrder);
    }
    await this.writeState(freshState);
    return { order: updatedOrder, sale };
  }

  async updateOrderStatus(
    orderId: EntityId,
    nextStatus: OrderStatus,
    eggs: EggRepository = eggRepository,
    deliveryPayment?: { paidCents: number; method: PaymentMethod }
  ): Promise<Order> {
    if (nextStatus === "delivered") {
      const { order } = await this.deliverOrder(
        {
          orderId,
          paidCents: deliveryPayment?.paidCents ?? 0,
          paymentMethod: deliveryPayment?.method,
        },
        eggs
      );
      return order;
    }

    const state = await this.readState();
    const idx = state.orders.findIndex((o) => o.id === orderId && !o.deletedAt);
    if (idx === -1) throw new EconomyValidationError("NOT_FOUND");
    const current = state.orders[idx];
    if (current.status === "delivered" || current.status === "cancelled") {
      throw new EconomyValidationError("ECON_ORDER_FINALIZED");
    }

    const now = new Date().toISOString();
    if (nextStatus === "cancelled") {
      const movements = await eggs.listMovements(false);
      const reservation = movements.find(
        (m) =>
          m.referenceType === "order" &&
          m.referenceId === orderId &&
          m.movementType === "reservation"
      );
      if (reservation) {
        await eggs.deleteMovement(reservation.id);
      }
    }

    const freshState = await this.readState();
    const freshIdx = freshState.orders.findIndex((o) => o.id === orderId);
    if (freshIdx !== -1) {
      freshState.orders[freshIdx] = {
        ...freshState.orders[freshIdx],
        status: nextStatus,
        updatedAt: now,
      };
      await this.writeState(freshState);
      return freshState.orders[freshIdx];
    }
    return { ...current, status: nextStatus, updatedAt: now };
  }

  async listPayments(saleId?: EntityId): Promise<Payment[]> {
    const state = await this.readState();
    return state.payments.filter(
      (p) => !p.deletedAt && (!saleId || p.saleId === saleId)
    );
  }

  async recordPayment(input: RecordPaymentInput): Promise<Payment> {
    const amountCents = Math.round(input.amountCents);
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      throw new EconomyValidationError("ECON_AMOUNT_INVALID");
    }
    const paidAt = input.paidAt.trim();
    if (!paidAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const state = await this.readState();
    const saleIdx = state.sales.findIndex((s) => s.id === input.saleId && !s.deletedAt);
    if (saleIdx === -1) throw new EconomyValidationError("NOT_FOUND");
    const sale = state.sales[saleIdx];
    if (sale.isCancelled) throw new EconomyValidationError("ECON_SALE_CANCELLED");

    const remaining = Math.max(0, sale.totalCents - sale.paidCents);
    if (amountCents > remaining) {
      throw new EconomyValidationError("ECON_PAYMENT_EXCEEDS_DEBT");
    }

    const now = new Date().toISOString();
    const payment: Payment = {
      id: generateId("pay"),
      buyerId: sale.buyerId ?? null,
      saleId: sale.id,
      orderId: sale.orderId ?? null,
      amountCents,
      paidAt,
      method: input.method,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.payments.unshift(payment);

    const nextPaid = sale.paidCents + amountCents;
    state.sales[saleIdx] = {
      ...sale,
      paidCents: nextPaid,
      paymentStatus: resolvePaymentStatus(nextPaid, sale.totalCents),
      updatedAt: now,
    };
    await this.writeState(state);
    return payment;
  }

  async recordMultiSalePayment(
    input: RecordMultiSalePaymentInput
  ): Promise<{ payments: Payment[]; updatedSales: Sale[] }> {
    const totalAmountCents = Math.round(input.totalAmountCents);
    if (!Number.isFinite(totalAmountCents) || totalAmountCents <= 0) {
      throw new EconomyValidationError("ECON_AMOUNT_INVALID");
    }
    const paidAt = input.paidAt.trim();
    if (!paidAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const state = await this.readState();
    const targetSaleIdSet =
      input.saleIds && input.saleIds.length > 0 ? new Set(input.saleIds) : null;

    const candidateSales = state.sales
      .filter(
        (s) =>
          !s.deletedAt &&
          !s.isCancelled &&
          s.buyerId === input.buyerId &&
          s.totalCents - s.paidCents > 0 &&
          (!targetSaleIdSet || targetSaleIdSet.has(s.id))
      )
      .sort((a, b) => {
        if (a.soldAt !== b.soldAt) return a.soldAt.localeCompare(b.soldAt);
        return a.createdAt.localeCompare(b.createdAt);
      });

    const totalRemainingDebt = candidateSales.reduce(
      (acc, s) => acc + Math.max(0, s.totalCents - s.paidCents),
      0
    );
    if (totalAmountCents > totalRemainingDebt) {
      throw new EconomyValidationError("ECON_PAYMENT_EXCEEDS_DEBT");
    }

    const now = new Date().toISOString();
    const payments: Payment[] = [];
    const updatedSales: Sale[] = [];
    let unallocated = totalAmountCents;

    for (const sale of candidateSales) {
      if (unallocated <= 0) break;
      const saleRemaining = Math.max(0, sale.totalCents - sale.paidCents);
      const applied = Math.min(saleRemaining, unallocated);
      if (applied <= 0) continue;

      const payment: Payment = {
        id: generateId("pay"),
        buyerId: input.buyerId,
        saleId: sale.id,
        orderId: sale.orderId ?? null,
        amountCents: applied,
        paidAt,
        method: input.method,
        notes: input.notes?.trim() || null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      const nextPaid = sale.paidCents + applied;
      const nextStatus = resolvePaymentStatus(nextPaid, sale.totalCents);

      state.payments.unshift(payment);
      const sIdx = state.sales.findIndex((s) => s.id === sale.id);
      if (sIdx !== -1) {
        state.sales[sIdx] = {
          ...state.sales[sIdx],
          paidCents: nextPaid,
          paymentStatus: nextStatus,
          updatedAt: now,
        };
        updatedSales.push(state.sales[sIdx]);
      }
      payments.push(payment);
      unallocated -= applied;
    }

    await this.writeState(state);
    return { payments, updatedSales };
  }

  async deletePayment(paymentId: EntityId): Promise<void> {
    const state = await this.readState();
    const pIdx = state.payments.findIndex((p) => p.id === paymentId && !p.deletedAt);
    if (pIdx === -1) return;
    const payment = state.payments[pIdx];
    const now = new Date().toISOString();
    state.payments[pIdx] = { ...payment, deletedAt: now, updatedAt: now };

    if (payment.saleId) {
      const sIdx = state.sales.findIndex((s) => s.id === payment.saleId);
      if (sIdx !== -1) {
        const sale = state.sales[sIdx];
        const nextPaid = Math.max(0, sale.paidCents - payment.amountCents);
        state.sales[sIdx] = {
          ...sale,
          paidCents: nextPaid,
          paymentStatus: resolvePaymentStatus(nextPaid, sale.totalCents),
          updatedAt: now,
        };
      }
    }
    await this.writeState(state);
  }

  async listDeliveryPlans(
    startDate?: string,
    endDate?: string
  ): Promise<DeliveryPlanEntry[]> {
    const state = await this.readState();
    return state.deliveryPlans
      .filter((dp) => {
        if (dp.deletedAt) return false;
        if (startDate && dp.scheduledDate < startDate) return false;
        if (endDate && dp.scheduledDate > endDate) return false;
        return true;
      })
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
  }

  async setDeliveryPlanPrepStatus(
    input: SetDeliveryPrepInput
  ): Promise<DeliveryPlanEntry> {
    const state = await this.readState();
    const buyer = state.buyers.find((b) => b.id === input.buyerId && !b.deletedAt);
    if (!buyer) throw new EconomyValidationError("NOT_FOUND");
    const scheduledDate = input.scheduledDate.trim();
    if (!scheduledDate) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const now = new Date().toISOString();
    const idx = state.deliveryPlans.findIndex(
      (dp) =>
        dp.buyerId === input.buyerId &&
        dp.scheduledDate === scheduledDate &&
        !dp.deletedAt
    );

    if (idx !== -1) {
      const current = state.deliveryPlans[idx];
      const updated: DeliveryPlanEntry = {
        ...current,
        prepStatus: input.prepStatus,
        plannedEggs:
          input.plannedEggs !== undefined
            ? Math.max(0, Math.floor(input.plannedEggs))
            : current.plannedEggs,
        notes: input.notes !== undefined ? input.notes?.trim() || null : current.notes,
        updatedAt: now,
      };
      state.deliveryPlans[idx] = updated;
      await this.writeState(state);
      return updated;
    }

    const plan: DeliveryPlanEntry = {
      id: generateId("plan"),
      buyerId: input.buyerId,
      scheduledDate,
      plannedEggs:
        input.plannedEggs !== undefined
          ? Math.max(0, Math.floor(input.plannedEggs))
          : getBuyerUsualEggCount(buyer),
      prepStatus: input.prepStatus,
      saleId: null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.deliveryPlans.unshift(plan);
    await this.writeState(state);
    return plan;
  }

  async listBuyerHistoryEvents(buyerId?: EntityId): Promise<BuyerHistoryEvent[]> {
    const state = await this.readState();
    return state.buyerHistoryEvents
      .filter((ev) => !buyerId || ev.buyerId === buyerId)
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }

  async listExpenses(): Promise<Expense[]> {
    const state = await this.readState();
    let feedExpenses: Expense[] = [];
    const feedRaw = await this.store.getItem(WEB_FEED_KEY);
    if (feedRaw) {
      try {
        const parsed = JSON.parse(feedRaw) as { expenses?: Expense[] };
        feedExpenses = (parsed.expenses ?? []).filter((e) => !e.deletedAt);
      } catch {
        feedExpenses = [];
      }
    }
    const manual = state.expenses.filter((e) => !e.deletedAt);
    return [...manual, ...feedExpenses].sort((a, b) =>
      b.incurredAt.localeCompare(a.incurredAt)
    );
  }

  async createExpense(input: CreateExpenseInput): Promise<Expense> {
    const title = input.title.trim();
    if (!title) throw new EconomyValidationError("ECON_EXPENSE_TITLE_REQUIRED");
    const amountCents = Math.round(input.amountCents);
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      throw new EconomyValidationError("ECON_AMOUNT_INVALID");
    }
    const incurredAt = input.incurredAt.trim();
    if (!incurredAt) throw new EconomyValidationError("ECON_DATE_REQUIRED");

    const state = await this.readState();
    const now = new Date().toISOString();
    const expense: Expense = {
      id: generateId("exp"),
      category: input.category,
      customCategory: input.customCategory?.trim() || null,
      coopId: input.coopId ?? null,
      title,
      amountCents,
      incurredAt,
      supplier: input.supplier?.trim() || null,
      sourceMovementId: null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    state.expenses.unshift(expense);
    await this.writeState(state);
    return expense;
  }

  async deleteExpense(id: EntityId): Promise<void> {
    const state = await this.readState();
    const idx = state.expenses.findIndex((e) => e.id === id && !e.deletedAt);
    if (idx === -1) return;
    const now = new Date().toISOString();
    state.expenses[idx] = { ...state.expenses[idx], deletedAt: now, updatedAt: now };
    await this.writeState(state);
  }
}

export const economyRepository: EconomyRepository = createRuntimeBackendProxy<EconomyRepository>(
  () => new KeyValueEconomyRepository(),
  () => new SqliteEconomyRepository()
);
