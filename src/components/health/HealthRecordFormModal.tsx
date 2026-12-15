import React, { useEffect, useState } from "react";
import type {
  Coop,
  FlockGroup,
  HealthRecord,
  HealthRecordStatus,
  HealthRecordType,
  HealthSeverity,
  HealthTargetType,
  Hen,
} from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

export interface HealthFormValues {
  targetType: HealthTargetType;
  targetId: string;
  type: HealthRecordType;
  title: string;
  symptoms: string;
  severity: HealthSeverity;
  medication: string;
  dosage: string;
  status: HealthRecordStatus;
  recordedAt: string;
  startDate: string;
  endDate: string;
  nextDueAt: string;
  notes: string;
  createReminder: boolean;
}

interface HealthRecordFormModalProps {
  visible: boolean;
  initialRecord?: HealthRecord | null;
  defaultType?: HealthRecordType;
  defaultTargetType?: HealthTargetType;
  defaultTargetId?: string;
  coops: Coop[];
  groups: FlockGroup[];
  hens: Hen[];
  errorMessage?: string | null;
  onSubmit: (values: HealthFormValues) => Promise<void>;
  onClose: () => void;
}

const RECORD_TYPES: HealthRecordType[] = [
  "illness",
  "injury",
  "treatment",
  "vaccination",
  "deworming",
  "prevention",
  "checkup",
];
const TARGET_TYPES: HealthTargetType[] = ["coop", "group", "hen"];
const SEVERITIES: HealthSeverity[] = ["low", "medium", "high"];
const STATUSES: HealthRecordStatus[] = ["active", "monitoring", "resolved"];

