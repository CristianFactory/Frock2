import {
  computeEggStockSummary,
  isPositiveCollectionRecord,
  localIsoDateOffset,
} from "../database/eggRepository";
import type {
  Buyer,
  Coop,
  EggCollection,
  EggInventoryMovement,
  Expense,
  ExpenseCategory,
  FlockGroup,
  Hen,
  Sale,
} from "../models";

export type StatsPeriod = "7d" | "30d" | "month" | "year" | "all";

export interface StatsFilter {
  period: StatsPeriod;
  coopId: string; // "all" or coop id
  groupId: string; // "all" or group id
}

export interface PeriodComparison {
  current: number;
  previous: number | null;
  deltaPercent: number | null;
}

export interface MonthlyEconPoint {
  month: string; // YYYY-MM
  incomeCents: number;
  expensesCents: number;
}

export interface CoopProfitabilityItem {
  coopId: string;
  coopName: string;
  eggsCollected: number;
  directExpensesCents: number;
  costPerDozenCents: number | null;
  hasSufficientData: boolean;
}

export interface FlockStatsResult {
  // Production & Destination
  eggsInPeriod: number;
  eggsSoldInPeriod: number;
  eggsConsumedInPeriod: number;
  eggsBrokenInPeriod: number;
  availableEggsNow: number;
  eggsComparison: PeriodComparison;
  dailyAverage: number;
  monthlyAverageThisYear: number;
  dailySeries: { label: string; value: number }[];
  byCoop: { id: string; name: string; total: number }[];
  byGroup: { id: string; name: string; total: number }[];
  byHen: { id: string; name: string; total: number }[];

  // Economy
  collectedIncomeCents: number;
  billedIncomeCents: number;
  incomeComparison: PeriodComparison;
  totalExpensesCents: number;
  expensesComparison: PeriodComparison;
  netProfitCents: number;
  pendingReceivablesCents: number;
  expensesByCategory: { category: ExpenseCategory; totalCents: number }[];
  salesByBuyer: { buyerId: string; buyerName: string; totalCents: number; eggs: number }[];
  monthlySeries: MonthlyEconPoint[];

  // Annual summary
  annualEggs: number;
  prevAnnualEggs: number;
  annualIncomeCents: number;
  annualExpensesCents: number;
  annualNetProfitCents: number;

  // Profitability
  feedExpensesCents: number;
  costPerEggCents: number | null;
  costPerDozenCents: number | null;
  avgIncomePerDozenCents: number | null;
  marginPerDozenCents: number | null;
  coopProfitability: CoopProfitabilityItem[];

  // Traceability (source records for drill-down)
  sourceCollections: EggCollection[];
  sourceSales: Sale[];
  sourceExpenses: Expense[];
}

function getPeriodBounds(
  period: StatsPeriod,
  refDate = new Date()
): {
  start: string | null;
  end: string;
  prevStart: string | null;
  prevEnd: string | null;
  daysCount: number;
} {
  const end = localIsoDateOffset(0, refDate);
  if (period === "7d") {
    return {
      start: localIsoDateOffset(-6, refDate),
      end,
      prevStart: localIsoDateOffset(-13, refDate),
      prevEnd: localIsoDateOffset(-7, refDate),
      daysCount: 7,
    };
  }
  if (period === "30d") {
    return {
      start: localIsoDateOffset(-29, refDate),
      end,
      prevStart: localIsoDateOffset(-59, refDate),
      prevEnd: localIsoDateOffset(-30, refDate),
      daysCount: 30,
    };
  }
  if (period === "month") {
    const y = refDate.getFullYear();
    const m = refDate.getMonth();
    const start = `${y}-${String(m + 1).padStart(2, "0")}-01`;
    const prevMonthDate = new Date(y, m - 1, 1);
    const prevEndDate = new Date(y, m, 0);
    const prevStart = `${prevMonthDate.getFullYear()}-${String(
      prevMonthDate.getMonth() + 1
    ).padStart(2, "0")}-01`;
    const prevEnd = `${prevEndDate.getFullYear()}-${String(
      prevEndDate.getMonth() + 1
    ).padStart(2, "0")}-${String(prevEndDate.getDate()).padStart(2, "0")}`;
    return {
      start,
      end,
      prevStart,
      prevEnd,
      daysCount: Math.max(1, refDate.getDate()),
    };
  }
  if (period === "year") {
    const y = refDate.getFullYear();
    const start = `${y}-01-01`;
    const prevStart = `${y - 1}-01-01`;
    const prevEnd = `${y - 1}-12-31`;
    const startMs = new Date(`${start}T00:00:00Z`).getTime();
    const endMs = new Date(`${end}T00:00:00Z`).getTime();
    const daysCount = Math.max(1, Math.round((endMs - startMs) / 86400000) + 1);
    return { start, end, prevStart, prevEnd, daysCount };
  }
  return { start: null, end, prevStart: null, prevEnd: null, daysCount: 1 };
}

