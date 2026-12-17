import { Camera, X } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import type { BirdSex, Coop, FlockGroup, Hen, HenStatus } from "../../core/models";
import { persistHenPhotoFromFile } from "../../core/platform/photoStorage";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";
import { HenPhotoImage } from "./HenPhotoImage";

export interface HenFormValues {
  coopId: string;
  groupId: string | null;
  ringCode: string;
  name: string;
  photoUri: string | null;
  breed: string;
  sex: BirdSex;
  status: HenStatus;
  approxAgeMonths: number | null;
  hatchDate: string;
  acquiredAt: string;
  notes: string;
}

interface HenFormModalProps {
  visible: boolean;
  initialHen?: Hen | null;
  coops: Coop[];
  groups: FlockGroup[];
  defaultCoopId?: string;
  errorMessage?: string | null;
  onSubmit: (values: HenFormValues) => Promise<void>;
  onClose: () => void;
}

const SEXES: BirdSex[] = ["female", "male", "unknown"];
const STATUSES: HenStatus[] = ["active", "sick", "deceased", "sold"];

export function HenFormModal({
  visible,
  initialHen,
  coops,
  groups,
  defaultCoopId,
  errorMessage,
  onSubmit,
  onClose,
}: HenFormModalProps) {
  const { palette } = useFlockTheme();
  const { t } = useTranslation();
  const inputStyle = useInputStyle();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [coopId, setCoopId] = useState(defaultCoopId ?? coops[0]?.id ?? "");
  const [groupId, setGroupId] = useState<string | null>(null);
  const [ringCode, setRingCode] = useState("");
  const [name, setName] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [breed, setBreed] = useState("");
  const [sex, setSex] = useState<BirdSex>("female");
  const [status, setStatus] = useState<HenStatus>("active");
  const [approxAge, setApproxAge] = useState("");
  const [hatchDate, setHatchDate] = useState("");
  const [acquiredAt, setAcquiredAt] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setCoopId(initialHen?.coopId ?? defaultCoopId ?? coops[0]?.id ?? "");
      setGroupId(initialHen?.groupId ?? null);
      setRingCode(initialHen?.ringCode ?? "");
      setName(initialHen?.name ?? "");
      setPhotoUri(initialHen?.photoUri ?? null);
      setBreed(initialHen?.breed ?? "");
      setSex(initialHen?.sex ?? "female");
      setStatus(initialHen?.status ?? "active");
      setApproxAge(
        initialHen?.approxAgeMonths !== null && initialHen?.approxAgeMonths !== undefined
          ? String(initialHen.approxAgeMonths)
          : ""
      );
      setHatchDate(initialHen?.hatchDate ?? "");
      setAcquiredAt(initialHen?.acquiredAt ?? new Date().toISOString().slice(0, 10));
      setNotes(initialHen?.notes ?? "");
    }
  }, [visible, initialHen, defaultCoopId, coops]);

  const coopGroups = groups.filter((g) => g.coopId === coopId);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const storedUri = await persistHenPhotoFromFile(
        file,
        initialHen?.id ?? (ringCode.trim() || "hen")
      );
      setPhotoUri(storedUri);
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setPhotoUri(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const parsedAge = Number.parseInt(approxAge, 10);
      await onSubmit({
        coopId,
        groupId,
        ringCode,
        name,
        photoUri,
        breed,
        sex,
        status,
        approxAgeMonths: Number.isNaN(parsedAge) ? null : parsedAge,
        hatchDate,
        acquiredAt,
        notes,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={initialHen ? t.flock.editHen : t.flock.newHen}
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

      {/* Photo picker */}
      <div className="flex items-center gap-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
        {photoUri ? (
          <div className="relative">
            <HenPhotoImage
              photoUri={photoUri}
              alt="Hen"
              className="w-16 h-16 rounded-2xl object-cover border"
              style={{ borderColor: palette.border }}
            />
            <button
              type="button"
              onClick={() => setPhotoUri(null)}
              className="absolute -top-1.5 -right-1.5 p-1 rounded-full text-white cursor-pointer"
              style={{ backgroundColor: palette.danger }}
            >
              <X size={12} />
            </button>
          </div>
        ) : null}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer"
          style={{
            backgroundColor: palette.surfaceMuted,
            borderColor: palette.border,
            color: palette.primary,
          }}
        >
          <Camera size={15} />
          <span>{photoUri ? t.flock.pickPhoto : t.flock.pickPhoto}</span>
        </button>
      </div>

      {/* Coop */}
      <FormField label={t.flock.henCoopLabel}>
        <select
          value={coopId}
          onChange={(e) => {
            setCoopId(e.target.value);
            setGroupId(null);
          }}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        >
          {coops.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </FormField>

      {coopGroups.length > 0 ? (
        <FormField label={t.flock.henGroupLabel}>
          <select
            value={groupId ?? ""}
            onChange={(e) => setGroupId(e.target.value || null)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          >
            <option value="">{t.flock.henNoGroup}</option>
            {coopGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </FormField>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label={t.flock.henRingLabel}>
          <input
            type="text"
            value={ringCode}
            onChange={(e) => setRingCode(e.target.value)}
            placeholder="A-01"
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
        <FormField label={t.flock.henNameLabel}>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      </div>

      <FormField label={t.flock.henBreedLabel}>
        <input
          type="text"
          value={breed}
          onChange={(e) => setBreed(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        />
      </FormField>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
          {t.flock.henSexLabel}
        </span>
        <div className="flex flex-wrap gap-2">
          {SEXES.map((s) => {
            const selected = sex === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setSex(s)}
                className="px-3 py-1.5 rounded-full border text-[13px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                  borderColor: selected ? palette.primary : palette.border,
                  color: selected ? palette.onPrimary : palette.text,
                }}
              >
                {t.flock.sexes[s]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
          {t.flock.henStatusLabel}
        </span>
        <div className="flex flex-wrap gap-2">
          {STATUSES.map((st) => {
            const selected = status === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatus(st)}
                className="px-3 py-1.5 rounded-full border text-[13px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                  borderColor: selected ? palette.primary : palette.border,
                  color: selected ? palette.onPrimary : palette.text,
                }}
              >
                {t.flock.henStatuses[st]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <FormField label={t.flock.henAgeMonthsLabel}>
          <input
            type="number"
            min={0}
            value={approxAge}
            onChange={(e) => setApproxAge(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
        <FormField label={t.flock.henHatchDateLabel}>
          <input
            type="date"
            value={hatchDate}
            onChange={(e) => setHatchDate(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
        <FormField label={t.flock.henAcquiredLabel}>
          <input
            type="date"
            value={acquiredAt}
            onChange={(e) => setAcquiredAt(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      </div>

      <FormField label={t.flock.henNotesLabel}>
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
