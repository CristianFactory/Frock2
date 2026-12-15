import React, { useEffect, useState } from "react";
import { calculateEggTotalCents } from "../../core/database/economyRepository";
import type { Buyer, EggPricingConfig, PaymentMethod } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

export interface SaleFormValues {
  buyerId: string | null;
  eggQuantity: number;
  unitPackSize: number;
  unitPackPriceCents: number;
  totalCents: number;
  initialPaidCents: number;
  paymentMethod: PaymentMethod;
  soldAt: string;
  notes: string;
}

interface SaleFormModalProps {
  visible: boolean;
  availableEggs: number;
  pricing: EggPricingConfig;
  buyers: Buyer[];
  errorMessage?: string | null;
  onSubmit: (values: SaleFormValues) => Promise<void>;
  onClose: () => void;
}

const METHODS: PaymentMethod[] = ["cash", "transfer", "bizum", "other"];

export function SaleFormModal({
  visible,
  availableEggs,
  pricing,
  buyers,
  errorMessage,
  onSubmit,
  onClose,
}: SaleFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();
  const inputStyle = useInputStyle();

  const [buyerId, setBuyerId] = useState<string | null>(null);
  const [qty, setQty] = useState("12");
  const [packSize, setPackSize] = useState(String(pricing.packSize));
  const [packPriceInput, setPackPriceInput] = useState(
    (pricing.packPriceCents / 100).toFixed(2)
  );
  const [totalInput, setTotalInput] = useState("");
  const [initialPaidInput, setInitialPaidInput] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [soldAt, setSoldAt] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      const defaultPackSize = pricing.packSize;
      const defaultPriceCents = pricing.packPriceCents;
      const autoTotal = calculateEggTotalCents(12, defaultPackSize, defaultPriceCents);
      setBuyerId(buyers[0]?.id ?? null);
      setQty("12");
      setPackSize(String(defaultPackSize));
      setPackPriceInput((defaultPriceCents / 100).toFixed(2));
      setTotalInput((autoTotal / 100).toFixed(2));
      setInitialPaidInput((autoTotal / 100).toFixed(2));
      setPaymentMethod("cash");
      setSoldAt(new Date().toISOString().slice(0, 10));
      setNotes("");
    }
  }, [visible, pricing, buyers]);

  const recalc = (qStr: string, psStr: string, ppStr: string) => {
    const q = Number.parseInt(qStr, 10) || 0;
    const ps = Math.max(1, Number.parseInt(psStr, 10) || 12);
    const ppCents = Math.round((Number.parseFloat(ppStr.replace(",", ".")) || 0) * 100);
    const nextTotal = Math.round((q / ps) * ppCents);
    const formatted = (nextTotal / 100).toFixed(2);
    setTotalInput(formatted);
    setInitialPaidInput(formatted);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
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
        buyerId,
        eggQuantity: Number.parseInt(qty, 10) || 0,
        unitPackSize: Math.max(1, Number.parseInt(packSize, 10) || 12),
        unitPackPriceCents,
        totalCents,
        initialPaidCents,
        paymentMethod,
        soldAt,
        notes,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={t.economy.sales.newSale}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full border text-sm font-bold cursor-pointer"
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
            className="px-5 py-2 rounded-full text-sm font-bold cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
          >
            {t.flock.actions.save}
          </button>
        </>
      }
    >
      <div
        className="px-3.5 py-2 rounded-xl text-xs font-bold"
        style={{ backgroundColor: palette.primarySoft, color: palette.primary }}
      >
        {t.eggs.stock.available}: {availableEggs} {t.common.eggsUnit}
      </div>

      {errorMessage ? (
        <div
          className="p-3 rounded-xl text-[13px] font-semibold"
          style={{ backgroundColor: palette.dangerSoft, color: palette.danger }}
        >
          {errorMessage}
        </div>
      ) : null}

      <FormField label={t.economy.form.buyerLabel}>
        <select
          value={buyerId ?? ""}
          onChange={(e) => setBuyerId(e.target.value || null)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        >
          <option value="">{t.economy.sales.occasionalBuyer}</option>
          {buyers.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </FormField>

      <div className="grid grid-cols-3 gap-3">
        <FormField label={t.economy.form.eggQuantityLabel}>
          <input
            type="number"
            min={1}
            value={qty}
            onChange={(e) => {
              setQty(e.target.value);
              recalc(e.target.value, packSize, packPriceInput);
            }}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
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
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
        <FormField label={t.economy.form.packPriceLabel}>
          <input
            type="number"
            step="0.01"
            min={0}
            value={packPriceInput}
            onChange={(e) => {
              setPackPriceInput(e.target.value);
              recalc(qty, packSize, e.target.value);
            }}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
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
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
        <FormField label={t.economy.form.initialPaidLabel}>
          <input
            type="number"
            step="0.01"
            min={0}
            value={initialPaidInput}
            onChange={(e) => setInitialPaidInput(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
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
