import {
  Calendar,
  CheckCircle2,
  Coins,
  Edit3,
  History,
  PackageCheck,
  Phone,
  Plus,
  ShoppingCart,
  SlidersHorizontal,
  XCircle,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlockBrandDivider,
  FlockEmptyState,
} from "../components/brand/FlockBrandSystem";
import { BatchPaymentModal } from "../components/economy/BatchPaymentModal";
import { BuyerFormModal, type BuyerFormValues } from "../components/economy/BuyerFormModal";
import { DeliveryModal, type DeliveryModalSubmitValues } from "../components/economy/DeliveryModal";
import { OrderDeliveryModal } from "../components/economy/OrderDeliveryModal";
import { QuickOrderModal } from "../components/economy/QuickOrderModal";
import { ConfirmDeleteModal } from "../components/flock/ConfirmDeleteModal";
import { AppHeader } from "../components/ui/AppHeader";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { MetricTile } from "../components/ui/MetricTile";
import { ScreenContainer } from "../components/ui/ScreenContainer";
import { SectionHeader } from "../components/ui/SectionHeader";
import { createDemoDataset } from "../core/database/demoSeed";
import {
  computeBuyerFinancialSummary,
  computeBuyerTimeline,
  economyRepository,
  getBuyerUsualEggCount,
} from "../core/database/economyRepository";
import { eggRepository } from "../core/database/eggRepository";
import type {
  Buyer,
  BuyerHistoryEvent,
  CustomerNeedState,
  Order,
  Payment,
  PaymentMethod,
  Sale,
} from "../core/models";
import { useAppRouter } from "../core/navigation/RouterContext";
import { useFlockApp } from "../core/state/FlockAppContext";
import { mapEconomyError } from "../core/utils/errorMessages";
import { formatCents, formatDateShort } from "../core/utils/formatting";
import { useTranslation } from "../i18n/I18nProvider";
import { getUiCopy } from "../i18n/uiCopy";
import { useFlockTheme } from "../theme/ThemeProvider";

interface BuyerDetailScreenProps {
  buyerId: string;
}

type HistoryFilterMode = "all" | "month" | "year" | "custom";

