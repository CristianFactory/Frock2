import React, { useEffect, useState } from "react";
import type { ReminderCategory, ReminderFrequency } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

export interface ReminderFormValues {
  title: string;
  notes: string;
  dueAt: string;
  dueTime: string;
  category: ReminderCategory;
  frequency: ReminderFrequency;
  customIntervalDays: number | null;
}

interface ReminderFormModalProps {
  visible: boolean;
  errorMessage?: string | null;
  onSubmit: (values: ReminderFormValues) => Promise<void>;
  onClose: () => void;
}

const CATEGORIES: ReminderCategory[] = ["general", "health", "feeding", "cleaning", "order"];
const FREQUENCIES: ReminderFrequency[] = ["once", "daily", "weekly", "monthly", "custom"];

export function ReminderFormModal({
  visible,
  errorMessage,
  onSubmit,
  onClose,
}: ReminderFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();
  const inputStyle = useInputStyle();

  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [dueAt, setDueAt] = useState(new Date().toISOString().slice(0, 10));
  const [dueTime, setDueTime] = useState("09:00");
  const [category, setCategory] = useState<ReminderCategory>("general");
  const [frequency, setFrequency] = useState<ReminderFrequency>("once");
  const [customDays, setCustomDays] = useState("7");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setTitle("");
      setNotes("");
      setDueAt(new Date().toISOString().slice(0, 10));
      setDueTime("09:00");
      setCategory("general");
      setFrequency("once");
      setCustomDays("7");
    }
  }, [visible]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSubmit({
        title,
        notes,
        dueAt,
        dueTime,
        category,
        frequency,
        customIntervalDays:
          frequency === "custom" ? Math.max(1, Number.parseInt(customDays, 10) || 1) : null,
      });
    } finally {
      setSaving(false);
    }
  };

  const catLabel = (cat: ReminderCategory) => {
    if (cat === "order") return t.reminders.categoryLabels.orders;
    if (cat === "collection") return t.eggs.title;
    return t.reminders.categoryLabels[cat];
  };

  return (
    <ModalSheet
      visible={visible}
      title={t.reminders.newReminder}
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

      <FormField label={t.reminders.form.titleLabel}>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        />
      </FormField>

      <div className="grid grid-cols-2 gap-3">
        <FormField label={t.reminders.form.dateLabel}>
          <input
            type="date"
            value={dueAt}
            onChange={(e) => setDueAt(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
        <FormField label={t.reminders.form.timeLabel}>
          <input
            type="time"
            value={dueTime}
            onChange={(e) => setDueTime(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
          {t.reminders.form.categoryLabel}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => {
            const selected = category === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className="px-2.5 py-1 rounded-full border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                  borderColor: selected ? palette.primary : palette.border,
                  color: selected ? palette.onPrimary : palette.text,
                }}
              >
                {catLabel(c)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
          {t.reminders.form.frequencyLabel}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {FREQUENCIES.map((f) => {
            const selected = frequency === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFrequency(f)}
                className="px-2.5 py-1 rounded-full border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                  borderColor: selected ? palette.primary : palette.border,
                  color: selected ? palette.onPrimary : palette.text,
                }}
              >
                {t.reminders.frequencies[f]}
              </button>
            );
          })}
        </div>
      </div>

      {frequency === "custom" ? (
        <FormField label={t.reminders.form.customDaysLabel}>
          <input
            type="number"
            min={1}
            value={customDays}
            onChange={(e) => setCustomDays(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      ) : null}

      <FormField label={t.reminders.form.notesLabel}>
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