export function HealthRecordFormModal({
  visible,
  initialRecord,
  defaultType,
  defaultTargetType,
  defaultTargetId,
  coops,
  groups,
  hens,
  errorMessage,
  onSubmit,
  onClose,
}: HealthRecordFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();
  const inputStyle = useInputStyle();

  const [targetType, setTargetType] = useState<HealthTargetType>(defaultTargetType ?? "coop");
  const [targetId, setTargetId] = useState<string>(defaultTargetId ?? coops[0]?.id ?? "");
  const [type, setType] = useState<HealthRecordType>(defaultType ?? "illness");
  const [title, setTitle] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [severity, setSeverity] = useState<HealthSeverity>("medium");
  const [medication, setMedication] = useState("");
  const [dosage, setDosage] = useState("");
  const [status, setStatus] = useState<HealthRecordStatus>("active");
  const [recordedAt, setRecordedAt] = useState(new Date().toISOString().slice(0, 10));
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [nextDueAt, setNextDueAt] = useState("");
  const [notes, setNotes] = useState("");
  const [createReminder, setCreateReminder] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      const tt = initialRecord?.targetType ?? defaultTargetType ?? "coop";
      const fallbackTarget =
        tt === "coop"
          ? coops[0]?.id ?? ""
          : tt === "group"
            ? groups[0]?.id ?? ""
            : hens[0]?.id ?? "";
      const today = new Date().toISOString().slice(0, 10);
      setTargetType(tt);
      setTargetId(initialRecord?.targetId ?? defaultTargetId ?? fallbackTarget);
      setType(initialRecord?.type ?? defaultType ?? "illness");
      setTitle(initialRecord?.title ?? "");
      setSymptoms(initialRecord?.symptoms ?? "");
      setSeverity(initialRecord?.severity ?? "medium");
      setMedication(initialRecord?.medication ?? "");
      setDosage(initialRecord?.dosage ?? "");
      setStatus(initialRecord?.status ?? "active");
      setRecordedAt(initialRecord?.recordedAt ?? today);
      setStartDate(initialRecord?.startDate ?? "");
      setEndDate(initialRecord?.endDate ?? "");
      setNextDueAt(initialRecord?.nextDueAt ?? "");
      setNotes(initialRecord?.notes ?? "");
      setCreateReminder(false);
    }
  }, [visible, initialRecord, defaultType, defaultTargetType, defaultTargetId, coops, groups, hens]);

  const targetOptions =
    targetType === "coop"
      ? coops.map((c) => ({ id: c.id, label: c.name }))
      : targetType === "group"
        ? groups.map((g) => ({ id: g.id, label: g.name }))
        : hens.map((h) => ({
            id: h.id,
            label: h.name ? `${h.name} (${h.ringCode})` : h.ringCode,
          }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSubmit({
        targetType,
        targetId,
        type,
        title,
        symptoms,
        severity,
        medication,
        dosage,
        status,
        recordedAt,
        startDate,
        endDate,
        nextDueAt,
        notes,
        createReminder,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={initialRecord ? t.health.editRecord : t.health.newRecord}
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
          {t.health.form.typeLabel}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {RECORD_TYPES.map((rt) => {
            const selected = type === rt;
            return (
              <button
                key={rt}
                type="button"
                onClick={() => setType(rt)}
                className="px-2.5 py-1 rounded-full border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                  borderColor: selected ? palette.primary : palette.border,
                  color: selected ? palette.onPrimary : palette.text,
                }}
              >
                {t.health.types[rt]}
              </button>
            );
          })}
        </div>
      </div>

      {!defaultTargetId ? (
        <>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
              {t.health.form.targetTypeLabel}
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
                          ? coops[0]?.id ?? ""
                          : tt === "group"
                            ? groups[0]?.id ?? ""
                            : hens[0]?.id ?? "";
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
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
              style={inputStyle}
            >
              {targetOptions.length === 0 ? (
                <option value="">—</option>
              ) : (
                targetOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))
              )}
            </select>
          </FormField>
        </>
      ) : null}

      <FormField label={t.health.form.titleLabel}>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        />
      </FormField>

      <FormField label={t.health.form.symptomsLabel}>
        <input
          type="text"
          value={symptoms}
          onChange={(e) => setSymptoms(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label={t.health.form.medicationLabel}>
          <input
            type="text"
            value={medication}
            onChange={(e) => setMedication(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
        <FormField label={t.health.form.dosageLabel}>
          <input
            type="text"
            value={dosage}
            onChange={(e) => setDosage(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
            {t.health.form.severityLabel}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {SEVERITIES.map((sv) => {
              const selected = severity === sv;
              return (
                <button
                  key={sv}
                  type="button"
                  onClick={() => setSeverity(sv)}
                  className="px-2.5 py-1 rounded-full border text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                    borderColor: selected ? palette.primary : palette.border,
                    color: selected ? palette.onPrimary : palette.text,
                  }}
                >
                  {t.health.severities[sv]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
            {t.health.form.statusLabel}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {STATUSES.map((st) => {
              const selected = status === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatus(st)}
                  className="px-2.5 py-1 rounded-full border text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                    borderColor: selected ? palette.primary : palette.border,
                    color: selected ? palette.onPrimary : palette.text,
                  }}
                >
                  {t.health.statuses[st]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <FormField label={t.health.form.recordedAtLabel}>
          <input
            type="date"
            value={recordedAt}
            onChange={(e) => setRecordedAt(e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
        <FormField label={t.health.form.nextDueAtLabel}>
          <input
            type="date"
            value={nextDueAt}
            onChange={(e) => setNextDueAt(e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
        <FormField label={t.health.form.startDateLabel}>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
        <FormField label={t.health.form.endDateLabel}>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      </div>

      {nextDueAt && !initialRecord ? (
        <label className="flex items-center gap-2.5 cursor-pointer py-1">
          <input
            type="checkbox"
            checked={createReminder}
            onChange={(e) => setCreateReminder(e.target.checked)}
            className="w-4 h-4 accent-emerald-700"
          />
          <span className="text-xs font-semibold" style={{ color: palette.text }}>
            {t.health.form.createReminderLabel}
          </span>
        </label>
      ) : null}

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
