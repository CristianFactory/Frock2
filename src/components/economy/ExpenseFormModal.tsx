import React, { useEffect, useState } from "react";
import type { Coop, ExpenseCategory } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

export interface ExpenseFormValues {
  category: ExpenseCategory;
  customCategory: string;
  coopId: string | null;
  title: string;
  amountCents: number;
  incurredAt: string;
  supplier: string;
  notes: string;
}

interface ExpenseFormModalProps {
  visible: boolean;
  coops: Coop[];
  errorMessage?: string | null;
  onSubmit: (values: ExpenseFormValues) => Promise<void>;
  onClose: () => void;
}

const CATEGORIES: ExpenseCategory[] = [
  "feed",
  "health",
  "equipment",
  "maintenance",
  "birds",
  "transport",
  "other",
];

export function ExpenseFormModal({
  visible,
  coops,
  errorMessage,
  onSubmit,
  onClose,
}: ExpenseFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();
  const inputStyle = useInputStyle();

  const [category, setCategory] = useState<ExpenseCategory>("equipment");
  const [customCategory, setCustomCategory] = useState("");
  const [coopId, setCoopId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [incurredAt, setIncurredAt] = useState(new Date().toISOString().slice(0, 10));
  const [supplier, setSupplier] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setCategory("equipment");
      setCustomCategory("");
      setCoopId(null);
      setTitle("");
      setAmountInput("");
      setIncurredAt(new Date().toISOString().slice(0, 10));
      setSupplier("");
      setNotes("");
    }
  }, [visible]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const amountCents = Math.round(
        (Number.parseFloat(amountInput.replace(",", ".")) || 0) * 100
      );
      await onSubmit({
        category,
        customCategory,
        coopId,
        title,
        amountCents,
        incurredAt,
        supplier,
        notes,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={t.economy.expenses.newExpense}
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
      {errorMessage ? (
        <div
          className="p-3 rounded-xl text-[13px] font-semibold"
          style={{ backgroundColor: palette.dangerSoft, color: palette.danger }}
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
          {t.economy.form.expenseCategoryLabel}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => {
            const selected = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className="px-2.5 py-1 rounded-full border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                  borderColor: selected ? palette.primary : palette.border,
                  color: selected ? palette.onPrimary : palette.text,
                }}
              >
                {t.economy.expenses.categories[cat]}
              </button>
            );
          })}
        </div>
      </div>

      {category === "other" ? (
        <FormField label={t.economy.form.customCategoryLabel}>
          <input
            type="text"
            value={customCategory}
            onChange={(e) => setCustomCategory(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      ) : null}

      <FormField label={t.economy.form.expenseTitleLabel}>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label={t.economy.form.totalLabel}>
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
            value={incurredAt}
            onChange={(e) => setIncurredAt(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label={t.economy.form.expenseCoopLabel}>
          <select
            value={coopId ?? ""}
            onChange={(e) => setCoopId(e.target.value || null)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          >
            <option value="">{t.economy.form.noCoop}</option>
            {coops.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label={t.economy.form.supplierLabel}>
          <input
            type="text"
            value={supplier}
            onChange={(e) => setSupplier(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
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