export function BuyerDetailScreen({ buyerId }: BuyerDetailScreenProps) {
  const { goBack } = useAppRouter();
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const { settings, refreshSummary } = useFlockApp();

  const [buyer, setBuyer] = useState<Buyer | null>(null);
  const [allBuyers, setAllBuyers] = useState<Buyer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [events, setEvents] = useState<BuyerHistoryEvent[]>([]);
  const [availableEggs, setAvailableEggs] = useState(0);
  const [isDemoBuyer, setIsDemoBuyer] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [defaultRegularModal, setDefaultRegularModal] = useState(false);
  const [quickOrderOpen, setQuickOrderOpen] = useState(false);
  const [deliveryModalOpen, setDeliveryModalOpen] = useState(false);
  const [deliveringOrder, setDeliveringOrder] = useState<Order | null>(null);
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null);
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [batchPayOpen, setBatchPayOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [historyMode, setHistoryMode] = useState<HistoryFilterMode>("all");
  const [filterMonth, setFilterMonth] = useState(new Date().toISOString().slice(0, 7));
  const [filterYear, setFilterYear] = useState(new Date().toISOString().slice(0, 4));
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const loadData = useCallback(async () => {
    const [bList, sList, oList, pList, eList, stock] = await Promise.all([
      economyRepository.listBuyers(),
      economyRepository.listSales(),
      economyRepository.listOrders(),
      economyRepository.listPayments(),
      economyRepository.listBuyerHistoryEvents(buyerId),
      eggRepository.getStockSummary(settings.demoDataEnabled),
    ]);

    setAllBuyers(bList);
    const realMatch = bList.find((b) => b.id === buyerId);
    if (!realMatch && buyerId.startsWith("demo-") && settings.demoDataEnabled) {
      const demo = createDemoDataset();
      setBuyer(demo.buyers.find((b) => b.id === buyerId) ?? null);
      setSales(demo.sales);
      setOrders(demo.orders);
      setPayments([]);
      setEvents([]);
      setIsDemoBuyer(true);
    } else {
      setBuyer(realMatch ?? null);
      setSales(sList);
      setOrders(oList);
      setPayments(pList);
      setEvents(eList);
      setIsDemoBuyer(false);
    }
    setAvailableEggs(stock.available);
  }, [buyerId, settings.demoDataEnabled]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const financial = useMemo(() => {
    if (!buyer) return null;
    return computeBuyerFinancialSummary(buyer, sales, payments);
  }, [buyer, sales, payments]);

  const openBuyerOrders = useMemo(() => {
    if (!buyer) return [];
    return orders
      .filter(
        (o) =>
          !o.deletedAt &&
          o.buyerId === buyer.id &&
          (o.status === "pending" || o.status === "prepared")
      )
      .sort((a, b) => (a.dueDate ?? a.orderDate).localeCompare(b.dueDate ?? b.orderDate));
  }, [buyer, orders]);

  const totalPendingOrderEggs = useMemo(() => {
    if (isDemoBuyer) return 0;
    return orders
      .filter(
        (o) =>
          !o.deletedAt &&
          (o.status === "pending" || o.status === "prepared")
      )
      .reduce((acc, o) => acc + o.eggQuantity, 0);
  }, [isDemoBuyer, orders]);

  const unpaidSales = useMemo(() => {
    if (!buyer) return [];
    return sales
      .filter(
        (s) =>
          !s.deletedAt &&
          !s.isCancelled &&
          s.buyerId === buyer.id &&
          s.totalCents - s.paidCents > 0
      )
      .sort((a, b) => a.soldAt.localeCompare(b.soldAt));
  }, [buyer, sales]);

  const timeline = useMemo(() => {
    const filter =
      historyMode === "month"
        ? { month: filterMonth }
        : historyMode === "year"
          ? { year: filterYear }
          : historyMode === "custom"
            ? {
                fromDate: fromDate || undefined,
                toDate: toDate || undefined,
              }
            : undefined;
    return computeBuyerTimeline({
      buyerId,
      orders,
      sales,
      payments,
      events,
      filter,
    });
  }, [buyerId, orders, sales, payments, events, historyMode, filterMonth, filterYear, fromDate, toDate]);

  const handleSaveBuyer = async (values: BuyerFormValues) => {
    if (!buyer || isDemoBuyer) return;
    setFormError(null);
    try {
      await economyRepository.updateBuyer(buyer.id, values);
      setEditModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(mapEconomyError(err, t.economy.errors));
    }
  };

  const handleNeedChange = async (nextState: CustomerNeedState) => {
    if (!buyer || isDemoBuyer || buyer.needState === nextState) return;
    await economyRepository.updateBuyer(buyer.id, { needState: nextState });
    await loadData();
    await refreshSummary();
  };

  const handleSubmitDelivery = async (values: DeliveryModalSubmitValues) => {
    if (!buyer || isDemoBuyer) return;
    setFormError(null);
    try {
      if (editingSale) {
        await economyRepository.correctDeliverySale(editingSale.id, {
          soldAt: values.soldAt,
          eggQuantity: values.eggQuantity,
          unitPackSize: values.unitPackSize,
          unitPackPriceCents: values.unitPackPriceCents,
          totalCents: values.totalCents,
          notes: values.notes,
        });
      } else {
        await economyRepository.registerRecurringDelivery({
          buyerId: buyer.id,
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
      setDeliveryModalOpen(false);
      setEditingSale(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEconomyError(err, t.economy.errors));
    }
  };

  const handleMarkSinglePaid = async (sale: Sale) => {
    if (isDemoBuyer) return;
    const remaining = Math.max(0, sale.totalCents - sale.paidCents);
    if (remaining <= 0) return;
    await economyRepository.recordPayment({
      saleId: sale.id,
      amountCents: remaining,
      paidAt: new Date().toISOString().slice(0, 10),
      method: buyer?.defaultPaymentMethod ?? "cash",
    });
    await loadData();
    await refreshSummary();
  };

  const handleConfirmCancelOrder = async () => {
    if (!cancellingOrder || isDemoBuyer) return;
    await economyRepository.updateOrderStatus(cancellingOrder.id, "cancelled");
    setCancellingOrder(null);
    await loadData();
    await refreshSummary();
  };

  const handleSubmitBatchPayment = async (values: {
    totalAmountCents: number;
    saleIds: string[];
    paidAt: string;
    method: PaymentMethod;
    notes: string;
  }) => {
    if (!buyer || isDemoBuyer) return;
    setFormError(null);
    try {
      await economyRepository.recordMultiSalePayment({
        buyerId: buyer.id,
        totalAmountCents: values.totalAmountCents,
        saleIds: values.saleIds,
        paidAt: values.paidAt,
        method: values.method,
        notes: values.notes,
      });
      setBatchPayOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEconomyError(err, t.economy.errors));
    }
  };

  if (!buyer || !financial) {
    return (
      <div className="flex flex-col min-h-full">
        <AppHeader title={copy.economy.detail.title} leftAction="back" />
        <ScreenContainer>
          <FlockEmptyState
            kind="buyers"
            title={copy.emptyStates.buyersTitle}
            body={copy.emptyStates.buyersBody}
            actionLabel={t.flock.actions.cancel}
            onAction={goBack}
          />
        </ScreenContainer>
      </div>
    );
  }

  const usualEggs = getBuyerUsualEggCount(buyer);
  const agreedPackSize = buyer.agreedPackSize || settings.eggPricing.packSize;
  const agreedPackPrice =
    buyer.agreedPackPriceCents !== null && buyer.agreedPackPriceCents !== undefined
      ? buyer.agreedPackPriceCents
      : settings.eggPricing.packPriceCents;

  return (
    <div className="flex flex-col min-h-full">
      <AppHeader
        title={buyer.name}
        leftAction="back"
        rightSlot={
          !isDemoBuyer ? (
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setDefaultRegularModal(Boolean(buyer.isRegular));
                setEditModalOpen(true);
              }}
              aria-label={copy.economy.detail.editCustomer}
              className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer hover:bg-white/10 active:bg-white/15 transition-colors"
            >
              <Edit3 size={19} color={palette.headerText} strokeWidth={2.2} />
            </button>
          ) : undefined
        }
      />

      <ScreenContainer>
        {/* Profile Header + Need Control */}
        <Card className="p-4 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-lg font-extrabold" style={{ color: palette.text }}>
                  {buyer.name}
                </span>
                {buyer.isRegular ? (
                  <Badge label={copy.economy.regulars.regularBadge} tone="primary" />
                ) : null}
                {buyer.customerStatus === "inactive" ? (
                  <Badge
                    label={copy.economy.regulars.customerStatuses.inactive}
                    tone="neutral"
                  />
                ) : null}
              </div>

              <div
                className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs mt-1.5"
                style={{ color: palette.textMuted }}
              >
                {buyer.phone ? (
                  <span className="inline-flex items-center gap-1">
                    <Phone size={12} />
                    {buyer.phone}
                  </span>
                ) : null}
                {buyer.registeredAt ? (
                  <span>
                    {copy.economy.regulars.registeredSinceLabel}:{" "}
                    {formatDateShort(buyer.registeredAt, locale)}
                  </span>
                ) : null}
                {buyer.addressNote ? <span>{buyer.addressNote}</span> : null}
                {buyer.defaultPaymentMethod ? (
                  <span>
                    {copy.economy.detail.defaultPaymentMethodLabel}:{" "}
                    {t.economy.paymentMethods[buyer.defaultPaymentMethod]}
                  </span>
                ) : null}
              </div>

              {buyer.notes ? (
                <p className="text-xs mt-2 leading-relaxed" style={{ color: palette.textSecondary }}>
                  {buyer.notes}
                </p>
              ) : null}
            </div>
          </div>

          {/* Need state 3-way switch (keeps recurring setup even when not needing or paused) */}
          {buyer.isRegular && !isDemoBuyer ? (
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {(["needs", "not_now", "paused"] as CustomerNeedState[]).map((ns) => {
                const selected = (buyer.needState ?? "needs") === ns;
                const activeBg =
                  ns === "needs"
                    ? palette.primary
                    : ns === "paused"
                      ? palette.warning
                      : palette.textSecondary;
                return (
                  <button
                    key={ns}
                    type="button"
                    onClick={() => handleNeedChange(ns)}
                    className="min-h-[40px] py-1.5 px-2 rounded-xl border text-[11px] font-bold cursor-pointer text-center transition-colors"
                    style={{
                      backgroundColor: selected ? activeBg : palette.surfaceMuted,
                      borderColor: selected ? activeBg : palette.border,
                      color: selected ? palette.onPrimary : palette.textSecondary,
                    }}
                  >
                    {copy.economy.regulars.needStates[ns]}
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Quick primary actions: NUEVO PEDIDO, REGISTRAR ENTREGA, REGISTRAR COBRO */}
          {!isDemoBuyer ? (
            <div className="flex flex-col gap-2 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setQuickOrderOpen(true);
                  }}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
                >
                  <Plus size={16} strokeWidth={2.5} />
                  <span>{copy.economy.detail.newOrderBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setEditingSale(null);
                    setDeliveryModalOpen(true);
                  }}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-extrabold cursor-pointer hover:opacity-90"
                  style={{
                    backgroundColor: palette.primarySoft,
                    borderColor: palette.primary,
                    color: palette.primary,
                  }}
                >
                  <PackageCheck size={16} />
                  <span>{copy.economy.detail.registerDeliveryBtn}</span>
                </button>

                <button
                  type="button"
                  disabled={financial.totalOwedCents <= 0}
                  onClick={() => {
                    setFormError(null);
                    setBatchPayOpen(true);
                  }}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-extrabold cursor-pointer disabled:opacity-45 disabled:cursor-default"
                  style={{
                    backgroundColor:
                      financial.totalOwedCents > 0 ? palette.warningSoft : palette.surfaceMuted,
                    borderColor:
                      financial.totalOwedCents > 0 ? palette.warning : palette.border,
                    color:
                      financial.totalOwedCents > 0 ? palette.warning : palette.textMuted,
                  }}
                >
                  <Coins size={16} />
                  <span>{copy.economy.detail.recordCollectionBtn}</span>
                </button>
              </div>

              {!buyer.isRegular ? (
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setDefaultRegularModal(true);
                    setEditModalOpen(true);
                  }}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer"
                  style={{
                    backgroundColor: palette.surfaceMuted,
                    borderColor: palette.border,
                    color: palette.primary,
                  }}
                >
                  <SlidersHorizontal size={14} />
                  <span>{copy.economy.regulars.convertToRegular}</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </Card>

        {/* Recurring Configuration Summary */}
        {buyer.isRegular ? (
          <Card variant="accent" className="p-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div style={{ color: palette.textMuted }}>
                  {copy.economy.regulars.usualOrderLabel}
                </div>
                <div className="font-extrabold text-sm mt-0.5 tabular-nums" style={{ color: palette.text }}>
                  {buyer.usualQuantity ?? usualEggs}{" "}
                  {copy.economy.regulars.units[buyer.quantityUnit ?? "eggs"]} ({usualEggs}{" "}
                  {t.common.eggsUnit})
                </div>
              </div>

              <div>
                <div style={{ color: palette.textMuted }}>
                  {copy.economy.form.frequencyLabel}
                </div>
                <div className="font-extrabold text-sm mt-0.5" style={{ color: palette.text }}>
                  {copy.economy.regulars.frequencies[buyer.recurrenceFrequency ?? "weekly"]}
                  {buyer.preferredDayOfWeek !== null && buyer.preferredDayOfWeek !== undefined
                    ? ` · ${copy.economy.regulars.weekdays[buyer.preferredDayOfWeek]}`
                    : ""}
                </div>
              </div>

              <div>
                <div style={{ color: palette.textMuted }}>
                  {copy.economy.regulars.agreedPriceLabel}
                </div>
                <div className="font-extrabold text-sm mt-0.5 tabular-nums" style={{ color: palette.primary }}>
                  {formatCents(agreedPackPrice, locale, settings.currency)} / {agreedPackSize}{" "}
                  {t.common.eggsUnit}
                </div>
              </div>

              <div>
                <div style={{ color: palette.textMuted }}>
                  {copy.economy.regulars.nextDeliveryLabel}
                </div>
                <div className="font-extrabold text-sm mt-0.5" style={{ color: palette.text }}>
                  {buyer.nextDeliveryDate
                    ? formatDateShort(buyer.nextDeliveryDate, locale)
                    : copy.economy.regulars.noDateYet}
                </div>
              </div>

              <div>
                <div style={{ color: palette.textMuted }}>
                  {copy.economy.regulars.lastPurchaseLabel}
                </div>
                <div className="font-bold mt-0.5" style={{ color: palette.textSecondary }}>
                  {financial.lastPurchaseAt
                    ? formatDateShort(financial.lastPurchaseAt, locale)
                    : copy.economy.regulars.noDateYet}
                </div>
              </div>

              <div>
                <div style={{ color: palette.textMuted }}>
                  {copy.economy.detail.lastPayment}
                </div>
                <div className="font-bold mt-0.5" style={{ color: palette.textSecondary }}>
                  {financial.lastPaymentAt
                    ? formatDateShort(financial.lastPaymentAt, locale)
                    : copy.economy.regulars.noDateYet}
                </div>
              </div>
            </div>
          </Card>
        ) : null}

        {/* Financial State Summary */}
        <div className="flex flex-col gap-2">
          <SectionHeader title={copy.economy.detail.financialTitle} />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <MetricTile
              label={copy.economy.detail.totalBought}
              value={formatCents(financial.totalPurchasedCents, locale, settings.currency)}
              hint={`${financial.totalEggsPurchased} ${t.common.eggsUnit}`}
            />
            <MetricTile
              label={copy.economy.detail.totalPaid}
              value={formatCents(financial.totalPaidCents, locale, settings.currency)}
              tone="accent"
            />
            <MetricTile
              label={copy.economy.detail.pendingDebt}
              value={formatCents(financial.totalOwedCents, locale, settings.currency)}
              tone={financial.totalOwedCents > 0 ? "warning" : "default"}
            />
            <MetricTile
              label={copy.economy.detail.lastPayment}
              value={
                financial.lastPaymentAt
                  ? formatDateShort(financial.lastPaymentAt, locale)
                  : "—"
              }
            />
          </div>
        </div>

        {/* Open Orders for this Buyer */}
        {openBuyerOrders.length > 0 ? (
          <div className="flex flex-col gap-2">
            <SectionHeader title={t.economy.summary.pendingOrders} />
            <div className="flex flex-col gap-2">
              {openBuyerOrders.map((ord) => (
                <Card key={ord.id} className="p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="text-sm font-extrabold tabular-nums"
                          style={{ color: palette.text }}
                        >
                          {ord.eggQuantity} {t.common.eggsUnit}
                        </span>
                        <Badge
                          label={t.economy.orders.statuses[ord.status]}
                          tone={ord.status === "prepared" ? "primary" : "warning"}
                        />
                      </div>
                      <div className="text-xs mt-1" style={{ color: palette.textMuted }}>
                        {formatDateShort(ord.dueDate ?? ord.orderDate, locale)}
                        {ord.dueTime ? ` · ${ord.dueTime}` : ""}
                      </div>
                      {ord.notes ? (
                        <p className="text-xs mt-1" style={{ color: palette.textSecondary }}>
                          {ord.notes}
                        </p>
                      ) : null}
                    </div>
                    <span
                      className="text-sm font-extrabold tabular-nums shrink-0"
                      style={{ color: palette.primary }}
                    >
                      {formatCents(ord.agreedTotalCents, locale, settings.currency)}
                    </span>
                  </div>

                  {!isDemoBuyer ? (
                    <div className="flex flex-wrap gap-2 mt-2.5">
                      <button
                        type="button"
                        onClick={() => setDeliveringOrder(ord)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer min-h-[38px]"
                        style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
                      >
                        <PackageCheck size={14} />
                        <span>{copy.economy.ordersView.deliverCta}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCancellingOrder(ord)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer min-h-[38px]"
                        style={{ backgroundColor: palette.dangerSoft, color: palette.danger }}
                      >
                        <XCircle size={13} />
                        <span>{copy.economy.ordersView.cancelCta}</span>
                      </button>
                    </div>
                  ) : null}
                </Card>
              ))}
            </div>
          </div>
        ) : null}

        {/* Unpaid Deliveries */}
        <div className="flex flex-col gap-2">
          <SectionHeader
            title={copy.economy.detail.pendingDeliveriesTitle}
            action={
              unpaidSales.length > 1 && !isDemoBuyer ? (
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setBatchPayOpen(true);
                  }}
                  className="text-xs font-bold cursor-pointer"
                  style={{ color: palette.primaryMid }}
                >
                  {copy.economy.delivery.collectMultiButton}
                </button>
              ) : undefined
            }
          />
          {unpaidSales.length > 0 ? (
            <div className="flex flex-col gap-2">
              {unpaidSales.map((sale) => {
                const rem = Math.max(0, sale.totalCents - sale.paidCents);
                return (
                  <Card key={sale.id} className="p-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold tabular-nums" style={{ color: palette.text }}>
                            {formatDateShort(sale.soldAt, locale)} · {sale.eggQuantity}{" "}
                            {t.common.eggsUnit}
                          </span>
                          <Badge
                            label={t.economy.paymentStatuses[sale.paymentStatus]}
                            tone={sale.paymentStatus === "partial" ? "warning" : "danger"}
                          />
                        </div>
                        <div className="text-xs mt-1 tabular-nums" style={{ color: palette.textMuted }}>
                          {t.economy.sales.paidLabel}:{" "}
                          {formatCents(sale.paidCents, locale, settings.currency)} ·{" "}
                          {t.economy.sales.pendingLabel}:{" "}
                          {formatCents(rem, locale, settings.currency)}
                        </div>
                      </div>

                      {!isDemoBuyer ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleMarkSinglePaid(sale)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer min-h-[36px]"
                            style={{
                              backgroundColor: palette.accentSoft,
                              color: palette.success,
                            }}
                          >
                            <CheckCircle2 size={13} />
                            <span>{copy.economy.delivery.markPaidAction}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFormError(null);
                              setEditingSale(sale);
                              setDeliveryModalOpen(true);
                            }}
                            aria-label={copy.economy.delivery.editDeliveryButton}
                            className="p-2 rounded-xl border cursor-pointer"
                            style={{
                              backgroundColor: palette.surfaceMuted,
                              borderColor: palette.border,
                            }}
                          >
                            <Edit3 size={14} color={palette.primary} />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card variant="muted">
              <p className="text-xs text-center py-2.5" style={{ color: palette.textMuted }}>
                {copy.economy.detail.noPendingDeliveries}
              </p>
            </Card>
          )}
        </div>

        <FlockBrandDivider />

        {/* Chronological History with Period Filters */}
        <div className="flex flex-col gap-2.5">
          <SectionHeader title={copy.economy.detail.historyTitle} />

          <div className="flex flex-wrap gap-1.5">
            {(["all", "month", "year", "custom"] as HistoryFilterMode[]).map((mode) => {
              const selected = historyMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setHistoryMode(mode)}
                  className="px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer"
                  style={{
                    backgroundColor: selected ? palette.primary : palette.surface,
                    borderColor: selected ? palette.primary : palette.border,
                    color: selected ? palette.onPrimary : palette.textSecondary,
                  }}
                >
                  {copy.economy.detail.periodFilters[mode]}
                </button>
              );
            })}
          </div>

          {historyMode === "month" ? (
            <input
              type="month"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="rounded-xl border px-3 py-2 text-xs font-semibold outline-none w-fit"
              style={{
                backgroundColor: palette.surface,
                borderColor: palette.border,
                color: palette.text,
              }}
            />
          ) : null}

          {historyMode === "year" ? (
            <input
              type="number"
              min={2020}
              max={2099}
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              className="rounded-xl border px-3 py-2 text-xs font-semibold outline-none w-28 tabular-nums"
              style={{
                backgroundColor: palette.surface,
                borderColor: palette.border,
                color: palette.text,
              }}
            />
          ) : null}

          {historyMode === "custom" ? (
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-bold" style={{ color: palette.textMuted }}>
                  {copy.economy.detail.fromLabel}
                </span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="rounded-xl border px-2.5 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    color: palette.text,
                  }}
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-bold" style={{ color: palette.textMuted }}>
                  {copy.economy.detail.toLabel}
                </span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="rounded-xl border px-2.5 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    color: palette.text,
                  }}
                />
              </div>
            </div>
          ) : null}

          {/* Period Totals Bar */}
          <Card variant="accent" className="p-3.5">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div style={{ color: palette.textMuted }}>
                  {copy.economy.detail.cumulativeEggs}
                </div>
                <div
                  className="text-base font-extrabold tabular-nums mt-0.5"
                  style={{ color: palette.primary }}
                >
                  {timeline.totalEggs} {t.common.eggsUnit}
                </div>
              </div>
              <div>
                <div style={{ color: palette.textMuted }}>
                  {copy.economy.detail.cumulativeAmount}
                </div>
                <div
                  className="text-base font-extrabold tabular-nums mt-0.5"
                  style={{ color: palette.text }}
                >
                  {formatCents(timeline.totalBilledCents, locale, settings.currency)}
                </div>
              </div>
            </div>
          </Card>

          {timeline.entries.length > 0 ? (
            <div className="flex flex-col gap-2">
              {timeline.entries.map((entry) => {
                const iconBg =
                  entry.kind === "payment"
                    ? palette.accentSoft
                    : entry.kind === "delivery"
                      ? palette.primarySoft
                      : palette.surfaceMuted;
                const iconColor =
                  entry.kind === "payment"
                    ? palette.success
                    : entry.kind === "delivery"
                      ? palette.primary
                      : palette.textSecondary;

                const title =
                  entry.kind === "delivery"
                    ? `${copy.economy.detail.deliveryLabel} · ${entry.eggQuantity ?? 0} ${t.common.eggsUnit}`
                    : entry.kind === "payment"
                      ? `${copy.economy.detail.paymentLabel}${
                          entry.paymentMethod
                            ? ` · ${t.economy.paymentMethods[entry.paymentMethod]}`
                            : ""
                        }`
                      : entry.kind === "order"
                        ? `${copy.economy.detail.orderLabel} · ${entry.eggQuantity ?? 0} ${t.common.eggsUnit}`
                        : entry.eventType
                          ? copy.economy.detail.eventLabels[entry.eventType]
                          : "";

                const subtitleParts: string[] = [formatDateShort(entry.occurredAt, locale)];
                if (entry.kind === "config_event" && (entry.previousValue || entry.newValue)) {
                  subtitleParts.push(
                    [entry.previousValue, entry.newValue].filter(Boolean).join(" → ")
                  );
                }
                if (entry.notes) subtitleParts.push(entry.notes);

                return (
                  <Card key={entry.id} className="py-3 px-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                          style={{ backgroundColor: iconBg }}
                        >
                          {entry.kind === "payment" ? (
                            <Coins size={16} color={iconColor} />
                          ) : entry.kind === "delivery" ? (
                            <ShoppingCart size={16} color={iconColor} />
                          ) : entry.kind === "order" ? (
                            <Calendar size={16} color={iconColor} />
                          ) : (
                            <History size={16} color={iconColor} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="text-sm font-bold truncate"
                              style={{ color: palette.text }}
                            >
                              {title}
                            </span>
                            {entry.kind === "delivery" && entry.isCancelled ? (
                              <Badge label={t.economy.sales.cancelledBadge} tone="danger" />
                            ) : entry.kind === "delivery" && entry.paymentStatus ? (
                              <Badge
                                label={t.economy.paymentStatuses[entry.paymentStatus]}
                                tone={
                                  entry.paymentStatus === "paid"
                                    ? "accent"
                                    : entry.paymentStatus === "partial"
                                      ? "warning"
                                      : "danger"
                                }
                              />
                            ) : null}
                          </div>
                          <div
                            className="text-xs mt-0.5 truncate"
                            style={{ color: palette.textMuted }}
                          >
                            {subtitleParts.join(" · ")}
                          </div>
                        </div>
                      </div>

                      {entry.amountCents !== null && entry.amountCents !== undefined ? (
                        <span
                          className="text-sm font-extrabold tabular-nums shrink-0"
                          style={{
                            color:
                              entry.kind === "payment"
                                ? palette.success
                                : entry.isCancelled
                                  ? palette.textMuted
                                  : palette.text,
                          }}
                        >
                          {entry.kind === "payment" ? "+" : ""}
                          {formatCents(entry.amountCents, locale, settings.currency)}
                        </span>
                      ) : null}
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <FlockEmptyState
              kind="movements"
              title={copy.economy.detail.historyTitle}
              body={copy.economy.detail.historyEmpty}
            />
          )}
        </div>

        <BuyerFormModal
          visible={editModalOpen}
          initialBuyer={buyer}
          defaultRegular={defaultRegularModal}
          pricing={settings.eggPricing}
          errorMessage={formError}
          onSubmit={handleSaveBuyer}
          onClose={() => setEditModalOpen(false)}
        />

        <DeliveryModal
          visible={deliveryModalOpen}
          buyer={buyer}
          availableEggs={availableEggs}
          pricing={settings.eggPricing}
          editingSale={editingSale}
          errorMessage={formError}
          onSubmit={handleSubmitDelivery}
          onClose={() => {
            setDeliveryModalOpen(false);
            setEditingSale(null);
          }}
        />

        <BatchPaymentModal
          visible={batchPayOpen}
          buyer={buyer}
          unpaidSales={unpaidSales}
          errorMessage={formError}
          onSubmit={handleSubmitBatchPayment}
          onClose={() => setBatchPayOpen(false)}
        />

        <QuickOrderModal
          visible={quickOrderOpen}
          buyers={allBuyers.length > 0 ? allBuyers : [buyer]}
          sales={sales}
          pricing={settings.eggPricing}
          availableEggs={availableEggs}
          reservedEggs={totalPendingOrderEggs}
          defaultBuyerId={buyer.id}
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
          buyer={buyer}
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
      </ScreenContainer>
    </div>
  );
}
