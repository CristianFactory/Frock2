import React, { useEffect, useState } from "react";
import {
  calculateEggTotalCents,
  getBuyerUsualEggCount,
} from "../../core/database/economyRepository";
import type { Buyer, EggPricingConfig, PaymentMethod, Sale } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { getUiCopy } from "../../i18n/uiCopy";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

export interface DeliveryModalSubmitValues {
  eggQuantity: number;
  unitPackSize: number;
  unitPackPriceCents: number;
  totalCents: number;
  initialPaidCents: number;
  paymentMethod: PaymentMethod;
  soldAt: string;
  notes: string;
  advanceNextDelivery: boolean;
}

interface DeliveryModalProps {
  visible: boolean;
  buyer: Buyer | null;
  availableEggs: number;
  pricing: EggPricingConfig;
  plannedEggs?: number | null;
  scheduledDate?: string | null;
  editingSale?: Sale | null;
  errorMessage?: string | null;
  onSubmit: (values: DeliveryModalSubmitValues) => Promise<void>;
  onClose: () => void;
}

const METHODS: PaymentMethod[] = ["cash", "transfer", "bizum", "other"];

export function DeliveryModal({
  visible,
  buyer,
  availableEggs,
  pricing,
  plannedEggs,
  scheduledDate,
  editingSale,
  errorMessage,
  onSubmit,
  onClose,
}: DeliveryModalProps) {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const inputStyle = useInputStyle();

  const [qty, setQty] = useState("12");
  const [packSize, setPackSize] = useState("12");
  const [packPriceInput, setPackPriceInput] = useState("2.50");
  const [totalInput, setTotalInput] = useState("2.50");
  const [initialPaidInput, setInitialPaidInput] = useState("2.50");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [soldAt, setSoldAt] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [advanceNextDelivery, setAdvanceNextDelivery] = useState(true);
  const [saving, setSaving] = useState(false);

  const isEditing = Boolean(editingSale);

  useEffect(() => {
    if (!visible || !buyer) return;

    if (editingSale) {
      setQty(String(editingSale.eggQuantity));
      setPackSize(String(editingSale.unitPackSize));
      setPackPriceInput((editingSale.unitPackPriceCents / 100).toFixed(2));
      setTotalInput((editingSale.totalCents / 100).toFixed(2));
      setInitialPaidInput((editingSale.paidCents / 100).toFixed(2));
      setPaymentMethod("cash");
      setSoldAt(editingSale.soldAt);
      setNotes(editingSale.notes ?? "");
      setAdvanceNextDelivery(false);
      return;
    }

    const defaultQty =
      (plannedEggs && plannedEggs > 0 ? plannedEggs : 0) ||
      getBuyerUsualEggCount(buyer) ||
      pricing.packSize;
    const defaultPackSize = buyer.agreedPackSize || pricing.packSize;
    const defaultPackPriceCents = buyer.agreedPackPriceCents ?? pricing.packPriceCents;
    const autoTotal = calculateEggTotalCents(defaultQty, defaultPackSize, defaultPackPriceCents);

    setQty(String(defaultQty));
    setPackSize(String(defaultPackSize));
    setPackPriceInput((defaultPackPriceCents / 100).toFixed(2));
    setTotalInput((autoTotal / 100).toFixed(2));
    setInitialPaidInput((autoTotal / 100).toFixed(2));
    setPaymentMethod("cash");
    setSoldAt(scheduledDate || new Date().toISOString().slice(0, 10));
    setNotes("");
    setAdvanceNextDelivery(true);
  }, [visible, buyer, editingSale, plannedEggs, scheduledDate, pricing]);

  const recalc = (qStr: string, psStr: string, ppStr: string) => {
    const q = Number.parseInt(qStr, 10) || 0;
    const ps = Math.max(1, Number.parseInt(psStr, 10) || 12);
    const ppCents = Math.round((Number.parseFloat(ppStr.replace(",", ".")) || 0) * 100);
    const nextTotal = calculateEggTotalCents(q, ps, ppCents);
    const formatted = (nextTotal / 100).toFixed(2);
    setTotalInput(formatted);
    if (!isEditing) {
      setInitialPaidInput(formatted);
    }
  };

  const parsedQty = Number.parseInt(qty, 10) || 0;
  const maxSelectableEggs = isEditing
    ? availableEggs + (editingSale?.eggQuantity ?? 0)
    : availableEggs;
  const stockShortage = parsedQty > maxSelectableEggs;

  const handleSave = async () => {
    setSaving(true);
    try {
      const unitPackSize = Math.max(1, Number.parseInt(packSize, 10) || 12);
      const unitPackPriceCents = Math.round(
        (Number.parseFloat(packPriceInput.replace(",", ".")) || 0) * 100
      );
      const totalCents = Math.round(
        (Number.parseFloat(totalInput.replace(",", ".")) || 0) * 100
      );
      const initialPaidCents = Math.round(
        (Number.parseFloat(initialPaidInput.replace(",", ".")) || 0) * 100
      );
      await onSubmit({
        eggQuantity: parsedQty,
        unitPackSize,
        unitPackPriceCents,
        totalCents,
        initialPaidCents,
        paymentMethod,
        soldAt,
        notes,
        advanceNextDelivery,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={isEditing ? copy.economy.delivery.correctModalTitle : copy.economy.delivery.modalTitle}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full border text-sm font-bold cursor-pointer min-h-[44px]"
            style={{
              backgroundColor: palette.surfaceMuted,
              borderColor: palette.border,
              color: palette.text,
            }}
          >
            {t.flock.actions.cancel}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 rounded-full text-sm font-bold cursor-pointer disabled:opacity-60 min-h-[44px]"
            style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
          >
            {t.flock.actions.save}
          </button>
        </>
      }
    >
      {buyer ? (
        <div
          className="px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-2 text-xs font-bold"
          style={{ backgroundColor: palette.primarySoft, color: palette.primary }}
        >
          <span className="truncate">{buyer.name}</span>
          <span className="shrink-0 tabular-nums">
            {t.eggs.stock.available}: {maxSelectableEggs} {t.common.eggsUnit}
          </span>
        </div>
      ) : null}

      {stockShortage ? (
        <div
          className="p-3 rounded-xl text-[13px] font-semibold"
          style={{ backgroundColor: palette.warningSoft, color: palette.warning }}
        >
          {copy.economy.delivery.stockWarning(parsedQty, maxSelectableEggs)}
        </div>
      ) : null}

      {errorMessage ? (
        <div
          className="p-3 rounded-xl text-[13px] font-semibold"
          style={{ backgroundColor: palette.dangerSoft, color: palette.danger }}
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="grid grid-cols-3 gap-3">
        <FormField label={copy.economy.delivery.deliveredQtyLabel}>
          <input
            type="number"
            min={1}
            value={qty}
            onChange={(e) => {
              setQty(e.target.value);
              recalc(e.target.value, packSize, packPriceInput);
            }}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none tabular-nums"
            style={inputStyle}
          />
        </FormField>
        <FormField label={t.economy.form.packSizeLabel}>
          <input
            type="number"
            min={1}
            value={packSize}
            onChange={(e) => {
              setPackSize(e.target.value);
              recalc(qty, e.target.value, packPriceInput);
            }}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none tabular-nums"
            style={inputStyle}
          />
        </FormField>
        <FormField label={copy.economy.delivery.pricePerUnitLabel}>
          <input
            type="number"
            step="0.01"
            min={0}
            value={packPriceInput}
            onChange={(e) => {
              setPackPriceInput(e.target.value);
              recalc(qty, packSize, e.target.value);
            }}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none tabular-nums"
            style={inputStyle}
          />
        </FormField>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <FormField label={t.economy.form.totalLabel}>
          <input
            type="number"
            step="0.01"
            min={0}
            value={totalInput}
            onChange={(e) => setTotalInput(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none tabular-nums"
            style={inputStyle}
          />
        </FormField>

        {!isEditing ? (
          <FormField label={t.economy.form.initialPaidLabel}>
            <input
              type="number"
              step="0.01"
              min={0}
              value={initialPaidInput}
              onChange={(e) => setInitialPaidInput(e.target.value)}
              className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none tabular-nums"
              style={inputStyle}
            />
          </FormField>
        ) : (
          <FormField label={t.economy.form.dateLabel}>
            <input
              type="date"
              value={soldAt}
              onChange={(e) => setSoldAt(e.target.value)}
              className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
              style={inputStyle}
            />
          </FormField>
        )}
      </div>

      {!isEditing ? (
        <>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setInitialPaidInput(totalInput)}
              className="px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: palette.accentSoft,
                borderColor: palette.success,
                color: palette.success,
              }}
            >
              {t.economy.paymentStatuses.paid}
            </button>
            <button
              type="button"
              onClick={() => setInitialPaidInput("0.00")}
              className="px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: palette.warningSoft,
                borderColor: palette.warning,
                color: palette.warning,
              }}
            >
              {t.economy.paymentStatuses.pending}
            </button>
          </div>

          <FormField label={t.economy.form.dateLabel}>
            <input
              type="date"
              value={soldAt}
              onChange={(e) => setSoldAt(e.target.value)}
              className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
              style={inputStyle}
            />
          </FormField>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
              {t.economy.form.paymentMethodLabel}
            </span>
            <div className="flex flex-wrap gap-2">
              {METHODS.map((m) => {
                const selected = paymentMethod === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className="px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                      borderColor: selected ? palette.primary : palette.border,
                      color: selected ? palette.onPrimary : palette.text,
                    }}
                  >
                    {t.economy.paymentMethods[m]}
                  </button>
                );
              })}
            </div>
          </div>

          {buyer?.isRegular ? (
            <label className="flex items-center gap-2.5 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={advanceNextDelivery}
                onChange={(e) => setAdvanceNextDelivery(e.target.checked)}
                className="w-4 h-4 accent-[#1B4D3E]"
              />
              <span style={{ color: palette.text }}>
                {copy.economy.delivery.advanceNextDateLabel}
              </span>
            </label>
          ) : null}
        </>
      ) : null}

      <FormField label={t.economy.form.notesLabel}>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none resize-none"
          style={inputStyle}
        />
      </FormField>
    </ModalSheet>
  );
}
