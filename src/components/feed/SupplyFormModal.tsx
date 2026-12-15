import React, { useEffect, useState } from "react";
import type { FeedCategory, FeedSupply, FeedUnit } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

export interface SupplyFormValues {
  name: string;
  category: FeedCategory;
  quantity: number;
  unit: FeedUnit;
  lowStockThreshold: number;
  initialPurchaseCostCents: number;
  supplier: string;
  notes: string;
}

interface SupplyFormModalProps {
  visible: boolean;
  initialSupply?: FeedSupply | null;
  errorMessage?: string | null;
  onSubmit: (values: SupplyFormValues) => Promise<void>;
  onClose: () => void;
}

const CATEGORIES: FeedCategory[] = [
  "layer_feed",
  "starter",
  "scratch",
  "grit",
  "supplement",
  "mix",
  "bedding",
  "other",
];
const UNITS: FeedUnit[] = ["kg", "g", "l", "bag", "unit"];

export function SupplyFormModal({
  visible,
  initialSupply,
  errorMessage,
  onSubmit,
  onClose,
}: SupplyFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();
  const inputStyle = useInputStyle();

  const [name, setName] = useState("");
  const [category, setCategory] = useState<FeedCategory>("layer_feed");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState<FeedUnit>("kg");
  const [threshold, setThreshold] = useState("5");
  const [costInput, setCostInput] = useState("0");
  const [supplier, setSupplier] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setName(initialSupply?.name ?? "");
      setCategory(initialSupply?.category ?? "layer_feed");
      setQuantity(initialSupply ? String(initialSupply.quantity) : "");
      setUnit(initialSupply?.unit ?? "kg");
      setThreshold(initialSupply ? String(initialSupply.lowStockThreshold) : "5");
      setCostInput("0");
      setSupplier("");
      setNotes(initialSupply?.notes ?? "");
    }
  }, [visible, initialSupply]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const costCents = Math.round(
        (Number.parseFloat(costInput.replace(",", ".")) || 0) * 100
      );
      await onSubmit({
        name,
        category,
        quantity: Number.parseFloat(quantity.replace(",", ".")) || 0,
        unit,
        lowStockThreshold: Number.parseFloat(threshold.replace(",", ".")) || 0,
        initialPurchaseCostCents: costCents,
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
      title={initialSupply ? t.feed.editSupply : t.feed.newSupply}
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

      <FormField label={t.feed.form.nameLabel}>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        />
      </FormField>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
          {t.feed.form.categoryLabel}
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
                {t.feed.categories[cat]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {!initialSupply ? (
          <FormField label={t.feed.form.quantityLabel}>
            <input
              type="number"
              step="0.1"
              min={0}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
              style={inputStyle}
            />
          </FormField>
        ) : null}
        <FormField label={t.feed.form.thresholdLabel}>
          <input
            type="number"
            step="0.1"
            min={0}
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
          {t.feed.form.unitLabel}
        </span>
        <div className="flex flex-wrap gap-2">
          {UNITS.map((u) => {
            const selected = unit === u;
            return (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                className="px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                  borderColor: selected ? palette.primary : palette.border,
                  color: selected ? palette.onPrimary : palette.text,
                }}
              >
                {t.feed.units[u]}
              </button>
            );
          })}
        </div>
      </div>

      {!initialSupply ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label={t.feed.form.initialCostLabel}>
            <input
              type="number"
              step="0.01"
              min={0}
              value={costInput}
              onChange={(e) => setCostInput(e.target.value)}
              className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
              style={inputStyle}
            />
          </FormField>
          <FormField label={t.feed.form.supplierLabel}>
            <input
              type="text"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
              style={inputStyle}
            />
          </FormField>
        </div>
      ) : null}

      <FormField label={t.feed.form.notesLabel}>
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