function computeDeltaPercent(current: number, previous: number | null): number | null {
  if (previous === null || previous === 0) {
    return null;
  }
  return Math.round(((current - previous) / previous) * 100);
}

export function computeFlockStats(
  input: {
    collections: EggCollection[];
    movements?: EggInventoryMovement[];
    sales: Sale[];
    expenses: Expense[];
    coops: Coop[];
    groups: FlockGroup[];
    hens: Hen[];
    buyers: Buyer[];
  },
  filter: StatsFilter,
  refDate = new Date()
): FlockStatsResult {
  const bounds = getPeriodBounds(filter.period, refDate);
  const currentYear = String(refDate.getFullYear());
  const prevYear = String(refDate.getFullYear() - 1);

  const activeCollections = input.collections.filter((c) => {
    if (c.deletedAt) return false;
    if (filter.coopId !== "all" && c.coopId !== filter.coopId) return false;
    if (filter.groupId !== "all" && c.groupId !== filter.groupId) return false;
    return true;
  });

  const activeSales = input.sales.filter((s) => !s.deletedAt && !s.isCancelled);
  const activeExpenses = input.expenses.filter((e) => {
    if (e.deletedAt) return false;
    if (filter.coopId !== "all" && e.coopId && e.coopId !== filter.coopId) return false;
    return true;
  });

  const inRange = (d: string, start: string | null, end: string) =>
    (!start || d >= start) && d <= end;

  const sourceCollections = activeCollections.filter((c) =>
    inRange(c.collectedAt, bounds.start, bounds.end)
  );
  const prevCollections =
    bounds.prevStart && bounds.prevEnd
      ? activeCollections.filter((c) =>
          inRange(c.collectedAt, bounds.prevStart, bounds.prevEnd!)
        )
      : [];

  const eggsInPeriod = sourceCollections.reduce(
    (acc, c) => acc + (isPositiveCollectionRecord(c) ? c.quantity : 0),
    0
  );
  const collectionBrokenInPeriod = sourceCollections.reduce(
    (acc, c) => acc + (isPositiveCollectionRecord(c) ? c.brokenCount : 0),
    0
  );
  const prevEggs =
    bounds.prevStart && bounds.prevEnd
      ? prevCollections.reduce(
          (acc, c) => acc + (isPositiveCollectionRecord(c) ? c.quantity : 0),
          0
        )
      : null;

  const allMovements = input.movements ?? [];
  const filteredMovementsInRange = allMovements.filter((m) => {
    if (!inRange(m.occurredAt, bounds.start, bounds.end)) return false;
    if (filter.coopId !== "all" && m.coopId !== filter.coopId) return false;
    if (filter.groupId !== "all" && m.groupId !== filter.groupId) return false;
    return true;
  });

  const linkedSaleIds = new Set<string>();
  let soldFromMovements = 0;
  let eggsConsumedInPeriod = 0;
  let extraBreakageInPeriod = 0;

  for (const m of filteredMovementsInRange) {
    if (m.movementType === "sale") {
      soldFromMovements += m.quantity;
      if (m.referenceType === "sale" && m.referenceId) {
        linkedSaleIds.add(m.referenceId);
      }
    } else if (m.movementType === "consumption") {
      eggsConsumedInPeriod += m.quantity;
    } else if (m.movementType === "breakage") {
      extraBreakageInPeriod += m.quantity;
    }
  }
  const eggsBrokenInPeriod = collectionBrokenInPeriod + extraBreakageInPeriod;
  const availableEggsNow = computeEggStockSummary(input.collections, allMovements).available;

  // Daily average strictly uses days with confirmed records (recorded > 0 OR confirmed 0),
  // never silently treating unlogged days as zero.
  const confirmedDays = new Set(sourceCollections.map((c) => c.collectedAt));
  const dailyAverage =
    confirmedDays.size > 0
      ? Math.round((eggsInPeriod / confirmedDays.size) * 10) / 10
      : 0;

  const yearCollections = activeCollections.filter((c) =>
    c.collectedAt.startsWith(currentYear)
  );
  const annualEggs = yearCollections.reduce(
    (acc, c) => acc + (isPositiveCollectionRecord(c) ? c.quantity : 0),
    0
  );
  const prevAnnualEggs = activeCollections
    .filter((c) => c.collectedAt.startsWith(prevYear))
    .reduce((acc, c) => acc + (isPositiveCollectionRecord(c) ? c.quantity : 0), 0);
  const monthsElapsed = Math.max(1, refDate.getMonth() + 1);
  const monthlyAverageThisYear = Math.round((annualEggs / monthsElapsed) * 10) / 10;

  // Daily series (last 7 days within end)
  const dailySeries: { label: string; value: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = localIsoDateOffset(-i, refDate);
    const total = sourceCollections
      .filter((c) => c.collectedAt === d && isPositiveCollectionRecord(c))
      .reduce((acc, c) => acc + c.quantity, 0);
    dailySeries.push({ label: d.slice(8, 10), value: total });
  }

  // Groupings
  const coopMap = new Map(input.coops.map((c) => [c.id, c.name]));
  const groupMap = new Map(input.groups.map((g) => [g.id, g.name]));
  const henMap = new Map(
    input.hens.map((h) => [h.id, h.name ? `${h.name} (${h.ringCode})` : h.ringCode])
  );
  const buyerMap = new Map(input.buyers.map((b) => [b.id, b.name]));

  const coopTotals = new Map<string, number>();
  const groupTotals = new Map<string, number>();
  const henTotals = new Map<string, number>();

  for (const c of sourceCollections) {
    if (!isPositiveCollectionRecord(c)) continue;
    if (c.coopId) coopTotals.set(c.coopId, (coopTotals.get(c.coopId) ?? 0) + c.quantity);
    if (c.groupId)
      groupTotals.set(c.groupId, (groupTotals.get(c.groupId) ?? 0) + c.quantity);
    if (c.henId) henTotals.set(c.henId, (henTotals.get(c.henId) ?? 0) + c.quantity);
  }

  const byCoop = Array.from(coopTotals.entries())
    .map(([id, total]) => ({ id, name: coopMap.get(id) ?? id, total }))
    .sort((a, b) => b.total - a.total);

  const byGroup = Array.from(groupTotals.entries())
    .map(([id, total]) => ({ id, name: groupMap.get(id) ?? id, total }))
    .sort((a, b) => b.total - a.total);

  const byHen = Array.from(henTotals.entries())
    .map(([id, total]) => ({ id, name: henMap.get(id) ?? id, total }))
    .sort((a, b) => b.total - a.total);

  // Economy
  const sourceSales = activeSales.filter((s) =>
    inRange(s.soldAt, bounds.start, bounds.end)
  );
  const prevSales =
    bounds.prevStart && bounds.prevEnd
      ? activeSales.filter((s) => inRange(s.soldAt, bounds.prevStart, bounds.prevEnd!))
      : [];

  const collectedIncomeCents = sourceSales.reduce((acc, s) => acc + s.paidCents, 0);
  const billedIncomeCents = sourceSales.reduce((acc, s) => acc + s.totalCents, 0);
  const prevCollected =
    bounds.prevStart && bounds.prevEnd
      ? prevSales.reduce((acc, s) => acc + s.paidCents, 0)
      : null;

  const sourceExpenses = activeExpenses.filter((e) =>
    inRange(e.incurredAt, bounds.start, bounds.end)
  );
  const prevExpenses =
    bounds.prevStart && bounds.prevEnd
      ? activeExpenses.filter((e) =>
          inRange(e.incurredAt, bounds.prevStart, bounds.prevEnd!)
        )
      : [];

  const totalExpensesCents = sourceExpenses.reduce((acc, e) => acc + e.amountCents, 0);
  const prevExpensesTotal =
    bounds.prevStart && bounds.prevEnd
      ? prevExpenses.reduce((acc, e) => acc + e.amountCents, 0)
      : null;

  const netProfitCents = collectedIncomeCents - totalExpensesCents;
  const pendingReceivablesCents = activeSales.reduce(
    (acc, s) => acc + Math.max(0, s.totalCents - s.paidCents),
    0
  );

  const catTotals = new Map<ExpenseCategory, number>();
  let feedExpensesCents = 0;
  for (const e of sourceExpenses) {
    catTotals.set(e.category, (catTotals.get(e.category) ?? 0) + e.amountCents);
    if (e.category === "feed") feedExpensesCents += e.amountCents;
  }
  const expensesByCategory = Array.from(catTotals.entries())
    .map(([category, totalCents]) => ({ category, totalCents }))
    .sort((a, b) => b.totalCents - a.totalCents);

  const buyerSalesMap = new Map<string, { totalCents: number; eggs: number }>();
  for (const s of sourceSales) {
    const key = s.buyerId ?? "occasional";
    const cur = buyerSalesMap.get(key) ?? { totalCents: 0, eggs: 0 };
    buyerSalesMap.set(key, {
      totalCents: cur.totalCents + s.totalCents,
      eggs: cur.eggs + s.eggQuantity,
    });
  }
  const salesByBuyer = Array.from(buyerSalesMap.entries())
    .map(([buyerId, val]) => ({
      buyerId,
      buyerName:
        buyerId === "occasional" ? "occasional" : buyerMap.get(buyerId) ?? buyerId,
      totalCents: val.totalCents,
      eggs: val.eggs,
    }))
    .sort((a, b) => b.totalCents - a.totalCents);

  // Monthly evolution (last 6 months)
  const monthlySeries: MonthlyEconPoint[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(refDate.getFullYear(), refDate.getMonth() - i, 1);
    const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const inc = activeSales
      .filter((s) => s.soldAt.startsWith(mKey))
      .reduce((acc, s) => acc + s.paidCents, 0);
    const exp = activeExpenses
      .filter((e) => e.incurredAt.startsWith(mKey))
      .reduce((acc, e) => acc + e.amountCents, 0);
    monthlySeries.push({ month: mKey, incomeCents: inc, expensesCents: exp });
  }

  const annualIncomeCents = activeSales
    .filter((s) => s.soldAt.startsWith(currentYear))
    .reduce((acc, s) => acc + s.paidCents, 0);
  const annualExpensesCents = activeExpenses
    .filter((e) => e.incurredAt.startsWith(currentYear))
    .reduce((acc, e) => acc + e.amountCents, 0);

  // Profitability
  const costPerEggCents =
    eggsInPeriod > 0 ? Math.round(totalExpensesCents / eggsInPeriod) : null;
  const costPerDozenCents =
    eggsInPeriod > 0 ? Math.round((totalExpensesCents / eggsInPeriod) * 12) : null;

  const totalEggsSold = sourceSales.reduce((acc, s) => acc + s.eggQuantity, 0);
  const avgIncomePerDozenCents =
    totalEggsSold > 0 ? Math.round((billedIncomeCents / totalEggsSold) * 12) : null;
  const marginPerDozenCents =
    avgIncomePerDozenCents !== null && costPerDozenCents !== null
      ? avgIncomePerDozenCents - costPerDozenCents
      : null;

  const coopProfitability: CoopProfitabilityItem[] = input.coops.map((coop) => {
    const eggsCollected = sourceCollections
      .filter((c) => c.coopId === coop.id)
      .reduce((acc, c) => acc + c.quantity, 0);
    const directExpensesCents = sourceExpenses
      .filter((e) => e.coopId === coop.id)
      .reduce((acc, e) => acc + e.amountCents, 0);
    const hasSufficientData = eggsCollected > 0 && directExpensesCents > 0;
    return {
      coopId: coop.id,
      coopName: coop.name,
      eggsCollected,
      directExpensesCents,
      costPerDozenCents: hasSufficientData
        ? Math.round((directExpensesCents / eggsCollected) * 12)
        : null,
      hasSufficientData,
    };
  });

  const unlinkedSalesEggs =
    filter.coopId === "all" && filter.groupId === "all"
      ? sourceSales
          .filter((s) => !linkedSaleIds.has(s.id))
          .reduce((acc, s) => acc + s.eggQuantity, 0)
      : 0;
  const eggsSoldInPeriod = soldFromMovements + unlinkedSalesEggs;

  return {
    eggsInPeriod,
    eggsSoldInPeriod,
    eggsConsumedInPeriod,
    eggsBrokenInPeriod,
    availableEggsNow,
    eggsComparison: {
      current: eggsInPeriod,
      previous: prevEggs,
      deltaPercent: computeDeltaPercent(eggsInPeriod, prevEggs),
    },
    dailyAverage,
    monthlyAverageThisYear,
    dailySeries,
    byCoop,
    byGroup,
    byHen,
    collectedIncomeCents,
    billedIncomeCents,
    incomeComparison: {
      current: collectedIncomeCents,
      previous: prevCollected,
      deltaPercent: computeDeltaPercent(collectedIncomeCents, prevCollected),
    },
    totalExpensesCents,
    expensesComparison: {
      current: totalExpensesCents,
      previous: prevExpensesTotal,
      deltaPercent: computeDeltaPercent(totalExpensesCents, prevExpensesTotal),
    },
    netProfitCents,
    pendingReceivablesCents,
    expensesByCategory,
    salesByBuyer,
    monthlySeries,
    annualEggs,
    prevAnnualEggs,
    annualIncomeCents,
    annualExpensesCents,
    annualNetProfitCents: annualIncomeCents - annualExpensesCents,
    feedExpensesCents,
    costPerEggCents,
    costPerDozenCents,
    avgIncomePerDozenCents,
    marginPerDozenCents,
    coopProfitability,
    sourceCollections,
    sourceSales,
    sourceExpenses,
  };
}
