import React, { useEffect, useState } from "react";
import type { PaymentMethod, Sale } from "../../core/models";
import { formatCents } from "../../core/utils/formatting";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

interface PaymentModalProps {
  visible: boolean;
  sale: Sale | null;
  errorMessage?: string | null;
  onSubmit: (
    amountCents: number,
    paidAt: string,
    method: PaymentMethod,
    notes: string
  ) => Promise<void>;
  onClose: () => void;
}

const METHODS: PaymentMethod[] = ["cash", "transfer", "bizum", "other"];

export function PaymentModal({
  visible,
  sale,
  errorMessage,
  onSubmit,
  onClose,
}: PaymentModalProps) {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const { settings } = useFlockApp();
  const inputStyle = useInputStyle();

  const [amountInput, setAmountInput] = useState("");
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const remaining = sale ? Math.max(0, sale.totalCents - sale.paidCents) : 0;

  useEffect(() => {
    if (visible && sale) {
      setAmountInput((remaining / 100).toFixed(2));
      setPaidAt(new Date().toISOString().slice(0, 10));
      setMethod("cash");
      setNotes("");
    }
  }, [visible, sale, remaining]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const amountCents = Math.round(
        (Number.parseFloat(amountInput.replace(",", ".")) || 0) * 100
      );
      await onSubmit(amountCents, paidAt, method, notes);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={t.economy.sales.recordPayment}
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
      {sale ? (
        <div
          className="px-3.5 py-2 rounded-xl text-xs font-bold"
          style={{ backgroundColor: palette.warningSoft, color: palette.warning }}
        >
          {t.economy.sales.pendingLabel}: {formatCents(remaining, locale, settings.currency)}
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

      <div className="grid grid-cols-2 gap-3">
        <FormField label={t.economy.form.paymentAmountLabel}>
          <input
            type="number"
            step="0.01"
            min={0}
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
        <FormField label={t.economy.form.dateLabel}>
          <input
            type="date"
            value={paidAt}
            onChange={(e) => setPaidAt(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
          {t.economy.form.paymentMethodLabel}
        </span>
        <div className="flex flex-wrap gap-2">
          {METHODS.map((m) => {
            const selected = method === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMethod(m)}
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
