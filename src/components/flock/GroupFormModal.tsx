import { ChevronDown, ChevronUp } from "lucide-react";
import React, { useEffect, useState } from "react";
import type { Coop, FlockGroup, FlockPurpose } from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { getUiCopy } from "../../i18n/uiCopy";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

export interface GroupFormValues {
  coopId?: string | null;
  name: string;
  breed: string;
  birdCount: number;
  purpose: FlockPurpose;
  acquiredAt: string;
  approxAgeMonths: number | null;
  hatchDate: string | null;
  notes: string;
}

interface GroupFormModalProps {
  visible: boolean;
  initialGroup?: FlockGroup | null;
  coops?: Coop[];
  defaultCoopId?: string | null;
  errorMessage?: string | null;
  onSubmit: (values: GroupFormValues) => Promise<void>;
  onClose: () => void;
}

const PURPOSES: FlockPurpose[] = ["laying", "meat", "dual", "ornamental"];

export function GroupFormModal({
  visible,
  initialGroup,
  coops,
  defaultCoopId,
  errorMessage,
  onSubmit,
  onClose,
}: GroupFormModalProps) {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const inputStyle = useInputStyle();

  const [coopId, setCoopId] = useState<string>("");
  const [name, setName] = useState("");
  const [breed, setBreed] = useState("");
  const [birdCount, setBirdCount] = useState("10");
  const [purpose, setPurpose] = useState<FlockPurpose>("laying");
  const [acquiredAt, setAcquiredAt] = useState(new Date().toISOString().slice(0, 10));
  const [approxAgeMonths, setApproxAgeMonths] = useState("");
  const [hatchDate, setHatchDate] = useState("");
  const [notes, setNotes] = useState("");
  const [showOptional, setShowOptional] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      const todayIso = new Date().toISOString().slice(0, 10);
      setCoopId(initialGroup?.coopId ?? defaultCoopId ?? coops?.[0]?.id ?? "");
      setName(initialGroup?.name ?? "");
      setBreed(initialGroup?.breed ?? "");
      setBirdCount(String(initialGroup?.birdCount ?? 10));
      setPurpose(initialGroup?.purpose ?? "laying");
      setAcquiredAt(initialGroup?.acquiredAt ?? todayIso);
      setApproxAgeMonths(
        initialGroup?.approxAgeMonths != null ? String(initialGroup.approxAgeMonths) : ""
      );
      setHatchDate(initialGroup?.hatchDate ?? "");
      setNotes(initialGroup?.notes ?? "");
      setShowOptional(
        Boolean(
          initialGroup &&
            (initialGroup.breed ||
              initialGroup.approxAgeMonths != null ||
              initialGroup.hatchDate ||
              initialGroup.notes ||
              initialGroup.purpose !== "laying")
        )
      );
    }
  }, [visible, initialGroup, defaultCoopId, coops]);

  const parsedAge = Number.parseFloat(approxAgeMonths);
  const normalizedAge =
    approxAgeMonths.trim() && Number.isFinite(parsedAge) && parsedAge >= 0
      ? parsedAge
      : null;

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSubmit({
        coopId: coopId || null,
        name,
        breed: breed.trim(),
        birdCount: Number.parseInt(birdCount, 10) || 0,
        purpose,
        acquiredAt: acquiredAt || new Date().toISOString().slice(0, 10),
        approxAgeMonths: normalizedAge,
        hatchDate: hatchDate.trim() || null,
        notes: notes.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  const realCoops = (coops ?? []).filter((c) => !c.id.startsWith("demo-"));

  return (
    <ModalSheet
      visible={visible}
      title={initialGroup ? t.flock.editGroup : t.flock.newGroup}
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
            disabled={saving || !name.trim()}
            className="px-5 py-2 rounded-full text-sm font-bold cursor-pointer disabled:opacity-50"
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

      <FormField label={t.flock.groupNameLabel}>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label={t.flock.groupCountLabel}>
          <input
            type="number"
            min={0}
            inputMode="numeric"
            value={birdCount}
            onChange={(e) => setBirdCount(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm font-bold outline-none tabular-nums"
            style={inputStyle}
          />
        </FormField>
        <FormField label={t.flock.groupAcquiredLabel}>
          <input
            type="date"
            value={acquiredAt}
            onChange={(e) => setAcquiredAt(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none tabular-nums"
            style={inputStyle}
          />
        </FormField>
      </div>

      {!initialGroup && realCoops.length > 1 ? (
        <FormField label={copy.flock.addHensFlow.coopOptionalLabel}>
          <select
            value={coopId}
            onChange={(e) => setCoopId(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          >
            {realCoops.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </FormField>
      ) : null}

      {/* Optional details toggle so group creation takes 2 fields */}
      <button
        type="button"
        onClick={() => setShowOptional((v) => !v)}
        className="self-start inline-flex items-center gap-1.5 text-xs font-bold py-1 cursor-pointer"
        style={{ color: palette.primaryMid }}
      >
        {showOptional ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        <span>
          {showOptional
            ? copy.eggs.quickEntry.hideDetails
            : `${copy.flock.addHensFlow.breedOptionalLabel} · ${t.flock.groupNotesLabel}`}
        </span>
      </button>

      {showOptional ? (
        <div className="flex flex-col gap-3">
          <FormField label={copy.flock.addHensFlow.breedOptionalLabel}>
            <input
              type="text"
              value={breed}
              onChange={(e) => setBreed(e.target.value)}
              className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
              style={inputStyle}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label={copy.flock.addHensFlow.ageMonthsOptionalLabel}>
              <input
                type="number"
                min={0}
                step="0.5"
                value={approxAgeMonths}
                onChange={(e) => setApproxAgeMonths(e.target.value)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none tabular-nums"
                style={inputStyle}
              />
            </FormField>
            <FormField label={copy.flock.addHensFlow.hatchDateOptionalLabel}>
              <input
                type="date"
                value={hatchDate}
                onChange={(e) => setHatchDate(e.target.value)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none tabular-nums"
                style={inputStyle}
              />
            </FormField>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
              {t.flock.groupPurposeLabel}
            </span>
            <div className="flex flex-wrap gap-2">
              {PURPOSES.map((p) => {
                const selected = purpose === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPurpose(p)}
                    className="px-3 py-1.5 rounded-full border text-[13px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                      borderColor: selected ? palette.primary : palette.border,
                      color: selected ? palette.onPrimary : palette.text,
                    }}
                  >
                    {t.flock.purposes[p]}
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
        </div>
      ) : null}
    </ModalSheet>
  );
}
