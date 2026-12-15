import React, { useEffect, useState } from "react";
import type { LossReason } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

interface LossFormModalProps {
  visible: boolean;
  groupName: string;
  errorMessage?: string | null;
  onSubmit: (count: number, reason: LossReason, notes: string) => Promise<void>;
  onClose: () => void;
}

const REASONS: LossReason[] = ["natural", "illness", "predator", "sale", "other"];

export function LossFormModal({
  visible,
  groupName,
  errorMessage,
  onSubmit,
  onClose,
}: LossFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();
  const inputStyle = useInputStyle();

  const [count, setCount] = useState("1");
  const [reason, setReason] = useState<LossReason>("natural");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setCount("1");
      setReason("natural");
      setNotes("");
    }
  }, [visible]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSubmit(Number.parseInt(count, 10) || 0, reason, notes);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={`${t.flock.recordLoss} — ${groupName}`}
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
            className="px-5 py-2 rounded-full text-sm font-bold text-white cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: palette.danger }}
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

      <FormField label={t.flock.lossCountLabel}>
        <input
          type="number"
          min={1}
          value={count}
          onChange={(e) => setCount(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        />
      </FormField>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
          {t.flock.lossReasonLabel}
        </span>
        <div className="flex flex-wrap gap-2">
          {REASONS.map((r) => {
            const selected = reason === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className="px-3 py-1.5 rounded-full border text-[13px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: selected ? palette.danger : palette.surfaceMuted,
                  borderColor: selected ? palette.danger : palette.border,
                  color: selected ? "#FFFFFF" : palette.text,
                }}
              >
                {t.flock.lossReasons[r]}
              </button>
            );
          })}
        </div>
      </div>

      <FormField label={t.flock.groupNotesLabel}>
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
