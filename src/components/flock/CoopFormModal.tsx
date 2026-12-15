import React, { useEffect, useState } from "react";
import type { Coop, ManagementMode } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";
import { SegmentedControl } from "../ui/SegmentedControl";

export interface CoopFormValues {
  name: string;
  capacity: number;
  locationNote: string;
  managementMode: ManagementMode;
  notes: string;
}

interface CoopFormModalProps {
  visible: boolean;
  initialCoop?: Coop | null;
  defaultMode: ManagementMode;
  errorMessage?: string | null;
  onSubmit: (values: CoopFormValues) => Promise<void>;
  onClose: () => void;
}

export function CoopFormModal({
  visible,
  initialCoop,
  defaultMode,
  errorMessage,
  onSubmit,
  onClose,
}: CoopFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();
  const inputStyle = useInputStyle();

  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("20");
  const [locationNote, setLocationNote] = useState("");
  const [managementMode, setManagementMode] = useState<ManagementMode>(defaultMode);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setName(initialCoop?.name ?? "");
      setCapacity(String(initialCoop?.capacity ?? 20));
      setLocationNote(initialCoop?.locationNote ?? "");
      setManagementMode(initialCoop?.managementMode ?? defaultMode);
      setNotes(initialCoop?.notes ?? "");
    }
  }, [visible, initialCoop, defaultMode]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSubmit({
        name,
        capacity: Number.parseInt(capacity, 10) || 0,
        locationNote,
        managementMode,
        notes,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={initialCoop ? t.flock.editCoop : t.flock.newCoop}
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

      <FormField label={t.flock.coopNameLabel}>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label={t.flock.coopCapacityLabel}>
          <input
            type="number"
            min={1}
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>

        <FormField label={t.flock.coopLocationLabel}>
          <input
            type="text"
            value={locationNote}
            onChange={(e) => setLocationNote(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
          {t.flock.coopModeLabel}
        </span>
        <SegmentedControl
          value={managementMode}
          onChange={setManagementMode}
          options={[
            { value: "group", label: t.settings.modeGroup },
            { value: "individual", label: t.settings.modeIndividual },
            { value: "hybrid", label: t.settings.modeHybrid },
          ]}
        />
      </div>

      <FormField label={t.flock.coopDescriptionLabel}>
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
