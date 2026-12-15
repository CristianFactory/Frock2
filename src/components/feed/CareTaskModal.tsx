import React, { useEffect, useState } from "react";
import type { ReminderFrequency } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

interface CareTaskModalProps {
  visible: boolean;
  errorMessage?: string | null;
  onSubmit: (
    title: string,
    category: "feeding" | "cleaning",
    dueAt: string,
    frequency: ReminderFrequency
  ) => Promise<void>;
  onClose: () => void;
}

const FREQUENCIES: ("once" | "daily" | "weekly" | "monthly")[] = ["once", "daily", "weekly", "monthly"];

export function CareTaskModal({
  visible,
  errorMessage,
  onSubmit,
  onClose,
}: CareTaskModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();
  const inputStyle = useInputStyle();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<"feeding" | "cleaning">("feeding");
  const [dueAt, setDueAt] = useState(new Date().toISOString().slice(0, 10));
  const [frequency, setFrequency] = useState<ReminderFrequency>("daily");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setTitle("");
      setCategory("feeding");
      setDueAt(new Date().toISOString().slice(0, 10));
      setFrequency("daily");
    }
  }, [visible]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSubmit(title, category, dueAt, frequency);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={t.feed.newCareTask}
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

      <FormField label={t.feed.form.taskTitleLabel}>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        />
      </FormField>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
          {t.feed.form.taskCategoryLabel}
        </span>
        <div className="flex gap-2">
          {(["feeding", "cleaning"] as const).map((cat) => {
            const selected = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className="px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                  borderColor: selected ? palette.primary : palette.border,
                  color: selected ? palette.onPrimary : palette.text,
                }}
              >
                {t.reminders.categoryLabels[cat]}
              </button>
            );
          })}
        </div>
      </div>

      <FormField label={t.feed.form.dateLabel}>
        <input
          type="date"
          value={dueAt}
          onChange={(e) => setDueAt(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        />
      </FormField>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
          {t.feed.form.frequencyLabel}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {FREQUENCIES.map((f) => {
            const selected = frequency === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFrequency(f)}
                className="px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                  borderColor: selected ? palette.primary : palette.border,
                  color: selected ? palette.onPrimary : palette.text,
                }}
              >
                {t.feed.frequencies[f]}
              </button>
            );
          })}
        </div>
      </div>
    </ModalSheet>
  );
}
