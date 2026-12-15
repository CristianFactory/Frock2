import React, { useEffect, useState } from "react";
import type { EggMovementType } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

export type OutboundMovementType = Exclude<EggMovementType, "collection">;

interface MovementFormModalProps {
  visible: boolean;
  availableEggs: number;
  errorMessage?: string | null;
  onSubmit: (
    movementType: OutboundMovementType,
    quantity: number,
    occurredAt: string,
    notes: string
  ) => Promise<void>;
  onClose: () => void;
}

const MOVEMENT_TYPES: OutboundMovementType[] = [
  "consumption",
  "reservation",
  "sale",
  "breakage",
];

export function MovementFormModal({
  visible,
  availableEggs,
  errorMessage,
  onSubmit,
  onClose,
}: MovementFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();
  const inputStyle = useInputStyle();

  const [movementType, setMovementType] = useState<OutboundMovementType>("consumption");
  const [quantity, setQuantity] = useState("");
  const [occurredAt, setOccurredAt] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setMovementType("consumption");
      setQuantity("");
      setOccurredAt(new Date().toISOString().slice(0, 10));
      setNotes("");
    }
  }, [visible]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSubmit(
        movementType,
        Number.parseInt(quantity, 10) || 0,
        occurredAt,
        notes
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={t.eggs.stock.registerMovement}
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
        className="px-3.5 py-2.5 rounded-xl text-xs font-bold"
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

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
          {t.eggs.stock.movementTypeLabel}
        </span>
        <div className="flex flex-wrap gap-2">
          {MOVEMENT_TYPES.map((mt) => {
            const selected = movementType === mt;
            return (
              <button
                key={mt}
                type="button"
                onClick={() => setMovementType(mt)}
                className="px-3 py-1.5 rounded-full border text-[13px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                  borderColor: selected ? palette.primary : palette.border,
                  color: selected ? palette.onPrimary : palette.text,
                }}
              >
                {t.eggs.stock.types[mt]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label={t.eggs.form.quantityLabel}>
          <input
            type="number"
            min={1}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
        <FormField label={t.eggs.form.dateLabel}>
          <input
            type="date"
            value={occurredAt}
            onChange={(e) => setOccurredAt(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      </div>

      <FormField label={t.eggs.form.notesLabel}>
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
