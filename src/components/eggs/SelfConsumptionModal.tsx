import { Calendar, Utensils } from "lucide-react";
import React, { useEffect, useState } from "react";
import { localIsoDateOffset } from "../../core/database/eggRepository";
import type { Coop, EggInventoryMovement, FlockGroup } from "../../core/models";
import { formatDateShort } from "../../core/utils/formatting";
import { useTranslation } from "../../i18n/I18nProvider";
import { getUiCopy } from "../../i18n/uiCopy";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

export interface SelfConsumptionValues {
  quantity: number;
  occurredAt: string;
  coopId: string | null;
  groupId: string | null;
  notes: string;
}

interface SelfConsumptionModalProps {
  visible: boolean;
  initialMovement?: EggInventoryMovement | null;
  availableEggs: number;
  coops: Coop[];
  groups: FlockGroup[];
  errorMessage?: string | null;
  onSubmit: (values: SelfConsumptionValues) => Promise<void>;
  onAnnul?: (movement: EggInventoryMovement) => void;
  onClose: () => void;
}

const AUTOCONSUMO_PRESETS = [6, 12, 18, 24];

export function SelfConsumptionModal({
  visible,
  initialMovement,
  availableEggs,
  coops,
  groups,
  errorMessage,
  onSubmit,
  onAnnul,
  onClose,
}: SelfConsumptionModalProps) {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const inputStyle = useInputStyle();

  const todayIso = localIsoDateOffset(0);
  const yesterdayIso = localIsoDateOffset(-1);

  const [quantity, setQuantity] = useState("6");
  const [occurredAt, setOccurredAt] = useState(todayIso);
  const [groupId, setGroupId] = useState<string>("");
  const [coopId, setCoopId] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      const targetDate = initialMovement?.occurredAt ?? todayIso;
      setQuantity(initialMovement ? String(initialMovement.quantity) : "6");
      setOccurredAt(targetDate);
      setGroupId(initialMovement?.groupId ?? "");
      setCoopId(initialMovement?.coopId ?? "");
      setNotes(initialMovement?.notes ?? "");
      setShowDatePicker(targetDate !== todayIso && targetDate !== yesterdayIso);
    }
  }, [visible, initialMovement, todayIso, yesterdayIso]);

  const maxAllowed = Math.max(0, availableEggs + (initialMovement?.quantity ?? 0));
  const numericQuantity = Number.parseInt(quantity, 10) || 0;
  const exceedsStock = numericQuantity > maxAllowed;
  const saveDisabled =
    saving ||
    !occurredAt ||
    !Number.isFinite(numericQuantity) ||
    numericQuantity <= 0 ||
    exceedsStock;

  const activeGroups = groups.filter((g) => !g.id.startsWith("demo-"));
  const activeCoops = coops.filter((c) => !c.id.startsWith("demo-"));
  const coopNameMap = new Map(activeCoops.map((c) => [c.id, c.name]));

  const handleGroupChange = (nextGroupId: string) => {
    setGroupId(nextGroupId);
    if (nextGroupId) {
      const found = activeGroups.find((g) => g.id === nextGroupId);
      setCoopId(found?.coopId ?? "");
    } else {
      setCoopId("");
    }
  };

  const handleSave = async () => {
    if (saveDisabled) return;
    setSaving(true);
    try {
      await onSubmit({
        quantity: numericQuantity,
        occurredAt,
        coopId: coopId || null,
        groupId: groupId || null,
        notes,
      });
    } finally {
      setSaving(false);
    }
  };

  const effectiveError = exceedsStock
    ? copy.eggs.autoconsumo.insufficientStock(maxAllowed)
    : errorMessage;

  return (
    <ModalSheet
      visible={visible}
      title={
        initialMovement
          ? copy.eggs.autoconsumo.editModalTitle
          : copy.eggs.autoconsumo.modalTitle
      }
      onClose={onClose}
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          <div>
            {initialMovement && onAnnul ? (
              <button
                type="button"
                onClick={() => onAnnul(initialMovement)}
                className="px-3.5 py-2 rounded-full border text-xs font-extrabold cursor-pointer"
                style={{
                  backgroundColor: palette.dangerSoft,
                  borderColor: palette.danger,
                  color: palette.danger,
                }}
              >
                {copy.eggs.autoconsumo.annulCta}
              </button>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-full border text-sm font-bold cursor-pointer"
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
              disabled={saveDisabled}
              className="px-5 py-2.5 rounded-full text-sm font-extrabold cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              {initialMovement ? t.flock.actions.save : copy.eggs.autoconsumo.saveCta}
            </button>
          </div>
        </div>
      }
    >
      <div
        className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold"
        style={{ backgroundColor: palette.primarySoft, color: palette.primary }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Utensils size={14} className="shrink-0" />
          <span className="truncate">{copy.eggs.autoconsumo.subtitle}</span>
        </div>
        <span className="shrink-0 tabular-nums whitespace-nowrap">
          {copy.eggs.autoconsumo.availableBadge(maxAllowed)}
        </span>
      </div>

      {effectiveError ? (
        <div
          className="p-3 rounded-xl text-[13px] font-semibold"
          style={{ backgroundColor: palette.dangerSoft, color: palette.danger }}
        >
          {effectiveError}
        </div>
      ) : null}

      {/* Quick Presets 6, 12, 18, 24 + Custom Quantity */}
      <FormField label={copy.eggs.autoconsumo.quantityLabel}>
        <div className="flex flex-col gap-2.5">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={maxAllowed > 0 ? maxAllowed : undefined}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="0"
            className="w-full rounded-2xl border px-4 py-3 text-center text-3xl font-extrabold outline-none tabular-nums"
            style={inputStyle}
          />
          <div className="grid grid-cols-4 gap-2">
            {AUTOCONSUMO_PRESETS.map((preset) => {
              const selected = numericQuantity === preset;
              const disabled = preset > maxAllowed;
              return (
                <button
                  key={preset}
                  type="button"
                  disabled={disabled}
                  onClick={() => setQuantity(String(preset))}
                  className="min-h-[44px] rounded-xl border text-sm font-extrabold tabular-nums cursor-pointer transition-colors disabled:opacity-40"
                  style={{
                    backgroundColor: selected ? palette.primary : palette.primarySoft,
                    borderColor: selected ? palette.primary : palette.border,
                    color: selected ? palette.onPrimary : palette.primary,
                  }}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>
      </FormField>

      {/* Quick Date Chips: Today / Yesterday / Calendar */}
      <FormField label={t.eggs.form.dateLabel}>
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setOccurredAt(todayIso);
                setShowDatePicker(false);
              }}
              className="min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors"
              style={{
                backgroundColor: occurredAt === todayIso ? palette.primary : palette.surface,
                borderColor: occurredAt === todayIso ? palette.primary : palette.border,
                color: occurredAt === todayIso ? palette.onPrimary : palette.text,
              }}
            >
              {copy.eggs.quickEntry.today}
            </button>

            <button
              type="button"
              onClick={() => {
                setOccurredAt(yesterdayIso);
                setShowDatePicker(false);
              }}
              className="min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors"
              style={{
                backgroundColor: occurredAt === yesterdayIso ? palette.primary : palette.surface,
                borderColor: occurredAt === yesterdayIso ? palette.primary : palette.border,
                color: occurredAt === yesterdayIso ? palette.onPrimary : palette.text,
              }}
            >
              {copy.eggs.quickEntry.yesterday}
            </button>

            <button
              type="button"
              onClick={() => setShowDatePicker((v) => !v)}
              className="min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
              style={{
                backgroundColor:
                  occurredAt !== todayIso && occurredAt !== yesterdayIso
                    ? palette.primary
                    : showDatePicker
                      ? palette.primarySoft
                      : palette.surface,
                borderColor:
                  occurredAt !== todayIso && occurredAt !== yesterdayIso
                    ? palette.primary
                    : palette.border,
                color:
                  occurredAt !== todayIso && occurredAt !== yesterdayIso
                    ? palette.onPrimary
                    : palette.primary,
              }}
            >
              <Calendar size={14} />
              <span className="truncate">
                {occurredAt !== todayIso && occurredAt !== yesterdayIso
                  ? formatDateShort(occurredAt, locale)
                  : copy.eggs.quickEntry.otherDate}
              </span>
            </button>
          </div>

          {showDatePicker ? (
            <input
              type="date"
              max={todayIso}
              value={occurredAt}
              onChange={(e) => {
                if (e.target.value) setOccurredAt(e.target.value);
              }}
              className="w-full rounded-xl border px-3 py-2.5 text-sm font-semibold outline-none tabular-nums"
              style={inputStyle}
            />
          ) : null}
        </div>
      </FormField>

      {/* Optional Group / Coop selector */}
      {activeGroups.length > 0 ? (
        <FormField label={copy.eggs.autoconsumo.sourceGroupLabel}>
          <select
            value={groupId}
            onChange={(e) => handleGroupChange(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          >
            <option value="">{copy.eggs.autoconsumo.allGroupsOption}</option>
            {activeGroups.map((g) => {
              const cName = coopNameMap.get(g.coopId);
              return (
                <option key={g.id} value={g.id}>
                  {cName ? `${g.name} (${cName})` : g.name}
                </option>
              );
            })}
          </select>
        </FormField>
      ) : activeCoops.length > 0 ? (
        <FormField label={copy.eggs.autoconsumo.sourceGroupLabel}>
          <select
            value={coopId}
            onChange={(e) => setCoopId(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          >
            <option value="">{copy.eggs.autoconsumo.allGroupsOption}</option>
            {activeCoops.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </FormField>
      ) : null}

      <FormField label={t.eggs.form.notesLabel}>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-xl border px-3 py-2 text-sm outline-none resize-none"
          style={inputStyle}
        />
      </FormField>
    </ModalSheet>
  );
}
