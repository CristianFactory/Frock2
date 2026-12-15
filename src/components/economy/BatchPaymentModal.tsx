import React, { useEffect, useMemo, useState } from "react";
import type { Buyer, PaymentMethod, Sale } from "../../core/models";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { formatCents, formatDateShort } from "../../core/utils/formatting";
import { useTranslation } from "../../i18n/I18nProvider";
import { getUiCopy } from "../../i18n/uiCopy";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

interface BatchPaymentModalProps {
  visible: boolean;
  buyer: Buyer | null;
  unpaidSales: Sale[];
  errorMessage?: string | null;
  onSubmit: (values: {
    totalAmountCents: number;
    saleIds: string[];
    paidAt: string;
    method: PaymentMethod;
    notes: string;
  }) => Promise<void>;
  onClose: () => void;
}

const METHODS: PaymentMethod[] = ["cash", "transfer", "bizum", "other"];

export function BatchPaymentModal({
  visible,
  buyer,
  unpaidSales,
  errorMessage,
  onSubmit,
  onClose,
}: BatchPaymentModalProps) {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const { settings } = useFlockApp();
  const inputStyle = useInputStyle();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [amountInput, setAmountInput] = useState("0.00");
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const sortedUnpaid = useMemo(
    () =>
      [...unpaidSales]
        .filter((s) => !s.isCancelled && !s.deletedAt && s.totalCents - s.paidCents > 0)
        .sort((a, b) => a.soldAt.localeCompare(b.soldAt)),
    [unpaidSales]
  );

  const totalDebtCents = useMemo(
    () => sortedUnpaid.reduce((acc, s) => acc + Math.max(0, s.totalCents - s.paidCents), 0),
    [sortedUnpaid]
  );

  const selectedDebtCents = useMemo(() => {
    const set = new Set(selectedIds);
    return sortedUnpaid
      .filter((s) => set.has(s.id))
      .reduce((acc, s) => acc + Math.max(0, s.totalCents - s.paidCents), 0);
  }, [sortedUnpaid, selectedIds]);

  useEffect(() => {
    if (!visible) return;
    const allIds = sortedUnpaid.map((s) => s.id);
    setSelectedIds(allIds);
    setAmountInput((totalDebtCents / 100).toFixed(2));
    setPaidAt(new Date().toISOString().slice(0, 10));
    setMethod("cash");
    setNotes("");
  }, [visible, sortedUnpaid, totalDebtCents]);

  const toggleSale = (saleId: string) => {
    const next = selectedIds.includes(saleId)
      ? selectedIds.filter((id) => id !== saleId)
      : [...selectedIds, saleId];
    setSelectedIds(next);
    const set = new Set(next);
    const sum = sortedUnpaid
      .filter((s) => set.has(s.id))
      .reduce((acc, s) => acc + Math.max(0, s.totalCents - s.paidCents), 0);
    setAmountInput((sum / 100).toFixed(2));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const totalAmountCents = Math.round(
        (Number.parseFloat(amountInput.replace(",", ".")) || 0) * 100
      );
      await onSubmit({
        totalAmountCents,
        saleIds: selectedIds,
        paidAt,
        method,
        notes,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={copy.economy.delivery.collectMultiTitle}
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
            disabled={saving || sortedUnpaid.length === 0 || selectedIds.length === 0}
            className="px-5 py-2 rounded-full text-sm font-bold cursor-pointer disabled:opacity-50 min-h-[44px]"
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
          style={{ backgroundColor: palette.warningSoft, color: palette.warning }}
        >
          <span className="truncate">{buyer.name}</span>
          <span className="shrink-0 tabular-nums">
            {copy.economy.delivery.selectedDebtLabel}:{" "}
            {formatCents(selectedDebtCents, locale, settings.currency)}
          </span>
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

      {sortedUnpaid.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
            {copy.economy.delivery.selectDeliveriesLabel}
          </span>
          <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto">
            {sortedUnpaid.map((s) => {
              const rem = Math.max(0, s.totalCents - s.paidCents);
              const checked = selectedIds.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggleSale(s.id)}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left cursor-pointer"
                  style={{
                    backgroundColor: checked ? palette.primarySoft : palette.surfaceMuted,
                    borderColor: checked ? palette.primary : palette.border,
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      readOnly
                      className="w-4 h-4 accent-[#1B4D3E] shrink-0"
                    />
                    <span className="text-xs font-bold truncate" style={{ color: palette.text }}>
                      {formatDateShort(s.soldAt, locale)} · {s.eggQuantity} {t.common.eggsUnit}
                    </span>
                  </div>
                  <span
                    className="text-xs font-extrabold tabular-nums shrink-0"
                    style={{ color: palette.warning }}
                  >
                    {formatCents(rem, locale, settings.currency)}
                  </span>
                </button>
              );
            })}
          </div>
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
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none tabular-nums"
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
