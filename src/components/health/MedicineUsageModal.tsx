import React, { useEffect, useState } from "react";
import type { MedicineKitItem } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

interface MedicineUsageModalProps {
  visible: boolean;
  item: MedicineKitItem | null;
  errorMessage?: string | null;
  onSubmit: (quantityUsed: number, usedAt: string, notes: string) => Promise<void>;
  onClose: () => void;
}

export function MedicineUsageModal({
  visible,
  item,
  errorMessage,
  onSubmit,
  onClose,
}: MedicineUsageModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();
  const inputStyle = useInputStyle();

  const [qty, setQty] = useState("1");
  const [usedAt, setUsedAt] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setQty("1");
      setUsedAt(new Date().toISOString().slice(0, 10));
      setNotes("");
    }
  }, [visible]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const parsed = Number.parseFloat(qty.replace(",", "."));
      await onSubmit(Number.isFinite(parsed) ? parsed : 0, usedAt, notes);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={`${t.health.useKitItem}${item ? ` · ${item.name}` : ""}`}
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
      {item ? (
        <div
          className="px-3.5 py-2 rounded-xl text-xs font-bold"
          style={{ backgroundColor: palette.primarySoft, color: palette.primary }}
        >
          {item.quantity} {t.health.kit.units[item.unit]}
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
        <FormField label={t.health.kit.useQuantityLabel}>
          <input
            type="number"
            step="0.1"
            min={0.1}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
        <FormField label={t.health.form.recordedAtLabel}>
          <input
            type="date"
            value={usedAt}
            onChange={(e) => setUsedAt(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      </div>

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
