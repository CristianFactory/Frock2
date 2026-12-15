import React, { useEffect, useState } from "react";
import type { Coop, WaterCareType } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

interface WaterCareModalProps {
  visible: boolean;
  coops: Coop[];
  errorMessage?: string | null;
  onSubmit: (
    careType: WaterCareType,
    coopId: string | null,
    loggedAt: string,
    notes: string
  ) => Promise<void>;
  onClose: () => void;
}

const CARE_TYPES: WaterCareType[] = [
  "water_check",
  "drinker_clean",
  "feeder_clean",
  "bedding_change",
  "other",
];

export function WaterCareModal({
  visible,
  coops,
  errorMessage,
  onSubmit,
  onClose,
}: WaterCareModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();
  const inputStyle = useInputStyle();

  const [careType, setCareType] = useState<WaterCareType>("water_check");
  const [coopId, setCoopId] = useState<string | null>(null);
  const [loggedAt, setLoggedAt] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setCareType("water_check");
      setCoopId(coops[0]?.id ?? null);
      setLoggedAt(new Date().toISOString().slice(0, 10));
      setNotes("");
    }
  }, [visible, coops]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSubmit(careType, coopId, loggedAt, notes);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={t.feed.newWaterCare}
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
          {t.feed.form.careTypeLabel}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {CARE_TYPES.map((ct) => {
            const selected = careType === ct;
            return (
              <button
                key={ct}
                type="button"
                onClick={() => setCareType(ct)}
                className="px-2.5 py-1 rounded-full border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                  borderColor: selected ? palette.primary : palette.border,
                  color: selected ? palette.onPrimary : palette.text,
                }}
              >
                {t.feed.careTypes[ct]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label={t.feed.form.coopLabel}>
          <select
            value={coopId ?? ""}
            onChange={(e) => setCoopId(e.target.value || null)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          >
            <option value="">{t.feed.form.noCoop}</option>
            {coops.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label={t.feed.form.dateLabel}>
          <input
            type="date"
            value={loggedAt}
            onChange={(e) => setLoggedAt(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      </div>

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
