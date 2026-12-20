import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, CheckCircle2, Plus, Search, StickyNote, UserPlus } from "lucide-react";
import {
  calculateEggTotalCents,
  economyRepository,
  EconomyValidationError,
} from "../../core/database/economyRepository";
import type { Buyer, EggPricingConfig, Order, Sale } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { getUiCopy } from "../../i18n/uiCopy";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { AvailableEggsBanner } from "../eggs/AvailableEggsBanner";
import { ModalSheet, useInputStyle } from "../ui/ModalSheet";

interface QuickOrderModalProps {
  visible: boolean;
  buyers: Buyer[];
  sales?: Sale[];
  pricing: EggPricingConfig;
  availableEggs?: number;
  reservedEggs?: number;
  defaultBuyerId?: string | null;
  onOrderSaved: (order: Order) => Promise<void> | void;
  onBuyerCreated?: (buyer: Buyer) => Promise<void> | void;
  onClose: () => void;
}

const QUICK_EGG_AMOUNTS = [6, 12, 24, 30, 36];

function localIsoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function QuickOrderModal({
  visible,
  buyers,
  sales = [],
  pricing,
  availableEggs,
  reservedEggs = 0,
  defaultBuyerId = null,
  onOrderSaved,
  onBuyerCreated,
  onClose,
}: QuickOrderModalProps) {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const inputStyle = useInputStyle();

  const todayIso = localIsoDateOffset(0);
  const tomorrowIso = localIsoDateOffset(1);

  const [localBuyers, setLocalBuyers] = useState<Buyer[]>(buyers);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBuyerId, setSelectedBuyerId] = useState<string | null>(defaultBuyerId);
  const [occasionalName, setOccasionalName] = useState("");
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [creatingCustomer, setCreatingCustomer] = useState(false);

  const [qtyMode, setQtyMode] = useState<"eggs" | "dozens">("eggs");
  const [qtyInput, setQtyInput] = useState("12");
  const [dueDate, setDueDate] = useState(tomorrowIso);
  const [dueTime, setDueTime] = useState("");
  const [totalInput, setTotalInput] = useState("");
  const [totalEditedManually, setTotalEditedManually] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [notes, setNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  useEffect(() => {
    setLocalBuyers(buyers);
  }, [buyers]);

  const rankedBuyers = useMemo(() => {
    const lastSaleByBuyer = new Map<string, string>();
    for (const s of sales) {
      if (s.deletedAt || s.isCancelled || !s.buyerId) continue;
      const prev = lastSaleByBuyer.get(s.buyerId);
      if (!prev || s.soldAt > prev) {
        lastSaleByBuyer.set(s.buyerId, s.soldAt);
      }
    }

    return [...localBuyers]
      .filter((b) => !b.deletedAt && b.customerStatus !== "inactive")
      .sort((a, b) => {
        if (Boolean(a.isRegular) !== Boolean(b.isRegular)) {
          return a.isRegular ? -1 : 1;
        }
        const aRecent = lastSaleByBuyer.get(a.id) ?? a.lastPurchaseAt ?? "";
        const bRecent = lastSaleByBuyer.get(b.id) ?? b.lastPurchaseAt ?? "";
        if (aRecent !== bRecent) return bRecent.localeCompare(aRecent);
        return a.name.localeCompare(b.name);
      });
  }, [localBuyers, sales]);

  const filteredBuyers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rankedBuyers.slice(0, 8);
    return rankedBuyers.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        (b.phone && b.phone.toLowerCase().includes(q))
    );
  }, [rankedBuyers, searchQuery]);

  const selectedBuyer = useMemo(
    () => localBuyers.find((b) => b.id === selectedBuyerId) ?? null,
    [localBuyers, selectedBuyerId]
  );

  const effectivePackSize = selectedBuyer?.agreedPackSize ?? pricing.packSize;
  const effectivePackPriceCents =
    selectedBuyer?.agreedPackPriceCents ?? pricing.packPriceCents;
  const usesBuyerRate = Boolean(
    selectedBuyer?.agreedPackSize &&
      selectedBuyer?.agreedPackPriceCents !== null &&
      selectedBuyer?.agreedPackPriceCents !== undefined
  );

  const computedEggCount = useMemo(() => {
    const parsed = Number.parseFloat(qtyInput.replace(",", ".")) || 0;
    if (parsed <= 0) return 0;
    return qtyMode === "dozens" ? Math.round(parsed * 12) : Math.round(parsed);
  }, [qtyInput, qtyMode]);

  const formattedDozens = useMemo(() => {
    const doz = computedEggCount / 12;
    return Number.isInteger(doz) ? String(doz) : doz.toFixed(1).replace(/\.0$/, "");
  }, [computedEggCount]);

  const hasStockInfo = typeof availableEggs === "number" && Number.isFinite(availableEggs);
  const safeAvailableEggs = hasStockInfo ? Math.max(0, Math.floor(availableEggs)) : 0;
  const safeReservedEggs = Math.max(0, Math.floor(reservedEggs));
  const freeToSellEggs = safeAvailableEggs - safeReservedEggs;

  const quantityStockFeedback = useMemo<{
    tone: "ok" | "warning";
    text: string;
  } | null>(() => {
    if (!hasStockInfo) return null;
    if (safeAvailableEggs === 0) {
      return { tone: "warning", text: copy.economy.quickOrder.stockZeroWarning };
    }
    if (computedEggCount <= 0) return null;
    if (computedEggCount > safeAvailableEggs) {
      return {
        tone: "warning",
        text: copy.economy.quickOrder.stockExceededWarning(
          computedEggCount - safeAvailableEggs,
          safeAvailableEggs
        ),
      };
    }
    if (safeReservedEggs > 0 && computedEggCount > freeToSellEggs) {
      return {
        tone: "warning",
        text: copy.economy.quickOrder.stockReservedExceededWarning(
          safeReservedEggs,
          computedEggCount - freeToSellEggs
        ),
      };
    }
    return {
      tone: "ok",
      text: copy.economy.quickOrder.stockLeftAfterOrder(
        freeToSellEggs - computedEggCount
      ),
    };
  }, [
    hasStockInfo,
    safeAvailableEggs,
    safeReservedEggs,
    freeToSellEggs,
    computedEggCount,
    copy.economy.quickOrder,
  ]);

  useEffect(() => {
    if (!visible) return;
    setErrorMsg(null);
    setSavedToast(null);
    setSearchQuery("");
    setShowNewCustomer(false);
    setNewCustomerName("");
    setNewCustomerPhone("");
    setOccasionalName("");
    setDueDate(localIsoDateOffset(1));
    setDueTime("");
    setShowNotes(false);
    setNotes("");
    setTotalEditedManually(false);

    const preselected = defaultBuyerId
      ? buyers.find((b) => b.id === defaultBuyerId) ?? null
      : null;
    setSelectedBuyerId(preselected ? preselected.id : buyers[0]?.id ?? null);

    const initialEggs =
      preselected?.usualEggCount && preselected.usualEggCount > 0
        ? preselected.usualEggCount
        : buyers[0]?.usualEggCount && buyers[0].usualEggCount > 0
          ? buyers[0].usualEggCount
          : 12;

    setQtyMode("eggs");
    setQtyInput(String(initialEggs));

    const rateBuyer = preselected ?? buyers[0] ?? null;
    const ps = rateBuyer?.agreedPackSize ?? pricing.packSize;
    const pp = rateBuyer?.agreedPackPriceCents ?? pricing.packPriceCents;
    setTotalInput((calculateEggTotalCents(initialEggs, ps, pp) / 100).toFixed(2));
  }, [visible, defaultBuyerId, buyers, pricing.packSize, pricing.packPriceCents]);

  useEffect(() => {
    if (totalEditedManually) return;
    const cents = calculateEggTotalCents(
      computedEggCount,
      effectivePackSize,
      effectivePackPriceCents
    );
    setTotalInput((cents / 100).toFixed(2));
  }, [computedEggCount, effectivePackSize, effectivePackPriceCents, totalEditedManually]);

  const handleSelectBuyer = (id: string | null) => {
    setSelectedBuyerId(id);
    setTotalEditedManually(false);
    if (id) {
      const b = localBuyers.find((x) => x.id === id);
      if (b?.usualEggCount && b.usualEggCount > 0) {
        setQtyMode("eggs");
        setQtyInput(String(b.usualEggCount));
      }
    }
  };

  const handleToggleUnit = (nextMode: "eggs" | "dozens") => {
    if (nextMode === qtyMode) return;
    const currentEggs = computedEggCount;
    setQtyMode(nextMode);
    if (nextMode === "dozens") {
      const doz = currentEggs / 12;
      setQtyInput(doz > 0 ? (Number.isInteger(doz) ? String(doz) : doz.toFixed(1)) : "1");
    } else {
      setQtyInput(currentEggs > 0 ? String(currentEggs) : "12");
    }
  };

  const handleQuickEggChip = (eggAmt: number) => {
    setTotalEditedManually(false);
    if (qtyMode === "dozens") {
      const doz = eggAmt / 12;
      setQtyInput(Number.isInteger(doz) ? String(doz) : doz.toFixed(1));
    } else {
      setQtyInput(String(eggAmt));
    }
  };

  const handleCreateInlineCustomer = async () => {
    if (!newCustomerName.trim()) {
      setErrorMsg(t.economy.errors.buyerNameRequired);
      return;
    }
    setCreatingCustomer(true);
    setErrorMsg(null);
    try {
      const created = await economyRepository.createBuyer({
        name: newCustomerName.trim(),
        phone: newCustomerPhone.trim() || null,
        isRegular: false,
      });
      setLocalBuyers((prev) => [created, ...prev]);
      setSelectedBuyerId(created.id);
      setShowNewCustomer(false);
      setNewCustomerName("");
      setNewCustomerPhone("");
      setTotalEditedManually(false);
      if (onBuyerCreated) {
        await onBuyerCreated(created);
      }
    } catch (err) {
      if (err instanceof EconomyValidationError && err.code === "ECON_BUYER_NAME_REQUIRED") {
        setErrorMsg(t.economy.errors.buyerNameRequired);
      } else {
        setErrorMsg(t.economy.errors.generic);
      }
    } finally {
      setCreatingCustomer(false);
    }
  };

  const submitOrder = async (keepOpenForAnother: boolean) => {
    setErrorMsg(null);
    if (computedEggCount <= 0) {
      setErrorMsg(t.economy.errors.quantityInvalid);
      return;
    }
    const agreedTotalCents = Math.max(
      0,
      Math.round((Number.parseFloat(totalInput.replace(",", ".")) || 0) * 100)
    );

    setSaving(true);
    try {
      const order = await economyRepository.createOrder({
        buyerId: selectedBuyerId,
        buyerNameNote: !selectedBuyerId ? occasionalName.trim() || null : null,
        orderDate: todayIso,
        dueDate: dueDate || tomorrowIso,
        dueTime: dueTime.trim() || null,
        eggQuantity: computedEggCount,
        agreedTotalCents,
        notes: notes.trim() || null,
      });

      const clientLabel =
        selectedBuyer?.name ??
        (occasionalName.trim() || t.economy.sales.occasionalBuyer);
      await onOrderSaved(order);

      if (keepOpenForAnother) {
        setSavedToast(copy.economy.quickOrder.savedToast(computedEggCount, clientLabel));
        setQtyMode("eggs");
        setQtyInput("12");
        setTotalEditedManually(false);
        setDueDate(tomorrowIso);
        setDueTime("");
        setNotes("");
        setShowNotes(false);
        setOccasionalName("");
      } else {
        onClose();
      }
    } catch (err) {
      if (err instanceof EconomyValidationError) {
        if (err.code === "ECON_QUANTITY_INVALID") setErrorMsg(t.economy.errors.quantityInvalid);
        else if (err.code === "ECON_DATE_REQUIRED") setErrorMsg(t.economy.errors.dateRequired);
        else setErrorMsg(t.economy.errors.generic);
      } else {
        setErrorMsg(t.economy.errors.generic);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={copy.economy.quickOrder.title}
      onClose={onClose}
      footer={
        <div className="flex flex-col sm:flex-row w-full gap-2">
          <button
            type="button"
            onClick={() => submitOrder(true)}
            disabled={saving}
            className="px-4 py-3 rounded-xl border text-xs font-extrabold cursor-pointer disabled:opacity-60 min-h-[46px] flex-1"
            style={{
              backgroundColor: palette.surfaceMuted,
              borderColor: palette.border,
              color: palette.text,
            }}
          >
            {copy.economy.quickOrder.saveAndAnother}
          </button>
          <button
            type="button"
            onClick={() => submitOrder(false)}
            disabled={saving}
            className="px-5 py-3 rounded-xl text-sm font-extrabold tracking-wide cursor-pointer disabled:opacity-60 min-h-[48px] flex-[1.4] inline-flex items-center justify-center gap-2 shadow-sm"
            style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
          >
            <Check size={17} strokeWidth={2.5} />
            {copy.economy.quickOrder.saveOrderCta}
          </button>
        </div>
      }
    >
      {savedToast ? (
        <div
          className="px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2"
          style={{ backgroundColor: palette.primarySoft, color: palette.primary }}
        >
          <Check size={15} strokeWidth={2.5} />
          <span>{savedToast}</span>
        </div>
      ) : null}

      {errorMsg ? (
        <div
          className="p-3 rounded-xl text-xs font-bold"
          style={{ backgroundColor: palette.dangerSoft, color: palette.danger }}
        >
          {errorMsg}
        </div>
      ) : null}

      {hasStockInfo ? (
        <div className="flex flex-col gap-1.5" data-testid="quick-order-stock-info">
          <AvailableEggsBanner
            availableEggs={safeAvailableEggs}
            locale={locale}
            compact
          />
          {safeReservedEggs > 0 ? (
            <div
              className="px-3 py-1.5 rounded-xl text-xs font-bold tabular-nums flex items-center gap-1.5"
              style={{
                backgroundColor:
                  freeToSellEggs < 0 ? palette.warningSoft : palette.surfaceMuted,
                color: freeToSellEggs < 0 ? palette.warning : palette.textSecondary,
              }}
            >
              {freeToSellEggs < 0 ? (
                <AlertTriangle size={14} className="shrink-0" />
              ) : null}
              <span>
                {freeToSellEggs < 0
                  ? copy.economy.quickOrder.reservedShortfall(
                      safeReservedEggs,
                      Math.abs(freeToSellEggs)
                    )
                  : copy.economy.quickOrder.reservedBreakdown(
                      safeReservedEggs,
                      freeToSellEggs
                    )}
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* 1. CUSTOMER PICKER */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider" style={{ color: palette.textSecondary }}>
            {t.economy.form.buyerLabel}
          </span>
          <button
            type="button"
            onClick={() => setShowNewCustomer((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer"
            style={{ backgroundColor: palette.primarySoft, color: palette.primary }}
          >
            <UserPlus size={13} />
            {copy.economy.quickOrder.newCustomerToggle}
          </button>
        </div>

        {showNewCustomer ? (
          <div
            className="rounded-xl border p-3 flex flex-col gap-2"
            style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.primary }}
          >
            <input
              type="text"
              placeholder={copy.economy.quickOrder.newCustomerName}
              value={newCustomerName}
              onChange={(e) => setNewCustomerName(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
              style={inputStyle}
            />
            <div className="flex gap-2">
              <input
                type="tel"
                placeholder={copy.economy.quickOrder.newCustomerPhone}
                value={newCustomerPhone}
                onChange={(e) => setNewCustomerPhone(e.target.value)}
                className="flex-1 rounded-xl border px-3 py-2 text-sm outline-none"
                style={inputStyle}
              />
              <button
                type="button"
                onClick={handleCreateInlineCustomer}
                disabled={creatingCustomer}
                className="px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-60 min-h-[40px]"
                style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
              >
                {copy.economy.quickOrder.createAndSelect}
              </button>
            </div>
          </div>
        ) : null}

        <div className="relative">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: palette.textMuted }}
          />
          <input
            type="text"
            placeholder={copy.economy.quickOrder.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border pl-9 pr-3 py-2 text-sm outline-none"
            style={inputStyle}
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => handleSelectBuyer(null)}
            className="px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer min-h-[36px]"
            style={{
              backgroundColor: selectedBuyerId === null ? palette.primary : palette.surfaceMuted,
              borderColor: selectedBuyerId === null ? palette.primary : palette.border,
              color: selectedBuyerId === null ? palette.onPrimary : palette.text,
            }}
          >
            {copy.economy.quickOrder.occasionalChip}
          </button>
          {filteredBuyers.map((b) => {
            const active = selectedBuyerId === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => handleSelectBuyer(b.id)}
                className="px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer min-h-[36px] inline-flex items-center gap-1"
                style={{
                  backgroundColor: active ? palette.primary : palette.surfaceMuted,
                  borderColor: active ? palette.primary : palette.border,
                  color: active ? palette.onPrimary : palette.text,
                }}
              >
                <span>{b.name}</span>
                {b.isRegular && b.usualEggCount ? (
                  <span className="opacity-75 text-[10px]">({b.usualEggCount})</span>
                ) : null}
              </button>
            );
          })}
        </div>

        {selectedBuyerId === null ? (
          <input
            type="text"
            placeholder={t.economy.form.occasionalNameLabel}
            value={occasionalName}
            onChange={(e) => setOccasionalName(e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
            style={inputStyle}
          />
        ) : null}
      </div>

      {/* 2. QUANTITY */}
      <div
        className="rounded-2xl border p-3.5 flex flex-col gap-2.5"
        style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider" style={{ color: palette.textSecondary }}>
            {copy.economy.quickOrder.quantityLabel}
          </span>
          <div
            className="inline-flex rounded-xl p-0.5 border"
            style={{ backgroundColor: palette.surface, borderColor: palette.border }}
          >
            {(["eggs", "dozens"] as const).map((m) => {
              const active = qtyMode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleToggleUnit(m)}
                  className="px-3 py-1 rounded-lg text-xs font-extrabold cursor-pointer"
                  style={{
                    backgroundColor: active ? palette.primary : "transparent",
                    color: active ? palette.onPrimary : palette.textSecondary,
                  }}
                >
                  {m === "eggs"
                    ? copy.economy.quickOrder.unitEggs
                    : copy.economy.quickOrder.unitDozens}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="number"
            inputMode="decimal"
            step={qtyMode === "dozens" ? "0.5" : "1"}
            min={qtyMode === "dozens" ? 0.5 : 1}
            value={qtyInput}
            onChange={(e) => {
              setTotalEditedManually(false);
              setQtyInput(e.target.value);
            }}
            className="w-28 rounded-xl border px-3 py-2.5 text-center text-2xl font-extrabold tabular-nums outline-none"
            style={inputStyle}
          />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-extrabold tabular-nums" style={{ color: palette.primary }}>
              {qtyMode === "eggs"
                ? copy.economy.quickOrder.conversionEggsToDozens(computedEggCount, formattedDozens)
                : copy.economy.quickOrder.conversionDozensToEggs(formattedDozens, computedEggCount)}
            </div>
            <div className="text-[11px] mt-0.5" style={{ color: palette.textSecondary }}>
              {copy.economy.quickOrder.stockUntouchedNote}
            </div>
          </div>
        </div>

        {quantityStockFeedback ? (
          <div
            data-testid="quick-order-stock-feedback"
            className="px-3 py-2 rounded-xl text-xs font-bold flex items-start gap-2 tabular-nums"
            style={{
              backgroundColor:
                quantityStockFeedback.tone === "warning"
                  ? palette.warningSoft
                  : palette.primarySoft,
              color:
                quantityStockFeedback.tone === "warning"
                  ? palette.warning
                  : palette.primary,
            }}
          >
            {quantityStockFeedback.tone === "warning" ? (
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
            )}
            <span>{quantityStockFeedback.text}</span>
          </div>
        ) : null}

        <div className="grid grid-cols-5 gap-1.5">
          {QUICK_EGG_AMOUNTS.map((amt) => {
            const active = computedEggCount === amt;
            return (
              <button
                key={amt}
                type="button"
                onClick={() => handleQuickEggChip(amt)}
                className="py-2 rounded-xl border text-xs font-extrabold tabular-nums cursor-pointer min-h-[42px]"
                style={{
                  backgroundColor: active ? palette.primary : palette.surface,
                  borderColor: active ? palette.primary : palette.border,
                  color: active ? palette.onPrimary : palette.text,
                }}
              >
                {amt}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. DELIVERY DATE & TIME + PRICE */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
              {copy.economy.quickOrder.deliveryDateLabel}
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setDueDate(todayIso)}
                className="px-2 py-0.5 rounded-md text-[11px] font-extrabold cursor-pointer"
                style={{
                  backgroundColor: dueDate === todayIso ? palette.primary : palette.surfaceMuted,
                  color: dueDate === todayIso ? palette.onPrimary : palette.textSecondary,
                }}
              >
                {copy.economy.quickOrder.today}
              </button>
              <button
                type="button"
                onClick={() => setDueDate(tomorrowIso)}
                className="px-2 py-0.5 rounded-md text-[11px] font-extrabold cursor-pointer"
                style={{
                  backgroundColor: dueDate === tomorrowIso ? palette.primary : palette.surfaceMuted,
                  color: dueDate === tomorrowIso ? palette.onPrimary : palette.textSecondary,
                }}
              >
                {copy.economy.quickOrder.tomorrow}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-1.5">
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
              style={inputStyle}
            />
            <input
              type="time"
              aria-label={copy.economy.quickOrder.dueTimeLabel}
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              className="w-24 rounded-xl border px-2 py-2 text-sm outline-none"
              style={inputStyle}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
              {copy.economy.quickOrder.totalLabel}
            </span>
            <span className="text-[11px] font-semibold" style={{ color: palette.primary }}>
              {usesBuyerRate
                ? copy.economy.quickOrder.priceBuyerRate
                : copy.economy.quickOrder.priceGlobalRate}
            </span>
          </div>
          <input
            type="number"
            inputMode="decimal"
            step="0.01"
            min={0}
            value={totalInput}
            onChange={(e) => {
              setTotalEditedManually(true);
              setTotalInput(e.target.value);
            }}
            className="w-full rounded-xl border px-3 py-2 text-base font-extrabold tabular-nums outline-none"
            style={inputStyle}
          />
        </div>
      </div>

      {/* 4. COLLAPSIBLE OPTIONAL NOTE */}
      {!showNotes ? (
        <button
          type="button"
          onClick={() => setShowNotes(true)}
          className="self-start inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer py-1"
          style={{ color: palette.textSecondary }}
        >
          <Plus size={14} />
          <StickyNote size={13} />
          <span>{copy.economy.quickOrder.addNoteToggle}</span>
        </button>
      ) : (
        <input
          type="text"
          placeholder={copy.economy.quickOrder.notesPlaceholder}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        />
      )}
    </ModalSheet>
  );
}
