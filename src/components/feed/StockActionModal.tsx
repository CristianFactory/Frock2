import React, { useEffect, useState } from "react";
import type {
  Coop,
  FeedSupply,
  FlockGroup,
  HealthTargetType,
  Hen,
} from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

export type StockActionMode = "purchase" | "consumption" | "adjustment";

export interface StockActionValues {
  mode: StockActionMode;
  quantity: number;
  totalCostCents: number;
  supplier: string;
  date: string;
  targetType: HealthTargetType;
  targetId: string | null;
  notes: string;
}

interface StockActionModalProps {
  visible: boolean;
  mode: StockActionMode;
  supply: FeedSupply | null;
  coops: Coop[];
  groups: FlockGroup[];
  hens: Hen[];
  errorMessage?: string | null;
  onSubmit: (values: StockActionValues) => Promise<void>;
  onClose: () => void;
}

const TARGET_TYPES: HealthTargetType[] = ["coop", "group", "hen"];

export function StockActionModal({
  visible,
  mode,
  supply,
  coops,
  groups,
  hens,
  errorMessage,
  onSubmit,
  onClose,
}: StockActionModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();
  const inputStyle = useInputStyle();

  const [quantity, setQuantity] = useState("");
  const [costInput, setCostInput] = useState("0");
  const [supplier, setSupplier] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [targetType, setTargetType] = useState<HealthTargetType>("coop");
  const [targetId, setTargetId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setQuantity(mode === "adjustment" && supply ? String(supply.quantity) : "");
      setCostInput("0");
      setSupplier("");
      setDate(new Date().toISOString().slice(0, 10));
      setTargetType("coop");
      setTargetId(coops[0]?.id ?? null);
      setNotes("");
    }
  }, [visible, mode, supply, coops]);

  const targetOptions =
    targetType === "coop"
      ? coops.map((c) => ({ id: c.id, label: c.name }))
      : targetType === "group"
        ? groups.map((g) => ({ id: g.id, label: g.name }))
        : hens.map((h) => ({
            id: h.id,
            label: h.name ? `${h.name} (${h.ringCode})` : h.ringCode,
          }));

  const title =
    mode === "purchase"
      ? t.feed.recordPurchase
      : mode === "consumption"
        ? t.feed.recordConsumption
        : t.feed.recordAdjustment;

  const qtyLabel =
    mode === "purchase"
      ? t.feed.form.purchaseQtyLabel
      : mode === "consumption"
        ? t.feed.form.consumedQtyLabel
        : t.feed.form.newQuantityLabel;

  const handleSave = async () => {
    setSaving(true);
    try {
      const totalCostCents = Math.round(
        (Number.parseFloat(costInput.replace(",", ".")) || 0) * 100
      );
      await onSubmit({
        mode,
        quantity: Number.parseFloat(quantity.replace(",", ".")) || 0,
        totalCostCents,
        supplier,
        date,
        targetType,
        targetId,
        notes,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={`${title}${supply ? ` · ${supply.name}` : ""}`}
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
      {supply ? (
        <div
          className="px-3.5 py-2 rounded-xl text-xs font-bold"
          style={{ backgroundColor: palette.primarySoft, color: palette.primary }}
        >
          {supply.quantity} {t.feed.units[supply.unit]}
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

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label={qtyLabel}>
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
        <FormField label={t.feed.form.dateLabel}>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      </div>

      {mode === "purchase" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label={t.feed.form.purchaseCostLabel}>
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

      {mode === "consumption" ? (
        <>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
              {t.feed.form.targetTypeLabel}
            </span>
            <div className="flex flex-wrap gap-2">
              {TARGET_TYPES.map((tt) => {
                const selected = targetType === tt;
                return (
                  <button
                    key={tt}
                    type="button"
                    onClick={() => {
                      setTargetType(tt);
                      const first =
                        tt === "coop"
                          ? coops[0]?.id ?? null
                          : tt === "group"
                            ? groups[0]?.id ?? null
                            : hens[0]?.id ?? null;
                      setTargetId(first);
                    }}
                    className="px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                      borderColor: selected ? palette.primary : palette.border,
                      color: selected ? palette.onPrimary : palette.text,
                    }}
                  >
                    {t.health.targets[tt]}
                  </button>
                );
              })}
            </div>
          </div>

          <FormField label={t.health.form.targetLabel}>
            <select
              value={targetId ?? ""}
              onChange={(e) => setTargetId(e.target.value || null)}
              className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
              style={inputStyle}
            >
              <option value="">—</option>
              {targetOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </FormField>
        </>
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
