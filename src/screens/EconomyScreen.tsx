import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Coins,
  Edit3,
  PackageCheck,
  Plus,
  Receipt,
  Repeat,
  ShoppingCart,
  Trash2,
  User,
  XCircle,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { StackedCoinsVector } from "../components/brand/FlockArtwork";
import {
  FlockBrandDivider,
  FlockEmptyState,
  FlockNestMotif,
} from "../components/brand/FlockBrandSystem";
import { FlockMenuBanner } from "../components/brand/FlockMenuBanner";
import { EconomyAreaLineChart, type LineDatum } from "../components/charts/FlockCharts";
import { BatchPaymentModal } from "../components/economy/BatchPaymentModal";
import { BuyerFormModal, type BuyerFormValues } from "../components/economy/BuyerFormModal";
import { DeliveryModal, type DeliveryModalSubmitValues } from "../components/economy/DeliveryModal";
import { ExpenseFormModal, type ExpenseFormValues } from "../components/economy/ExpenseFormModal";
import { OrderDeliveryModal } from "../components/economy/OrderDeliveryModal";
import { PaymentModal } from "../components/economy/PaymentModal";
import { QuickOrderModal } from "../components/economy/QuickOrderModal";
import { SaleFormModal, type SaleFormValues } from "../components/economy/SaleFormModal";
import { ConfirmDeleteModal } from "../components/flock/ConfirmDeleteModal";
import { AppHeader } from "../components/ui/AppHeader";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { MetricTile } from "../components/ui/MetricTile";
import { ScreenContainer } from "../components/ui/ScreenContainer";
import { SectionHeader } from "../components/ui/SectionHeader";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { createDemoDataset } from "../core/database/demoSeed";
import {
  computeAllBuyerFinancialSummaries,
  computeEconomySummary,
  computeEggAllocationBreakdown,
  computeRegularCustomersOverview,
  economyRepository,
  generateWeeklyDeliverySchedule,
  getBuyerUsualEggCount,
} from "../core/database/economyRepository";
import { eggRepository } from "../core/database/eggRepository";
import { flockRepository } from "../core/database/flockRepository";
import type {
  Buyer,
  Coop,
  DeliveryPlanEntry,
  EggStockSummary,
  Expense,
  Order,
  Payment,
  PaymentMethod,
  Sale,
  WeeklyDeliveryItem,
} from "../core/models";
import { useAppRouter } from "../core/navigation/RouterContext";
import { useFlockApp } from "../core/state/FlockAppContext";
import { mapEconomyError } from "../core/utils/errorMessages";
import { formatCents, formatDateShort } from "../core/utils/formatting";
import { useTranslation } from "../i18n/I18nProvider";
import { getUiCopy } from "../i18n/uiCopy";
import { useFlockTheme } from "../theme/ThemeProvider";

type EconomySegment =
  | "summary"
  | "regulars"
  | "deliveries"
  | "sales"
  | "orders"
  | "buyers"
  | "expenses";
type EconomyPeriod = "month" | "all";
type RegularFilter = "all" | "needs" | "upcoming" | "debt" | "paused";
type RegularSort = "nextDelivery" | "name" | "debt";
type OrderFilter = "all" | "pending" | "prepared" | "delivered" | "unpaid";

function localIsoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function shiftIsoDate(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatDozensLabel(eggs: number): string {
  const d = eggs / 12;
  return Number.isInteger(d) ? String(d) : d.toFixed(1).replace(/\.0$/, "");
}

export function EconomyScreen() {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const { params, navigate } = useAppRouter();
  const { settings, refreshSummary } = useFlockApp();

  const initialSeg = params.get("segment");
  const initialFilter = params.get("filter");
  const [segment, setSegment] = useState<EconomySegment>(
    initialSeg === "regulars" ||
      initialSeg === "deliveries" ||
      initialSeg === "sales" ||
      initialSeg === "orders" ||
      initialSeg === "buyers" ||
      initialSeg === "expenses"
      ? initialSeg
      : "summary"
  );
  const [period, setPeriod] = useState<EconomyPeriod>("month");
  const [regularFilter, setRegularFilter] = useState<RegularFilter>("all");
  const [regularSort, setRegularSort] = useState<RegularSort>("nextDelivery");
  const [orderFilter, setOrderFilter] = useState<OrderFilter>(
    initialFilter === "unpaid" ? "unpaid" : "all"
  );
  const [weekOffset, setWeekOffset] = useState(0);

  const [buyers, setBuyers] = useState<Buyer[]>([]);
  const [realBuyers, setRealBuyers] = useState<Buyer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [realSales, setRealSales] = useState<Sale[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [deliveryPlans, setDeliveryPlans] = useState<DeliveryPlanEntry[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [coops, setCoops] = useState<Coop[]>([]);
  const [stockSummary, setStockSummary] = useState<EggStockSummary>({
    collectedGross: 0,
    collectedNet: 0,
    available: 0,
    sold: 0,
    reserved: 0,
    consumed: 0,
    broken: 0,
  });
  const [isDemoMode, setIsDemoMode] = useState(false);

  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [cancellingSale, setCancellingSale] = useState<Sale | null>(null);
  const [payingSale, setPayingSale] = useState<Sale | null>(null);
  const [quickOrderOpen, setQuickOrderOpen] = useState(false);
  const [deliveringOrder, setDeliveringOrder] = useState<Order | null>(null);
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null);
  const [buyerModalOpen, setBuyerModalOpen] = useState(false);
  const [buyerDefaultRegular, setBuyerDefaultRegular] = useState(false);
  const [editingBuyer, setEditingBuyer] = useState<Buyer | null>(null);
  const [deletingBuyer, setDeletingBuyer] = useState<Buyer | null>(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);
  const [deliveryTarget, setDeliveryTarget] = useState<{
    buyer: Buyer;
    planId?: string | null;
    scheduledDate?: string | null;
    plannedEggs?: number | null;
    editingSale?: Sale | null;
  } | null>(null);
  const [batchPayBuyer, setBatchPayBuyer] = useState<Buyer | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (
      initialSeg === "summary" ||
      initialSeg === "regulars" ||
      initialSeg === "deliveries" ||
      initialSeg === "sales" ||
      initialSeg === "orders" ||
      initialSeg === "buyers" ||
      initialSeg === "expenses"
    ) {
      setSegment(initialSeg);
    }
  }, [initialSeg]);

  useEffect(() => {
    if (initialFilter === "unpaid") {
      setOrderFilter("unpaid");
    } else if (initialFilter === "all") {
      setOrderFilter("all");
    }
  }, [initialFilter]);

  const loadData = useCallback(async () => {
    const [bList, sList, oList, pList, dpList, eList, cList, stock] = await Promise.all([
      economyRepository.listBuyers(),
      economyRepository.listSales(),
      economyRepository.listOrders(),
      economyRepository.listPayments(),
      economyRepository.listDeliveryPlans(),
      economyRepository.listExpenses(),
      flockRepository.listCoops(settings.demoDataEnabled),
      eggRepository.getStockSummary(settings.demoDataEnabled),
    ]);

    setRealBuyers(bList);
    setRealSales(sList);

    const hasReal =
      bList.length > 0 || sList.length > 0 || oList.length > 0 || eList.length > 0;
    if (!hasReal && settings.demoDataEnabled) {
      const demo = createDemoDataset();
      setBuyers(demo.buyers);
      setSales(demo.sales);
      setOrders(demo.orders);
      setPayments([]);
      setDeliveryPlans([]);
      setExpenses(demo.expenses);
      setIsDemoMode(true);
    } else {
      setBuyers(bList);
      setSales(sList);
      setOrders(oList);
      setPayments(pList);
      setDeliveryPlans(dpList);
      setExpenses(eList);
      setIsDemoMode(false);
    }
    setCoops(cList);
    setStockSummary(stock);
  }, [settings.demoDataEnabled]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const todayIso = localIsoDateOffset(0);
  const tomorrowIso = localIsoDateOffset(1);
  const availableEggs = stockSummary.available;
  const currentMonthPrefix = todayIso.slice(0, 7);

  const periodSales = useMemo(() => {
    if (period === "all") return sales;
    return sales.filter((s) => s.soldAt.startsWith(currentMonthPrefix));
  }, [sales, period, currentMonthPrefix]);

  const periodExpenses = useMemo(() => {
    if (period === "all") return expenses;
    return expenses.filter((e) => e.incurredAt.startsWith(currentMonthPrefix));
  }, [expenses, period, currentMonthPrefix]);

  const summary = useMemo(
    () =>
      computeEconomySummary(
        periodSales,
        periodExpenses,
        orders,
        availableEggs,
        settings.eggPricing
      ),
    [periodSales, periodExpenses, orders, availableEggs, settings.eggPricing]
  );

  const buyerFinancials = useMemo(
    () => computeAllBuyerFinancialSummaries(buyers, sales, payments),
    [buyers, sales, payments]
  );

  const financialByBuyerId = useMemo(
    () => new Map(buyerFinancials.map((f) => [f.buyerId, f])),
    [buyerFinancials]
  );

  const weekReferenceDate = useMemo(
    () => shiftIsoDate(todayIso, weekOffset * 7),
    [todayIso, weekOffset]
  );

  const currentWeekSchedule = useMemo(
    () =>
      generateWeeklyDeliverySchedule({
        buyers,
        deliveryPlans,
        sales,
        availableEggs,
        weekReferenceDate: todayIso,
        todayIso,
      }),
    [buyers, deliveryPlans, sales, availableEggs, todayIso]
  );

  const selectedWeekSchedule = useMemo(
    () =>
      generateWeeklyDeliverySchedule({
        buyers,
        deliveryPlans,
        sales,
        availableEggs,
        weekReferenceDate,
        todayIso,
      }),
    [buyers, deliveryPlans, sales, availableEggs, weekReferenceDate, todayIso]
  );

  const regularsOverview = useMemo(
    () =>
      computeRegularCustomersOverview(buyers, currentWeekSchedule, sales, todayIso),
    [buyers, currentWeekSchedule, sales, todayIso]
  );

  const eggAllocation = useMemo(
    () => computeEggAllocationBreakdown(stockSummary, currentWeekSchedule, sales, orders),
    [stockSummary, currentWeekSchedule, sales, orders]
  );

  const saleById = useMemo(() => new Map(sales.map((s) => [s.id, s])), [sales]);
  const saleByOrderId = useMemo(() => {
    const m = new Map<string, Sale>();
    for (const s of sales) {
      if (!s.deletedAt && !s.isCancelled && s.orderId) {
        m.set(s.orderId, s);
      }
    }
    return m;
  }, [sales]);

  const orderViewData = useMemo(() => {
    const activeOrders = orders.filter(
      (o) => !o.deletedAt && (o.status === "pending" || o.status === "prepared")
    );
    const pendingEggs = activeOrders.reduce((acc, o) => acc + o.eggQuantity, 0);
    const expectedCents = activeOrders.reduce((acc, o) => acc + o.agreedTotalCents, 0);

    const resolveSale = (o: Order): Sale | undefined =>
      (o.saleId ? saleById.get(o.saleId) : undefined) ?? saleByOrderId.get(o.id);

    const filtered = orders.filter((o) => {
      if (o.deletedAt || o.status === "cancelled") return false;
      if (orderFilter === "pending") return o.status === "pending";
      if (orderFilter === "prepared") return o.status === "prepared";
      if (orderFilter === "delivered") return o.status === "delivered";
      if (orderFilter === "unpaid") {
        if (o.status !== "delivered") return false;
        const linked = resolveSale(o);
        return Boolean(linked && !linked.isCancelled && linked.totalCents - linked.paidCents > 0);
      }
      return true;
    });

    const overdue: Order[] = [];
    const today: Order[] = [];
    const tomorrow: Order[] = [];
    const upcoming: Order[] = [];
    const delivered: Order[] = [];

    for (const o of filtered) {
      if (o.status === "delivered") {
        delivered.push(o);
        continue;
      }
      const d = o.dueDate ?? o.orderDate;
      if (d < todayIso) overdue.push(o);
      else if (d === todayIso) today.push(o);
      else if (d === tomorrowIso) tomorrow.push(o);
      else upcoming.push(o);
    }

    const sortByDue = (a: Order, b: Order) => {
      const da = `${a.dueDate ?? a.orderDate} ${a.dueTime ?? ""}`;
      const db = `${b.dueDate ?? b.orderDate} ${b.dueTime ?? ""}`;
      return da.localeCompare(db);
    };
    overdue.sort(sortByDue);
    today.sort(sortByDue);
    tomorrow.sort(sortByDue);
    upcoming.sort(sortByDue);
    delivered.sort((a, b) =>
      (b.deliveredAt ?? b.dueDate ?? b.orderDate).localeCompare(
        a.deliveredAt ?? a.dueDate ?? a.orderDate
      )
    );

    const groups: Array<{
      key: "overdue" | "today" | "tomorrow" | "upcoming" | "delivered";
      title: string;
      items: Order[];
    }> = [];
    if (overdue.length > 0)
      groups.push({ key: "overdue", title: copy.economy.ordersView.groups.overdue, items: overdue });
    if (today.length > 0)
      groups.push({ key: "today", title: copy.economy.ordersView.groups.today, items: today });
    if (tomorrow.length > 0)
      groups.push({
        key: "tomorrow",
        title: copy.economy.ordersView.groups.tomorrow,
        items: tomorrow,
      });
    if (upcoming.length > 0)
      groups.push({
        key: "upcoming",
        title: copy.economy.ordersView.groups.upcoming,
        items: upcoming,
      });
    if (delivered.length > 0)
      groups.push({
        key: "delivered",
        title: copy.economy.ordersView.groups.delivered,
        items: delivered,
      });

    return {
      pendingCount: activeOrders.length,
      pendingEggs,
      pendingDozens: formatDozensLabel(pendingEggs),
      expectedCents,
      groups,
      resolveSale,
    };
  }, [orders, orderFilter, saleById, saleByOrderId, todayIso, tomorrowIso, copy.economy.ordersView.groups]);

  const filteredRegularBuyers = useMemo(() => {
    const regulars = buyers.filter((b) => !b.deletedAt && b.isRegular);
    const weekUpcomingIds = new Set(
      currentWeekSchedule.items
        .filter((i) => i.deliveryStatus === "pending")
        .map((i) => i.buyer.id)
    );

    const filtered = regulars.filter((b) => {
      const fin = financialByBuyerId.get(b.id);
      if (regularFilter === "needs") {
        return b.customerStatus !== "inactive" && b.needState === "needs";
      }
      if (regularFilter === "upcoming") {
        return weekUpcomingIds.has(b.id) || Boolean(b.nextDeliveryDate);
      }
      if (regularFilter === "debt") {
        return (fin?.totalOwedCents ?? 0) > 0;
      }
      if (regularFilter === "paused") {
        return b.needState === "paused" || b.needState === "not_now" || b.customerStatus === "inactive";
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (regularSort === "name") {
        return a.name.localeCompare(b.name);
      }
      if (regularSort === "debt") {
        const da = financialByBuyerId.get(a.id)?.totalOwedCents ?? 0;
        const db = financialByBuyerId.get(b.id)?.totalOwedCents ?? 0;
        if (db !== da) return db - da;
        return a.name.localeCompare(b.name);
      }
      const na = a.nextDeliveryDate ?? "9999-12-31";
      const nb = b.nextDeliveryDate ?? "9999-12-31";
      if (na !== nb) return na.localeCompare(nb);
      return a.name.localeCompare(b.name);
    });
  }, [buyers, regularFilter, regularSort, financialByBuyerId, currentWeekSchedule.items]);

  const weeklyGroupedByDay = useMemo(() => {
    const map = new Map<string, WeeklyDeliveryItem[]>();
    for (const item of selectedWeekSchedule.items) {
      const list = map.get(item.scheduledDate) ?? [];
      list.push(item);
      map.set(item.scheduledDate, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [selectedWeekSchedule.items]);

  const buyerNameById = useMemo(
    () => new Map(buyers.map((b) => [b.id, b.name])),
    [buyers]
  );
  const coopNameById = useMemo(
    () => new Map(coops.map((c) => [c.id, c.name])),
    [coops]
  );

  const chartSeries: LineDatum[] = useMemo(() => {
    const activeSales = periodSales.filter((s) => !s.isCancelled && !s.deletedAt);
    const activeExpenses = periodExpenses.filter((e) => !e.deletedAt);
    const pointsByDate = new Map<string, number>();

    for (const s of activeSales) {
      pointsByDate.set(s.soldAt, (pointsByDate.get(s.soldAt) ?? 0) + s.paidCents);
    }
    for (const e of activeExpenses) {
      pointsByDate.set(e.incurredAt, (pointsByDate.get(e.incurredAt) ?? 0) - e.amountCents);
    }

    const sortedDates = Array.from(pointsByDate.keys()).sort();
    if (sortedDates.length === 0) {
      return [];
    }

    let running = 0;
    const rawSeries = sortedDates.map((dt) => {
      running += pointsByDate.get(dt) ?? 0;
      return {
        label: formatDateShort(dt, locale),
        value: running,
      };
    });

    if (rawSeries.length === 1) {
      return [{ label: "", value: 0 }, ...rawSeries];
    }
    return rawSeries.slice(-9);
  }, [periodSales, periodExpenses, locale]);

  const recentOperations = useMemo(() => {
    type Op =
      | { kind: "sale"; id: string; title: string; date: string; cents: number }
      | { kind: "expense"; id: string; title: string; date: string; cents: number };

    const ops: Op[] = [
      ...periodSales
        .filter((s) => !s.isCancelled && !s.deletedAt)
        .map((s) => ({
          kind: "sale" as const,
          id: s.id,
          title: `${copy.economy.eggSaleTitle}${
            s.buyerId && buyerNameById.get(s.buyerId)
              ? ` · ${buyerNameById.get(s.buyerId)}`
              : ""
          }`,
          date: s.soldAt,
          cents: s.paidCents > 0 ? s.paidCents : s.totalCents,
        })),
      ...periodExpenses
        .filter((e) => !e.deletedAt)
        .map((e) => ({
          kind: "expense" as const,
          id: e.id,
          title: e.title,
          date: e.incurredAt,
          cents: e.amountCents,
        })),
    ];

    return ops.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  }, [periodSales, periodExpenses, copy.economy.eggSaleTitle, buyerNameById]);

  const handleCreateSale = async (values: SaleFormValues) => {
    setFormError(null);
    try {
      await economyRepository.createSale(values);
      setSaleModalOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEconomyError(err, t.economy.errors));
    }
  };

  const handleCancelSale = async () => {
    if (!cancellingSale) return;
    await economyRepository.cancelSale(cancellingSale.id);
    setCancellingSale(null);
    await loadData();
    await refreshSummary();
  };

  const handleRecordPayment = async (
    amountCents: number,
    paidAt: string,
    method: PaymentMethod,
    notes: string
  ) => {
    if (!payingSale) return;
    setFormError(null);
    try {
      await economyRepository.recordPayment({
        saleId: payingSale.id,
        amountCents,
        paidAt,
        method,
        notes,
      });
      setPayingSale(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEconomyError(err, t.economy.errors));
    }
  };

  const handleMarkOrderPrepared = async (order: Order) => {
    if (isDemoMode) return;
    await economyRepository.updateOrderStatus(order.id, "prepared");
    await loadData();
    await refreshSummary();
  };

  const handleConfirmCancelOrder = async () => {
    if (!cancellingOrder || isDemoMode) return;
    await economyRepository.updateOrderStatus(cancellingOrder.id, "cancelled");
    setCancellingOrder(null);
    await loadData();
    await refreshSummary();
  };

  const handleSaveBuyer = async (values: BuyerFormValues) => {
    setFormError(null);
    try {
      if (editingBuyer) {
        await economyRepository.updateBuyer(editingBuyer.id, values);
      } else {
        await economyRepository.createBuyer(values);
      }
      setBuyerModalOpen(false);
      setEditingBuyer(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEconomyError(err, t.economy.errors));
    }
  };

  const handleDeleteBuyer = async () => {
    if (!deletingBuyer) return;
    await economyRepository.deleteBuyer(deletingBuyer.id);
    setDeletingBuyer(null);
    await loadData();
    await refreshSummary();
  };

  const handleCreateExpense = async (values: ExpenseFormValues) => {
    setFormError(null);
    try {
      await economyRepository.createExpense(values);
      setExpenseModalOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEconomyError(err, t.economy.errors));
    }
  };

  const handleDeleteExpense = async () => {
    if (!deletingExpense) return;
    await economyRepository.deleteExpense(deletingExpense.id);
    setDeletingExpense(null);
    await loadData();
    await refreshSummary();
  };

  const handleSubmitDelivery = async (values: DeliveryModalSubmitValues) => {
    if (!deliveryTarget) return;
    setFormError(null);
    try {
      if (deliveryTarget.editingSale) {
        await economyRepository.correctDeliverySale(deliveryTarget.editingSale.id, {
          soldAt: values.soldAt,
          eggQuantity: values.eggQuantity,
          unitPackSize: values.unitPackSize,
          unitPackPriceCents: values.unitPackPriceCents,
          totalCents: values.totalCents,
          notes: values.notes,
        });
      } else {
        await economyRepository.registerRecurringDelivery({
          buyerId: deliveryTarget.buyer.id,
          planId: deliveryTarget.planId ?? undefined,
          scheduledDate: deliveryTarget.scheduledDate ?? undefined,
          soldAt: values.soldAt,
          eggQuantity: values.eggQuantity,
          unitPackSize: values.unitPackSize,
          unitPackPriceCents: values.unitPackPriceCents,
          totalCents: values.totalCents,
          initialPaidCents: values.initialPaidCents,
          paymentMethod: values.paymentMethod,
          notes: values.notes,
          advanceNextDelivery: values.advanceNextDelivery,
        });
      }
      setDeliveryTarget(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEconomyError(err, t.economy.errors));
    }
  };

  const handleTogglePrepStatus = async (
    item: WeeklyDeliveryItem,
    nextStatus: "pending" | "prepared" | "skipped"
  ) => {
    if (isDemoMode) return;
    await economyRepository.setDeliveryPlanPrepStatus({
      buyerId: item.buyer.id,
      scheduledDate: item.scheduledDate,
      prepStatus: nextStatus,
      plannedEggs: item.plannedEggs,
    });
    await loadData();
  };

  const handleSubmitBatchPayment = async (values: {
    totalAmountCents: number;
    saleIds: string[];
    paidAt: string;
    method: PaymentMethod;
    notes: string;
  }) => {
    if (!batchPayBuyer) return;
    setFormError(null);
    try {
      await economyRepository.recordMultiSalePayment({
        buyerId: batchPayBuyer.id,
        totalAmountCents: values.totalAmountCents,
        saleIds: values.saleIds,
        paidAt: values.paidAt,
        method: values.method,
        notes: values.notes,
      });
      setBatchPayBuyer(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEconomyError(err, t.economy.errors));
    }
  };

  const primaryActionLabel =
    segment === "orders"
      ? t.economy.orders.newOrder
      : segment === "buyers" || segment === "regulars"
        ? t.economy.buyers.newBuyer
        : segment === "expenses"
          ? t.economy.expenses.newExpense
          : t.economy.sales.newSale;

  const handlePrimaryAction = () => {
    setFormError(null);
    if (segment === "orders") setQuickOrderOpen(true);
    else if (segment === "buyers" || segment === "regulars") {
      setEditingBuyer(null);
      setBuyerDefaultRegular(segment === "regulars");
      setBuyerModalOpen(true);
    } else if (segment === "expenses") setExpenseModalOpen(true);
    else setSaleModalOpen(true);
  };

  return (
    <div className="flex flex-col min-h-full">
      <AppHeader
        title={t.economy.title}
        leftAction="back"
        rightSlot={
          <button
            type="button"
            onClick={handlePrimaryAction}
            aria-label={primaryActionLabel}
            className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer hover:bg-white/10 active:bg-white/15 transition-colors"
          >
            <Plus size={22} color={palette.headerText} strokeWidth={2.3} />
          </button>
        }
      />

      <ScreenContainer>
        <FlockMenuBanner variant="economia" locale={locale} />

        {/* Segments */}
        <SegmentedControl
          value={segment}
          onChange={setSegment}
          options={[
            { value: "summary", label: t.economy.segments.summary },
            { value: "regulars", label: copy.economy.segments.regulars },
            { value: "deliveries", label: copy.economy.segments.deliveries },
            { value: "sales", label: t.economy.segments.sales },
            { value: "orders", label: t.economy.segments.orders },
            { value: "buyers", label: t.economy.segments.buyers },
            { value: "expenses", label: t.economy.segments.expenses },
          ]}
        />

        {/* SUMMARY */}
        {segment === "summary" ? (
          <div className="flex flex-col gap-4">
            {/* Period Switch */}
            <div className="flex items-center justify-end gap-1.5">
              {(["month", "all"] as EconomyPeriod[]).map((p) => {
                const selected = period === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriod(p)}
                    className="px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors"
                    style={{
                      backgroundColor: selected ? palette.primarySoft : "transparent",
                      color: selected ? palette.primary : palette.textMuted,
                    }}
                  >
                    {p === "month" ? copy.economy.thisMonth : copy.economy.allTime}
                  </button>
                );
              })}
            </div>

            {/* Quick "+ Nuevo pedido" CTA in Summary */}
            <button
              type="button"
              onClick={() => setQuickOrderOpen(true)}
              className="w-full min-h-[48px] px-4 py-3 rounded-2xl text-sm font-extrabold cursor-pointer flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              <span>{copy.economy.ordersView.newOrderCta}</span>
            </button>

            {/* Featured Dark Forest-Green Net Profit Hero Card */}
            <Card variant="hero" className="relative overflow-hidden p-5">
              <FlockNestMotif
                tone="hero"
                className="pointer-events-none absolute -right-4 -bottom-2 w-36 h-auto"
                opacity={0.14}
              />
              <div className="relative z-10 flex items-center gap-4">
                <StackedCoinsVector size={48} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold opacity-85">
                    {t.economy.summary.netProfit}
                  </div>
                  <div className="text-[28px] font-extrabold tracking-tight tabular-nums leading-tight mt-0.5">
                    {formatCents(summary.netProfitCents, locale, settings.currency)}
                  </div>
                  <div className="text-xs font-medium opacity-80 mt-0.5">
                    {period === "month" ? copy.economy.thisMonth : copy.economy.allTime}
                  </div>
                </div>
              </div>
            </Card>

            {/* Smooth Green Area Chart */}
            {chartSeries.length > 0 ? (
              <Card className="p-3.5">
                <EconomyAreaLineChart
                  data={chartSeries}
                  height={110}
                  formatValue={(cents) => formatCents(cents, locale, settings.currency)}
                />
              </Card>
            ) : null}

            {/* 2-Column Sales / Expenses Cards */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSegment("sales")}
                className="text-left cursor-pointer active:scale-[0.98] transition-transform"
              >
                <Card className="p-3.5">
                  <div className="text-xs font-medium" style={{ color: palette.textMuted }}>
                    {copy.economy.salesShort}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <span
                      className="text-[18px] font-extrabold tabular-nums truncate"
                      style={{ color: palette.text }}
                    >
                      {formatCents(summary.totalSalesCollectedCents, locale, settings.currency)}
                    </span>
                    <ArrowUp size={16} color={palette.success} strokeWidth={2.5} className="shrink-0" />
                  </div>
                </Card>
              </button>

              <button
                type="button"
                onClick={() => setSegment("expenses")}
                className="text-left cursor-pointer active:scale-[0.98] transition-transform"
              >
                <Card className="p-3.5">
                  <div className="text-xs font-medium" style={{ color: palette.textMuted }}>
                    {copy.economy.expensesShort}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <span
                      className="text-[18px] font-extrabold tabular-nums truncate"
                      style={{ color: palette.text }}
                    >
                      {formatCents(summary.totalExpensesCents, locale, settings.currency)}
                    </span>
                    <ArrowDown size={16} color={palette.danger} strokeWidth={2.5} className="shrink-0" />
                  </div>
                </Card>
              </button>
            </div>

            {/* Regular Customers + Allocation Strip */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSegment("regulars")}
                className="text-left cursor-pointer active:scale-[0.98] transition-transform"
              >
                <Card variant="accent" className="p-3.5 h-full">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold" style={{ color: palette.primary }}>
                      {copy.economy.regulars.panelTitle}
                    </span>
                    <Repeat size={14} color={palette.primaryMid} />
                  </div>
                  <div
                    className="text-lg font-extrabold tabular-nums mt-1"
                    style={{ color: palette.text }}
                  >
                    {regularsOverview.activeRegularCount} · {regularsOverview.committedDozens}{" "}
                    {copy.economy.regulars.dozensUnit}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: palette.textSecondary }}>
                    {regularsOverview.needingEggsCount} {copy.economy.regulars.needingEggs.toLowerCase()}
                  </div>
                </Card>
              </button>

              <button
                type="button"
                onClick={() => setSegment("deliveries")}
                className="text-left cursor-pointer active:scale-[0.98] transition-transform"
              >
                <Card className="p-3.5 h-full">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold" style={{ color: palette.textMuted }}>
                      {copy.economy.segments.deliveries}
                    </span>
                    <Calendar size={14} color={palette.primaryMid} />
                  </div>
                  <div
                    className="text-lg font-extrabold tabular-nums mt-1"
                    style={{
                      color:
                        currentWeekSchedule.shortageEggs > 0 ? palette.warning : palette.text,
                    }}
                  >
                    {eggAllocation.requestedRecurringEggs} {t.common.eggsUnit}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: palette.textMuted }}>
                    {copy.eggs.reservedOrdersLabel}: {eggAllocation.reservedOrderEggs}
                  </div>
                </Card>
              </button>
            </div>

            <FlockBrandDivider />

            {/* Recent Operations */}
            <div className="flex flex-col gap-2">
              <SectionHeader
                title={copy.economy.recentOps}
                action={
                  <button
                    type="button"
                    onClick={() => setSegment("sales")}
                    className="inline-flex items-center gap-1 text-xs font-bold cursor-pointer hover:opacity-80"
                    style={{ color: palette.primaryMid }}
                  >
                    <span>{copy.economy.seeAll}</span>
                    <ArrowRight size={13} />
                  </button>
                }
              />

              {recentOperations.length > 0 ? (
                <div className="flex flex-col gap-2.5">
                  {recentOperations.map((op) => (
                    <Card key={`${op.kind}-${op.id}`} className="py-3 px-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor:
                                op.kind === "sale" ? palette.primarySoft : palette.dangerSoft,
                            }}
                          >
                            {op.kind === "sale" ? (
                              <ShoppingCart size={17} color={palette.primaryMid} />
                            ) : (
                              <Receipt size={17} color={palette.danger} />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div
                              className="text-[14px] font-bold truncate"
                              style={{ color: palette.text }}
                            >
                              {op.title}
                            </div>
                            <div className="text-xs mt-0.5" style={{ color: palette.textMuted }}>
                              {formatDateShort(op.date, locale)}
                            </div>
                          </div>
                        </div>

                        <span
                          className="text-sm font-extrabold tabular-nums shrink-0"
                          style={{
                            color: op.kind === "sale" ? palette.success : palette.danger,
                          }}
                        >
                          {op.kind === "sale" ? "+" : "-"}
                          {formatCents(op.cents, locale, settings.currency)}
                        </span>
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <FlockEmptyState
                  kind="orders"
                  title={copy.emptyStates.ordersTitle}
                  body={copy.economy.noOps}
                />
              )}
            </div>

            {/* Estimated Stock Value + Receivables & Orders */}
            <Card variant="accent" className="p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold" style={{ color: palette.primary }}>
                    {t.economy.summary.estimatedStockTitle}
                  </div>
                  <div className="text-xs mt-0.5" style={{ color: palette.textSecondary }}>
                    {availableEggs} {t.common.eggsUnit} · {t.economy.summary.estimatedStockNote}
                  </div>
                </div>
                <div
                  className="text-xl font-extrabold tabular-nums"
                  style={{ color: palette.primary }}
                >
                  {formatCents(summary.estimatedStockValueCents, locale, settings.currency)}
                </div>
              </div>
            </Card>

            <div className="grid grid-cols-2 gap-3">
              <Card className="p-3.5">
                <div className="text-xs font-medium" style={{ color: palette.textMuted }}>
                  {t.economy.summary.pendingReceivables}
                </div>
                <div
                  className="text-lg font-extrabold tabular-nums mt-1"
                  style={{
                    color:
                      summary.pendingReceivablesCents > 0 ? palette.warning : palette.text,
                  }}
                >
                  {formatCents(summary.pendingReceivablesCents, locale, settings.currency)}
                </div>
              </Card>
              <button
                type="button"
                onClick={() => setSegment("orders")}
                className="text-left cursor-pointer"
              >
                <Card className="p-3.5">
                  <div className="text-xs font-medium" style={{ color: palette.textMuted }}>
                    {t.economy.summary.pendingOrders}
                  </div>
                  <div
                    className="text-lg font-extrabold tabular-nums mt-1"
                    style={{ color: palette.text }}
                  >
                    {summary.pendingOrdersCount}
                  </div>
                </Card>
              </button>
            </div>

            {buyerFinancials.some((b) => b.totalOwedCents > 0) ? (
              <div className="flex flex-col gap-2">
                <SectionHeader title={t.economy.summary.debtsByBuyer} />
                <Card>
                  <div className="flex flex-col">
                    {buyerFinancials
                      .filter((b) => b.totalOwedCents > 0)
                      .map((b, idx) => (
                        <button
                          key={b.buyerId}
                          type="button"
                          onClick={() => navigate(`/buyers/${b.buyerId}`)}
                          className="w-full flex items-center justify-between py-2.5 text-left cursor-pointer"
                          style={
                            idx > 0 ? { borderTop: `1px solid ${palette.border}` } : undefined
                          }
                        >
                          <span className="text-sm font-bold" style={{ color: palette.text }}>
                            {b.buyerName}
                          </span>
                          <span
                            className="text-sm font-extrabold tabular-nums"
                            style={{ color: palette.warning }}
                          >
                            {formatCents(b.totalOwedCents, locale, settings.currency)}
                          </span>
                        </button>
                      ))}
                  </div>
                </Card>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* REGULAR CUSTOMERS PANEL */}
        {segment === "regulars" ? (
          <div className="flex flex-col gap-4">
            <button
              type="button"
              onClick={() => setQuickOrderOpen(true)}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl text-sm font-extrabold cursor-pointer flex items-center justify-center gap-2 shadow-sm"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              <span>{copy.economy.ordersView.newOrderCta}</span>
            </button>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <MetricTile
                label={copy.economy.regulars.activeCustomers}
                value={regularsOverview.activeRegularCount}
                tone="accent"
              />
              <MetricTile
                label={copy.economy.regulars.needingEggs}
                value={regularsOverview.needingEggsCount}
              />
              <MetricTile
                label={copy.economy.regulars.scheduledDeliveries}
                value={regularsOverview.scheduledUpcomingCount}
              />
              <MetricTile
                label={copy.economy.regulars.pendingDeliveries}
                value={regularsOverview.pendingDeliveriesCount}
                tone={regularsOverview.pendingDeliveriesCount > 0 ? "warning" : "default"}
              />
              <MetricTile
                label={copy.economy.regulars.customersWithDebt}
                value={regularsOverview.customersWithDebtCount}
                tone={regularsOverview.customersWithDebtCount > 0 ? "warning" : "default"}
              />
              <MetricTile
                label={copy.economy.regulars.committedDozens}
                value={`${regularsOverview.committedDozens} ${copy.economy.regulars.dozensUnit}`}
                hint={`${regularsOverview.committedEggs} ${t.common.eggsUnit}`}
                tone="accent"
              />
            </div>

            {/* Filter & Sort controls */}
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(["all", "needs", "upcoming", "debt", "paused"] as RegularFilter[]).map((f) => {
                  const selected = regularFilter === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setRegularFilter(f)}
                      className="px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer"
                      style={{
                        backgroundColor: selected ? palette.primary : palette.surface,
                        borderColor: selected ? palette.primary : palette.border,
                        color: selected ? palette.onPrimary : palette.textSecondary,
                      }}
                    >
                      {copy.economy.regulars.filters[f]}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold" style={{ color: palette.textMuted }}>
                  {copy.economy.regulars.sortLabel}
                </span>
                <div className="flex gap-1.5">
                  {(["nextDelivery", "name", "debt"] as RegularSort[]).map((s) => {
                    const selected = regularSort === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setRegularSort(s)}
                        className="px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer"
                        style={{
                          backgroundColor: selected ? palette.primarySoft : "transparent",
                          color: selected ? palette.primary : palette.textMuted,
                        }}
                      >
                        {copy.economy.regulars.sorts[s]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {filteredRegularBuyers.length > 0 ? (
              <div className="flex flex-col gap-2.5">
                {filteredRegularBuyers.map((buyer) => {
                  const fin = financialByBuyerId.get(buyer.id);
                  const owedCents = fin?.totalOwedCents ?? 0;
                  const usualEggs = getBuyerUsualEggCount(buyer);
                  const needState = buyer.needState ?? "needs";
                  const needTone =
                    needState === "needs"
                      ? "accent"
                      : needState === "paused"
                        ? "warning"
                        : "neutral";

                  return (
                    <Card key={buyer.id} className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => navigate(`/buyers/${buyer.id}`)}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="text-[15px] font-extrabold truncate"
                              style={{ color: palette.text }}
                            >
                              {buyer.name}
                            </span>
                            <Badge
                              label={copy.economy.regulars.needStates[needState]}
                              tone={needTone}
                            />
                            {buyer.customerStatus === "inactive" ? (
                              <Badge
                                label={copy.economy.regulars.customerStatuses.inactive}
                                tone="neutral"
                              />
                            ) : null}
                          </div>

                          <div
                            className="text-xs mt-1 tabular-nums"
                            style={{ color: palette.textSecondary }}
                          >
                            {usualEggs} {t.common.eggsUnit} ·{" "}
                            {copy.economy.regulars.frequencies[buyer.recurrenceFrequency ?? "weekly"]}
                            {buyer.nextDeliveryDate
                              ? ` · ${copy.economy.regulars.nextDeliveryLabel}: ${formatDateShort(
                                  buyer.nextDeliveryDate,
                                  locale
                                )}`
                              : ""}
                          </div>

                          <div
                            className="text-xs mt-1 tabular-nums"
                            style={{
                              color: owedCents > 0 ? palette.warning : palette.textMuted,
                            }}
                          >
                            {owedCents > 0
                              ? `${copy.economy.detail.pendingDebt}: ${formatCents(
                                  owedCents,
                                  locale,
                                  settings.currency
                                )}`
                              : `${copy.economy.detail.totalPaid}: ${formatCents(
                                  fin?.totalPaidCents ?? 0,
                                  locale,
                                  settings.currency
                                )}`}
                          </div>
                        </button>

                        {!isDemoMode ? (
                          <div className="flex flex-col items-end gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setFormError(null);
                                setDeliveryTarget({
                                  buyer,
                                  plannedEggs: usualEggs,
                                  scheduledDate: todayIso,
                                });
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer min-h-[38px]"
                              style={{
                                backgroundColor: palette.primary,
                                color: palette.onPrimary,
                              }}
                            >
                              <PackageCheck size={14} />
                              <span>{copy.economy.delivery.registerButton}</span>
                            </button>

                            {owedCents > 0 ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setFormError(null);
                                  setBatchPayBuyer(buyer);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer"
                                style={{
                                  backgroundColor: palette.warningSoft,
                                  color: palette.warning,
                                }}
                              >
                                <Coins size={12} />
                                <span>{copy.economy.delivery.collectMultiButton}</span>
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <FlockEmptyState
                kind="buyers"
                title={copy.emptyStates.buyersTitle}
                body={copy.economy.regulars.empty}
                actionLabel={t.economy.buyers.newBuyer}
                onAction={() => {
                  setFormError(null);
                  setEditingBuyer(null);
                  setBuyerDefaultRegular(true);
                  setBuyerModalOpen(true);
                }}
              />
            )}
          </div>
        ) : null}

        {/* WEEKLY DELIVERY PLANNER */}
        {segment === "deliveries" ? (
          <div className="flex flex-col gap-4">
            {/* Week Navigator */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setWeekOffset((v) => v - 1)}
                aria-label={copy.economy.planner.prevWeek}
                className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer"
                style={{ backgroundColor: palette.surface, borderColor: palette.border }}
              >
                <ChevronLeft size={18} color={palette.text} />
              </button>

              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className="text-center cursor-pointer px-3 py-1 rounded-full"
                style={{
                  backgroundColor: weekOffset === 0 ? palette.primarySoft : "transparent",
                }}
              >
                <div className="text-xs font-extrabold" style={{ color: palette.primary }}>
                  {copy.economy.planner.currentWeek}
                </div>
                <div className="text-xs font-semibold" style={{ color: palette.textSecondary }}>
                  {formatDateShort(selectedWeekSchedule.weekStart, locale)} –{" "}
                  {formatDateShort(selectedWeekSchedule.weekEnd, locale)}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setWeekOffset((v) => v + 1)}
                aria-label={copy.economy.planner.nextWeek}
                className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer"
                style={{ backgroundColor: palette.surface, borderColor: palette.border }}
              >
                <ChevronRight size={18} color={palette.text} />
              </button>
            </div>

            {/* Week Needed vs Stock Available */}
            <div className="grid grid-cols-2 gap-3">
              <MetricTile
                label={copy.economy.planner.totalNeededWeek}
                value={`${selectedWeekSchedule.totalRemainingEggs} ${t.common.eggsUnit}`}
                hint={`${selectedWeekSchedule.totalPlannedEggs} ${t.common.eggsUnit}`}
              />
              <MetricTile
                label={copy.economy.planner.availableStock}
                value={`${selectedWeekSchedule.availableEggs} ${t.common.eggsUnit}`}
                tone={selectedWeekSchedule.shortageEggs > 0 ? "warning" : "accent"}
              />
            </div>

            {/* Stock Alert / Note (never deducts until actual delivery) */}
            {selectedWeekSchedule.shortageEggs > 0 ? (
              <Card
                className="p-3.5 border"
                style={{
                  backgroundColor: palette.warningSoft,
                  borderColor: palette.warning,
                }}
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle size={18} color={palette.warning} className="shrink-0 mt-0.5" />
                  <p className="text-xs font-bold leading-relaxed" style={{ color: palette.warning }}>
                    {copy.economy.planner.shortageBanner(
                      selectedWeekSchedule.shortageEggs,
                      selectedWeekSchedule.totalRemainingEggs,
                      selectedWeekSchedule.availableEggs
                    )}
                  </p>
                </div>
              </Card>
            ) : (
              <Card variant="accent" className="p-3">
                <p className="text-xs font-semibold" style={{ color: palette.primary }}>
                  {copy.economy.planner.stockReadyNote}
                </p>
              </Card>
            )}

            {/* Day Groups */}
            {weeklyGroupedByDay.length > 0 ? (
              <div className="flex flex-col gap-4">
                {weeklyGroupedByDay.map(([dateIso, dayItems]) => {
                  const dayTotal = dayItems
                    .filter((i) => i.deliveryStatus !== "skipped")
                    .reduce((acc, i) => acc + i.plannedEggs, 0);
                  return (
                    <div key={dateIso} className="flex flex-col gap-2">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-xs font-extrabold" style={{ color: palette.text }}>
                          {formatDateShort(dateIso, locale)}
                        </span>
                        <span
                          className="text-xs font-bold tabular-nums"
                          style={{ color: palette.primaryMid }}
                        >
                          {copy.economy.planner.daySummaryTotal}: {dayTotal} {t.common.eggsUnit}
                        </span>
                      </div>

                      {dayItems.map((item) => {
                        const isDelivered =
                          item.deliveryStatus === "delivered" ||
                          item.deliveryStatus === "partial";
                        const isSkipped = item.deliveryStatus === "skipped";
                        const deliveryTone =
                          item.deliveryStatus === "delivered"
                            ? "accent"
                            : item.deliveryStatus === "partial"
                              ? "warning"
                              : item.deliveryStatus === "skipped"
                                ? "neutral"
                                : item.isOverdue
                                  ? "danger"
                                  : "primary";

                        return (
                          <Card key={item.key} className="p-3.5">
                            <div className="flex items-start justify-between gap-2.5">
                              <button
                                type="button"
                                onClick={() => navigate(`/buyers/${item.buyer.id}`)}
                                className="min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span
                                    className="text-sm font-extrabold truncate"
                                    style={{ color: palette.text }}
                                  >
                                    {item.buyer.name}
                                  </span>
                                  <Badge
                                    label={copy.economy.planner.deliveryStatuses[item.deliveryStatus]}
                                    tone={deliveryTone}
                                  />
                                  {item.isOverdue ? (
                                    <Badge
                                      label={copy.economy.planner.overdueBadge}
                                      tone="danger"
                                    />
                                  ) : null}
                                </div>

                                <div
                                  className="text-xs mt-1 tabular-nums"
                                  style={{ color: palette.textSecondary }}
                                >
                                  {isDelivered
                                    ? `${item.deliveredEggs} / ${item.plannedEggs} ${t.common.eggsUnit}`
                                    : `${item.plannedEggs} ${t.common.eggsUnit}`}
                                  {" · "}
                                  {item.paymentStatus === "unbilled"
                                    ? copy.economy.planner.unbilledBadge
                                    : t.economy.paymentStatuses[item.paymentStatus]}
                                  {!isDelivered && !isSkipped
                                    ? ` · ${copy.economy.planner.prepStatuses[item.prepStatus]}`
                                    : ""}
                                </div>
                              </button>

                              {!isDemoMode && !isDelivered ? (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {!isSkipped ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleTogglePrepStatus(
                                            item,
                                            item.prepStatus === "prepared" ? "pending" : "prepared"
                                          )
                                        }
                                        className="px-2.5 py-1.5 rounded-full border text-[11px] font-bold cursor-pointer min-h-[34px]"
                                        style={{
                                          backgroundColor:
                                            item.prepStatus === "prepared"
                                              ? palette.accentSoft
                                              : palette.surfaceMuted,
                                          borderColor:
                                            item.prepStatus === "prepared"
                                              ? palette.success
                                              : palette.border,
                                          color:
                                            item.prepStatus === "prepared"
                                              ? palette.success
                                              : palette.textSecondary,
                                        }}
                                      >
                                        {item.prepStatus === "prepared"
                                          ? copy.economy.planner.togglePrepared
                                          : copy.economy.planner.togglePending}
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          setFormError(null);
                                          setDeliveryTarget({
                                            buyer: item.buyer,
                                            planId: item.planId,
                                            scheduledDate: item.scheduledDate,
                                            plannedEggs: item.plannedEggs,
                                          });
                                        }}
                                        className="px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer min-h-[34px]"
                                        style={{
                                          backgroundColor: palette.primary,
                                          color: palette.onPrimary,
                                        }}
                                      >
                                        {copy.economy.delivery.registerButton}
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleTogglePrepStatus(item, "pending")}
                                      className="px-2.5 py-1.5 rounded-full border text-[11px] font-bold cursor-pointer"
                                      style={{
                                        backgroundColor: palette.surfaceMuted,
                                        borderColor: palette.border,
                                        color: palette.text,
                                      }}
                                    >
                                      {copy.economy.planner.togglePending}
                                    </button>
                                  )}
                                </div>
                              ) : null}
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ) : (
              <FlockEmptyState
                kind="orders"
                title={copy.economy.segments.deliveries}
                body={copy.economy.planner.noDeliveriesWeek}
              />
            )}
          </div>
        ) : null}

        {/* SALES */}
        {segment === "sales" ? (
          sales.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {sales.map((s) => {
                const buyerName = s.buyerId
                  ? buyerNameById.get(s.buyerId) ?? t.economy.sales.occasionalBuyer
                  : t.economy.sales.occasionalBuyer;
                const remaining = Math.max(0, s.totalCents - s.paidCents);
                return (
                  <Card key={s.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {s.buyerId && s.buyerId !== "occasional" ? (
                            <button
                              type="button"
                              onClick={() => navigate(`/buyers/${s.buyerId}`)}
                              className="text-[15px] font-bold cursor-pointer hover:underline"
                              style={{ color: palette.text }}
                            >
                              {buyerName}
                            </button>
                          ) : (
                            <span className="text-[15px] font-bold" style={{ color: palette.text }}>
                              {buyerName}
                            </span>
                          )}
                          {s.isCancelled ? (
                            <Badge label={t.economy.sales.cancelledBadge} tone="danger" />
                          ) : (
                            <Badge
                              label={t.economy.paymentStatuses[s.paymentStatus]}
                              tone={
                                s.paymentStatus === "paid"
                                  ? "accent"
                                  : s.paymentStatus === "partial"
                                    ? "warning"
                                    : "danger"
                              }
                            />
                          )}
                        </div>
                        <div className="text-xs mt-1" style={{ color: palette.textMuted }}>
                          {formatDateShort(s.soldAt, locale)} · {s.eggQuantity} {t.common.eggsUnit}
                        </div>
                        <div className="text-xs mt-1 tabular-nums" style={{ color: palette.textSecondary }}>
                          {t.economy.sales.paidLabel}:{" "}
                          {formatCents(s.paidCents, locale, settings.currency)}
                          {remaining > 0 && !s.isCancelled
                            ? ` · ${t.economy.sales.pendingLabel}: ${formatCents(remaining, locale, settings.currency)}`
                            : ""}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className="text-base font-extrabold tabular-nums"
                          style={{ color: palette.primary }}
                        >
                          {formatCents(s.totalCents, locale, settings.currency)}
                        </div>
                        {!s.isCancelled && !isDemoMode ? (
                          <div className="flex items-center justify-end gap-1.5 mt-2">
                            {remaining > 0 ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setFormError(null);
                                  setPayingSale(s);
                                }}
                                className="px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer"
                                style={{
                                  backgroundColor: palette.primarySoft,
                                  color: palette.primary,
                                }}
                              >
                                {t.economy.sales.recordPayment}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => setCancellingSale(s)}
                              className="p-1.5 rounded-lg border cursor-pointer"
                              style={{
                                backgroundColor: palette.dangerSoft,
                                borderColor: palette.danger,
                              }}
                              title={t.economy.sales.cancelSale}
                            >
                              <XCircle size={14} color={palette.danger} />
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <FlockEmptyState
              kind="orders"
              title={t.economy.segments.sales}
              body={t.economy.sales.noSales}
              actionLabel={t.economy.sales.newSale}
              onAction={() => {
                setFormError(null);
                setSaleModalOpen(true);
              }}
            />
          )
        ) : null}

        {/* ORDERS */}
        {segment === "orders" ? (
          <div className="flex flex-col gap-4">
            <button
              type="button"
              onClick={() => setQuickOrderOpen(true)}
              className="w-full min-h-[50px] px-4 py-3 rounded-2xl text-sm font-extrabold cursor-pointer flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              <span>{copy.economy.ordersView.newOrderCta}</span>
            </button>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <MetricTile
                label={copy.economy.ordersView.summaryPending}
                value={orderViewData.pendingCount}
                tone="accent"
              />
              <MetricTile
                label={copy.economy.ordersView.summaryEggs}
                value={orderViewData.pendingEggs}
              />
              <MetricTile
                label={copy.economy.ordersView.summaryDozens}
                value={`${orderViewData.pendingDozens} ${copy.economy.regulars.dozensUnit}`}
              />
              <MetricTile
                label={copy.economy.ordersView.summaryExpected}
                value={formatCents(orderViewData.expectedCents, locale, settings.currency)}
                tone="accent"
              />
            </div>

            {/* 5 Order Filters */}
            <div className="flex flex-wrap gap-1.5">
              {(["all", "pending", "prepared", "delivered", "unpaid"] as OrderFilter[]).map(
                (f) => {
                  const selected = orderFilter === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setOrderFilter(f)}
                      className="px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer min-h-[34px]"
                      style={{
                        backgroundColor: selected ? palette.primary : palette.surface,
                        borderColor: selected ? palette.primary : palette.border,
                        color: selected ? palette.onPrimary : palette.textSecondary,
                      }}
                    >
                      {copy.economy.ordersView.filters[f]}
                    </button>
                  );
                }
              )}
            </div>

            {orderViewData.groups.length > 0 ? (
              <div className="flex flex-col gap-4">
                {orderViewData.groups.map((grp) => (
                  <div key={grp.key} className="flex flex-col gap-2">
                    <div className="flex items-center justify-between px-1">
                      <span
                        className="text-xs font-extrabold uppercase tracking-wider"
                        style={{
                          color:
                            grp.key === "overdue"
                              ? palette.danger
                              : grp.key === "today"
                                ? palette.primary
                                : palette.textSecondary,
                        }}
                      >
                        {grp.title} ({grp.items.length})
                      </span>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      {grp.items.map((o) => {
                        const buyerObj =
                          o.buyerId && o.buyerId !== "occasional"
                            ? buyers.find((b) => b.id === o.buyerId) ?? null
                            : null;
                        const buyerName =
                          buyerObj?.name ?? o.buyerNameNote ?? t.economy.sales.occasionalBuyer;
                        const linkedSale = orderViewData.resolveSale(o);
                        const unpaidRemaining = linkedSale
                          ? Math.max(0, linkedSale.totalCents - linkedSale.paidCents)
                          : 0;
                        const displayEggs = o.deliveredEggQuantity ?? o.eggQuantity;

                        return (
                          <Card key={o.id} className="p-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  {buyerObj && !isDemoMode ? (
                                    <button
                                      type="button"
                                      onClick={() => navigate(`/buyers/${buyerObj.id}`)}
                                      className="text-[15px] font-extrabold cursor-pointer hover:underline text-left"
                                      style={{ color: palette.text }}
                                    >
                                      {buyerName}
                                    </button>
                                  ) : (
                                    <span
                                      className="text-[15px] font-extrabold"
                                      style={{ color: palette.text }}
                                    >
                                      {buyerName}
                                    </span>
                                  )}

                                  {o.status === "delivered" && linkedSale ? (
                                    <Badge
                                      label={
                                        linkedSale.paymentStatus === "paid"
                                          ? copy.economy.ordersView.paidBadge
                                          : linkedSale.paymentStatus === "partial"
                                            ? copy.economy.ordersView.partialBadge
                                            : copy.economy.ordersView.unpaidBadge
                                      }
                                      tone={
                                        linkedSale.paymentStatus === "paid"
                                          ? "accent"
                                          : linkedSale.paymentStatus === "partial"
                                            ? "warning"
                                            : "danger"
                                      }
                                    />
                                  ) : (
                                    <Badge
                                      label={t.economy.orders.statuses[o.status]}
                                      tone={
                                        o.status === "delivered"
                                          ? "accent"
                                          : o.status === "prepared"
                                            ? "primary"
                                            : grp.key === "overdue"
                                              ? "danger"
                                              : "warning"
                                      }
                                    />
                                  )}
                                </div>

                                <div
                                  className="text-xs font-semibold mt-1 tabular-nums"
                                  style={{ color: palette.textSecondary }}
                                >
                                  {displayEggs} {t.common.eggsUnit} ({formatDozensLabel(displayEggs)}{" "}
                                  {copy.economy.regulars.dozensUnit}) ·{" "}
                                  {o.status === "delivered" && o.deliveredAt
                                    ? `${copy.economy.ordersView.deliveredOnLabel} ${formatDateShort(o.deliveredAt, locale)}`
                                    : formatDateShort(o.dueDate ?? o.orderDate, locale)}
                                  {o.dueTime ? ` · ${o.dueTime}` : ""}
                                </div>

                                {o.notes ? (
                                  <p
                                    className="text-xs mt-1 leading-snug"
                                    style={{ color: palette.textMuted }}
                                  >
                                    {o.notes}
                                  </p>
                                ) : null}

                                {o.status === "delivered" && unpaidRemaining > 0 ? (
                                  <div
                                    className="text-xs font-bold mt-1 tabular-nums"
                                    style={{ color: palette.warning }}
                                  >
                                    {t.economy.sales.pendingLabel}:{" "}
                                    {formatCents(unpaidRemaining, locale, settings.currency)}
                                  </div>
                                ) : null}
                              </div>

                              <div
                                className="text-base font-extrabold tabular-nums shrink-0"
                                style={{ color: palette.primary }}
                              >
                                {formatCents(o.agreedTotalCents, locale, settings.currency)}
                              </div>
                            </div>

                            {!isDemoMode ? (
                              <div className="flex flex-wrap items-center gap-2 mt-3">
                                {o.status === "pending" || o.status === "prepared" ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => setDeliveringOrder(o)}
                                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer min-h-[42px]"
                                      style={{
                                        backgroundColor: palette.primary,
                                        color: palette.onPrimary,
                                      }}
                                    >
                                      <PackageCheck size={15} />
                                      <span>{copy.economy.ordersView.deliverCta}</span>
                                    </button>
                                    {o.status === "pending" ? (
                                      <button
                                        type="button"
                                        onClick={() => handleMarkOrderPrepared(o)}
                                        className="px-3 py-2 rounded-xl text-xs font-bold cursor-pointer min-h-[40px]"
                                        style={{
                                          backgroundColor: palette.primarySoft,
                                          color: palette.primary,
                                        }}
                                      >
                                        {copy.economy.ordersView.markPreparedCta}
                                      </button>
                                    ) : null}
                                    <button
                                      type="button"
                                      onClick={() => setCancellingOrder(o)}
                                      className="px-3 py-2 rounded-xl text-xs font-bold cursor-pointer min-h-[40px]"
                                      style={{
                                        backgroundColor: palette.dangerSoft,
                                        color: palette.danger,
                                      }}
                                    >
                                      {copy.economy.ordersView.cancelCta}
                                    </button>
                                  </>
                                ) : o.status === "delivered" &&
                                  linkedSale &&
                                  !linkedSale.isCancelled &&
                                  unpaidRemaining > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setFormError(null);
                                      setPayingSale(linkedSale);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer min-h-[42px]"
                                    style={{
                                      backgroundColor: palette.warning,
                                      color: "#FFFFFF",
                                    }}
                                  >
                                    <Coins size={15} />
                                    <span>{copy.economy.ordersView.collectCta}</span>
                                  </button>
                                ) : null}
                              </div>
                            ) : null}
                          </Card>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <FlockEmptyState
                kind="orders"
                title={copy.emptyStates.ordersTitle}
                body={copy.economy.ordersView.emptyAll}
                actionLabel={copy.economy.ordersView.newOrderCta}
                onAction={() => setQuickOrderOpen(true)}
              />
            )}
          </div>
        ) : null}

        {/* BUYERS */}
        {segment === "buyers" ? (
          buyers.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {buyers.map((buyer) => {
                const fin = financialByBuyerId.get(buyer.id);
                const totalPurchasedCents = fin?.totalPurchasedCents ?? 0;
                const pendingDebtCents = fin?.totalOwedCents ?? 0;
                return (
                  <Card key={buyer.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => navigate(`/buyers/${buyer.id}`)}
                        className="flex items-start gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                          style={{ backgroundColor: palette.primarySoft }}
                        >
                          <User size={17} color={palette.primary} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="text-[15px] font-bold truncate"
                              style={{ color: palette.text }}
                            >
                              {buyer.name}
                            </span>
                            {buyer.isRegular ? (
                              <Badge label={copy.economy.regulars.regularBadge} tone="primary" />
                            ) : null}
                          </div>
                          <div className="text-xs" style={{ color: palette.textMuted }}>
                            {[buyer.phone, buyer.email, buyer.addressNote].filter(Boolean).join(" · ") ||
                              "—"}
                          </div>
                          <div
                            className="text-xs mt-1 tabular-nums"
                            style={{ color: palette.textSecondary }}
                          >
                            {t.economy.buyers.totalPurchased}:{" "}
                            {formatCents(totalPurchasedCents, locale, settings.currency)}
                            {pendingDebtCents > 0
                              ? ` · ${t.economy.buyers.pendingDebt}: ${formatCents(
                                  pendingDebtCents,
                                  locale,
                                  settings.currency
                                )}`
                              : ""}
                          </div>
                        </div>
                      </button>
                      {!isDemoMode ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setFormError(null);
                              setBuyerDefaultRegular(Boolean(buyer.isRegular));
                              setEditingBuyer(buyer);
                              setBuyerModalOpen(true);
                            }}
                            className="p-2 rounded-xl border cursor-pointer"
                            style={{
                              backgroundColor: palette.surfaceMuted,
                              borderColor: palette.border,
                            }}
                          >
                            <Edit3 size={14} color={palette.primary} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingBuyer(buyer)}
                            className="p-2 rounded-xl border cursor-pointer"
                            style={{
                              backgroundColor: palette.dangerSoft,
                              borderColor: palette.danger,
                            }}
                          >
                            <Trash2 size={14} color={palette.danger} />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <FlockEmptyState
              kind="buyers"
              title={copy.emptyStates.buyersTitle}
              body={copy.emptyStates.buyersBody}
              actionLabel={t.economy.buyers.newBuyer}
              onAction={() => {
                setFormError(null);
                setEditingBuyer(null);
                setBuyerDefaultRegular(false);
                setBuyerModalOpen(true);
              }}
            />
          )
        ) : null}

        {/* EXPENSES */}
        {segment === "expenses" ? (
          expenses.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {expenses.map((ex) => (
                <Card key={ex.id} className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[15px] font-bold" style={{ color: palette.text }}>
                          {ex.title}
                        </span>
                        <Badge
                          label={ex.customCategory || t.economy.expenses.categories[ex.category]}
                        />
                        {ex.sourceMovementId ? (
                          <Badge label={t.economy.expenses.autoLinkedBadge} tone="primary" />
                        ) : null}
                      </div>
                      <div className="text-xs mt-1" style={{ color: palette.textMuted }}>
                        {formatDateShort(ex.incurredAt, locale)}
                        {ex.coopId ? ` · ${coopNameById.get(ex.coopId) ?? ""}` : ""}
                        {ex.supplier ? ` · ${ex.supplier}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className="text-sm font-extrabold tabular-nums"
                        style={{ color: palette.danger }}
                      >
                        -{formatCents(ex.amountCents, locale, settings.currency)}
                      </span>
                      {!isDemoMode ? (
                        <button
                          type="button"
                          onClick={() => setDeletingExpense(ex)}
                          className="p-2 rounded-xl border cursor-pointer"
                          style={{
                            backgroundColor: palette.dangerSoft,
                            borderColor: palette.danger,
                          }}
                        >
                          <Trash2 size={14} color={palette.danger} />
                        </button>
                      ) : null}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <FlockEmptyState
              kind="expenses"
              title={copy.emptyStates.expensesTitle}
              body={copy.emptyStates.expensesBody}
              actionLabel={t.economy.expenses.newExpense}
              onAction={() => {
                setFormError(null);
                setExpenseModalOpen(true);
              }}
            />
          )
        ) : null}

        <SaleFormModal
          visible={saleModalOpen}
          availableEggs={availableEggs}
          pricing={settings.eggPricing}
          buyers={buyers}
          errorMessage={formError}
          onSubmit={handleCreateSale}
          onClose={() => setSaleModalOpen(false)}
        />

        <ConfirmDeleteModal
          visible={Boolean(cancellingSale)}
          title={t.economy.sales.cancelSale}
          message={t.economy.sales.cancelSaleConfirm}
          confirmLabel={t.economy.sales.cancelSale}
          cancelLabel={t.flock.actions.cancel}
          onConfirm={handleCancelSale}
          onCancel={() => setCancellingSale(null)}
        />

        <PaymentModal
          visible={Boolean(payingSale)}
          sale={payingSale}
          errorMessage={formError}
          onSubmit={handleRecordPayment}
          onClose={() => setPayingSale(null)}
        />

        <QuickOrderModal
          visible={quickOrderOpen}
          buyers={realBuyers}
          sales={realSales}
          pricing={settings.eggPricing}
          availableEggs={availableEggs}
          reservedEggs={isDemoMode ? 0 : orderViewData.pendingEggs}
          onOrderSaved={async () => {
            await loadData();
            await refreshSummary();
          }}
          onBuyerCreated={async () => {
            await loadData();
          }}
          onClose={() => setQuickOrderOpen(false)}
        />

        <OrderDeliveryModal
          visible={Boolean(deliveringOrder)}
          order={deliveringOrder}
          buyer={
            deliveringOrder?.buyerId && deliveringOrder.buyerId !== "occasional"
              ? buyers.find((b) => b.id === deliveringOrder.buyerId) ?? null
              : null
          }
          availableEggs={availableEggs}
          currency={settings.currency}
          onCompleted={async () => {
            await loadData();
            await refreshSummary();
          }}
          onClose={() => setDeliveringOrder(null)}
        />

        <ConfirmDeleteModal
          visible={Boolean(cancellingOrder)}
          title={copy.economy.ordersView.cancelCta}
          message={copy.economy.ordersView.cancelConfirm}
          confirmLabel={copy.economy.ordersView.cancelCta}
          cancelLabel={t.flock.actions.cancel}
          onConfirm={handleConfirmCancelOrder}
          onCancel={() => setCancellingOrder(null)}
        />

        <BuyerFormModal
          visible={buyerModalOpen}
          initialBuyer={editingBuyer}
          defaultRegular={buyerDefaultRegular}
          pricing={settings.eggPricing}
          errorMessage={formError}
          onSubmit={handleSaveBuyer}
          onClose={() => {
            setBuyerModalOpen(false);
            setEditingBuyer(null);
          }}
        />

        <DeliveryModal
          visible={Boolean(deliveryTarget)}
          buyer={deliveryTarget?.buyer ?? null}
          availableEggs={availableEggs}
          pricing={settings.eggPricing}
          plannedEggs={deliveryTarget?.plannedEggs}
          scheduledDate={deliveryTarget?.scheduledDate}
          editingSale={deliveryTarget?.editingSale}
          errorMessage={formError}
          onSubmit={handleSubmitDelivery}
          onClose={() => setDeliveryTarget(null)}
        />

        <BatchPaymentModal
          visible={Boolean(batchPayBuyer)}
          buyer={batchPayBuyer}
          unpaidSales={
            batchPayBuyer
              ? sales.filter(
                  (s) =>
                    !s.deletedAt &&
                    !s.isCancelled &&
                    s.buyerId === batchPayBuyer.id &&
                    s.totalCents - s.paidCents > 0
                )
              : []
          }
          errorMessage={formError}
          onSubmit={handleSubmitBatchPayment}
          onClose={() => setBatchPayBuyer(null)}
        />

        <ConfirmDeleteModal
          visible={Boolean(deletingBuyer)}
          title={t.flock.actions.delete}
          message={t.economy.buyers.deleteBuyerConfirm}
          confirmLabel={t.flock.actions.delete}
          cancelLabel={t.flock.actions.cancel}
          onConfirm={handleDeleteBuyer}
          onCancel={() => setDeletingBuyer(null)}
        />

        <ExpenseFormModal
          visible={expenseModalOpen}
          coops={coops}
          errorMessage={formError}
          onSubmit={handleCreateExpense}
          onClose={() => setExpenseModalOpen(false)}
        />

        <ConfirmDeleteModal
          visible={Boolean(deletingExpense)}
          title={t.flock.actions.delete}
          message={t.economy.expenses.deleteExpenseConfirm}
          confirmLabel={t.flock.actions.delete}
          cancelLabel={t.flock.actions.cancel}
          onConfirm={handleDeleteExpense}
          onCancel={() => setDeletingExpense(null)}
        />
      </ScreenContainer>
    </div>
  );
}
