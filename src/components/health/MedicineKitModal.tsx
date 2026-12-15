import React, { useEffect, useState } from "react";
import type { MedicineKitItem, MedicineUnit } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

export interface KitFormValues {
  name: string;
  quantity: number;
  unit: MedicineUnit;
  lowStockThreshold: number;
  expiresAt: string;
  notes: string;
}

interface MedicineKitModalProps {
  visible: boolean;
  initialItem?: MedicineKitItem | null;
  errorMessage?: string | null;
  onSubmit: (values: KitFormValues) => Promise<void>;
  onClose: () => void;
}

const UNITS: MedicineUnit[] = ["ml", "g", "dose", "unit", "pack"];

export function MedicineKitModal({
  visible,
  initialItem,
  errorMessage,
  onSubmit,
  onClose,
}: MedicineKitModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();
  const inputStyle = useInputStyle();

  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState<MedicineUnit>("unit");
  const [threshold, setThreshold] = useState("1");
  const [expiresAt, setExpiresAt] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setName(initialItem?.name ?? "");
      setQuantity(initialItem ? String(initialItem.quantity) : "");
      setUnit(initialItem?.unit ?? "unit");
      setThreshold(initialItem ? String(initialItem.lowStockThreshold) : "1");
      setExpiresAt(initialItem?.expiresAt ?? "");
      setNotes(initialItem?.notes ?? "");
    }
  }, [visible, initialItem]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSubmit({
        name,
        quantity: Number.parseFloat(quantity.replace(",", ".")) || 0,
        unit,
        lowStockThreshold: Number.parseFloat(threshold.replace(",", ".")) || 0,
        expiresAt,
        notes,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={initialItem ? t.health.editKitItem : t.health.newKitItem}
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

      <FormField label={t.health.kit.nameLabel}>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        />
      </FormField>

      <div className="grid grid-cols-2 gap-3">
        <FormField label={t.health.kit.quantityLabel}>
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
        <FormField label={t.health.kit.thresholdLabel}>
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
          {t.health.kit.unitLabel}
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
                {t.health.kit.units[u]}
              </button>
            );
          })}
        </div>
      </div>

      <FormField label={t.health.kit.expiresAtLabel}>
        <input
          type="date"
          value={expiresAt}
          onChange={(e) => setExpiresAt(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        />
      </FormField>

      <FormField label={t.health.form.notesLabel}>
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
