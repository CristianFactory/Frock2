import { Ban, Calendar, ChevronDown, ChevronUp } from "lucide-react";
import React, { useEffect, useState } from "react";
import { formatConsecutiveDayLabel } from "../../core/database/calendarDays";
import { localIsoDateOffset, localTimeHHMM } from "../../core/database/eggRepository";
import type {
  Coop,
  EggCollection,
  EggCollectionEntryKind,
  FlockGroup,
} from "../../core/models";
import { useTranslation } from "../../i18n/I18nProvider";
import { getUiCopy } from "../../i18n/uiCopy";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";
import { ConsecutiveDaySelector } from "./ConsecutiveDaySelector";

export interface CollectionFormValues {
  coopId: string | null;
  groupId: string | null;
  henId: string | null;
  collectedAt: string;
  collectedTime: string;
  quantity: number;
  brokenCount: number;
  dirtyCount: number;
  entryKind: EggCollectionEntryKind;
  notes: string;
}

interface CollectionFormModalProps {
  visible: boolean;
  initialItem?: EggCollection | null;
  defaultDate?: string;
  defaultCoopId?: string | null;
  defaultHenId?: string | null;
  coops: Coop[];
  groups: FlockGroup[];
  collections?: EggCollection[];
  errorMessage?: string | null;
  onSubmit: (values: CollectionFormValues) => Promise<void>;
  onClose: () => void;
}

const QUICK_QUANTITIES = [6, 12, 18, 24, 30, 36];

export function CollectionFormModal({
  visible,
  initialItem,
  defaultDate,
  defaultCoopId,
  defaultHenId,
  coops,
  groups,
  collections = [],
  errorMessage,
  onSubmit,
  onClose,
}: CollectionFormModalProps) {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const inputStyle = useInputStyle();

  const [coopId, setCoopId] = useState<string | null>(null);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [collectedAt, setCollectedAt] = useState("");
  const [collectedTime, setCollectedTime] = useState("");
  const [quantity, setQuantity] = useState("");
  const [brokenCount, setBrokenCount] = useState("0");
  const [dirtyCount, setDirtyCount] = useState("0");
  const [entryKind, setEntryKind] = useState<EggCollectionEntryKind>("collection");
  const [notes, setNotes] = useState("");
  const [showNativePicker, setShowNativePicker] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [saving, setSaving] = useState(false);

  const todayIso = localIsoDateOffset(0);
  const yesterdayIso = localIsoDateOffset(-1);

  useEffect(() => {
    if (visible) {
      const targetDate = initialItem?.collectedAt ?? defaultDate ?? todayIso;
      const isZero =
        initialItem?.entryKind === "zero_confirmed" || initialItem?.quantity === 0;
      setCoopId(initialItem?.coopId ?? defaultCoopId ?? coops[0]?.id ?? null);
      setGroupId(initialItem?.groupId ?? null);
      setCollectedAt(targetDate);
      setCollectedTime(initialItem?.collectedTime ?? localTimeHHMM());
      setEntryKind(isZero ? "zero_confirmed" : "collection");
      setQuantity(initialItem ? String(initialItem.quantity) : "");
      setBrokenCount(initialItem ? String(initialItem.brokenCount) : "0");
      setDirtyCount(initialItem ? String(initialItem.dirtyCount) : "0");
      setNotes(initialItem?.notes ?? "");
      setShowNativePicker(false);
      setShowDetails(
        Boolean(
          initialItem &&
            (initialItem.brokenCount > 0 ||
              initialItem.dirtyCount > 0 ||
              initialItem.notes)
        )
      );
    }
  }, [visible, initialItem, defaultDate, defaultCoopId, coops, todayIso, yesterdayIso]);

  const coopGroups = groups.filter((g) => g.coopId === coopId);
  const numericQuantity = Number.parseInt(quantity, 10) || 0;
  const isZeroMode = entryKind === "zero_confirmed";
  const selectedDayLabel = collectedAt ? formatConsecutiveDayLabel(collectedAt, locale) : "";

  const handleSelectQuantity = (val: number) => {
    setEntryKind("collection");
    setQuantity(String(val));
  };

  const handleToggleZero = () => {
    if (isZeroMode) {
      setEntryKind("collection");
      setQuantity("");
    } else {
      setEntryKind("zero_confirmed");
      setQuantity("0");
      setBrokenCount("0");
      setDirtyCount("0");
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSubmit({
        coopId,
        groupId,
        henId: initialItem?.henId ?? defaultHenId ?? null,
        collectedAt,
        collectedTime: collectedTime || localTimeHHMM(),
        quantity: isZeroMode ? 0 : numericQuantity,
        brokenCount: isZeroMode ? 0 : Number.parseInt(brokenCount, 10) || 0,
        dirtyCount: isZeroMode ? 0 : Number.parseInt(dirtyCount, 10) || 0,
        entryKind,
        notes,
      });
    } finally {
      setSaving(false);
    }
  };

  const saveDisabled =
    saving || !collectedAt || (!isZeroMode && (!Number.isFinite(numericQuantity) || numericQuantity <= 0));

  return (
    <ModalSheet
      visible={visible}
      title={initialItem ? t.eggs.editCollection : copy.eggs.quickEntry.cta}
      onClose={onClose}
      footer={
        <>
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
            {initialItem
              ? t.flock.actions.save
              : isZeroMode
                ? copy.eggs.quickEntry.saveZeroCta
                : copy.eggs.quickEntry.saveCta}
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

      {/* Quick Date Chips + Scrollable Consecutive Calendar Day Selector */}
      <FormField label={t.eggs.form.dateLabel}>
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setCollectedAt(todayIso);
                setShowNativePicker(false);
              }}
              className="min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  collectedAt === todayIso ? palette.primary : palette.surface,
                borderColor:
                  collectedAt === todayIso ? palette.primary : palette.border,
                color: collectedAt === todayIso ? palette.onPrimary : palette.text,
              }}
            >
              {copy.eggs.quickEntry.today}
            </button>

            <button
              type="button"
              onClick={() => {
                setCollectedAt(yesterdayIso);
                setShowNativePicker(false);
              }}
              className="min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  collectedAt === yesterdayIso ? palette.primary : palette.surface,
                borderColor:
                  collectedAt === yesterdayIso ? palette.primary : palette.border,
                color: collectedAt === yesterdayIso ? palette.onPrimary : palette.text,
              }}
            >
              {copy.eggs.quickEntry.yesterday}
            </button>

            <button
              type="button"
              onClick={() => setShowNativePicker((v) => !v)}
              className="min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
              style={{
                backgroundColor:
                  collectedAt !== todayIso && collectedAt !== yesterdayIso
                    ? palette.primarySoft
                    : showNativePicker
                      ? palette.primarySoft
                      : palette.surface,
                borderColor:
                  collectedAt !== todayIso && collectedAt !== yesterdayIso
                    ? palette.primary
                    : palette.border,
                color: palette.primary,
              }}
            >
              <Calendar size={14} className="shrink-0" />
              <span className="truncate">
                {collectedAt !== todayIso && collectedAt !== yesterdayIso
                  ? selectedDayLabel
                  : copy.eggs.quickEntry.otherDate}
              </span>
            </button>
          </div>

          <ConsecutiveDaySelector
            selectedDate={collectedAt || todayIso}
            onSelectDate={setCollectedAt}
            locale={locale}
            maxDate={todayIso}
            collections={collections}
            prevMonthLabel={copy.eggs.quickEntry.prevMonth}
            nextMonthLabel={copy.eggs.quickEntry.nextMonth}
          />

          <div className="flex items-center justify-between gap-2 text-[11px] px-0.5">
            <span style={{ color: palette.textMuted }}>
              {copy.eggs.quickEntry.consecutiveDaysHint}
            </span>
            {selectedDayLabel ? (
              <span className="font-bold shrink-0" style={{ color: palette.primary }}>
                {selectedDayLabel}
              </span>
            ) : null}
          </div>

          {showNativePicker ? (
            <input
              type="date"
              max={todayIso}
              value={collectedAt}
              onChange={(e) => {
                if (e.target.value) setCollectedAt(e.target.value);
              }}
              className="w-full rounded-xl border px-3 py-2.5 text-sm font-semibold outline-none tabular-nums"
              style={inputStyle}
            />
          ) : null}
        </div>
      </FormField>

      {/* Big Quantity Input + Quick 6/12/18/24/30/36 Chips + Zero Option */}
      <FormField label={t.eggs.form.quantityLabel}>
        <div className="flex flex-col gap-2.5">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={isZeroMode ? "0" : quantity}
            placeholder="0"
            onChange={(e) => {
              const raw = e.target.value;
              setEntryKind("collection");
              setQuantity(raw);
            }}
            className="w-full rounded-2xl border px-4 py-3 text-center text-3xl font-extrabold outline-none tabular-nums"
            style={inputStyle}
          />

          <div className="grid grid-cols-6 gap-1.5">
            {QUICK_QUANTITIES.map((q) => {
              const selected = !isZeroMode && numericQuantity === q;
              return (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleSelectQuantity(q)}
                  className="min-h-[42px] rounded-xl border text-sm font-extrabold tabular-nums cursor-pointer transition-colors"
                  style={{
                    backgroundColor: selected ? palette.primary : palette.primarySoft,
                    borderColor: selected ? palette.primary : palette.border,
                    color: selected ? palette.onPrimary : palette.primary,
                  }}
                >
                  {q}
                </button>
              );
            })}
          </div>

          {!defaultHenId ? (
            <button
              type="button"
              onClick={handleToggleZero}
              className="min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-2 transition-colors"
              style={{
                backgroundColor: isZeroMode ? palette.warningSoft : palette.surfaceMuted,
                borderColor: isZeroMode ? palette.warning : palette.border,
                color: isZeroMode ? palette.text : palette.textSecondary,
              }}
            >
              <Ban size={14} color={isZeroMode ? palette.warning : palette.textMuted} />
              <span>{copy.eggs.quickEntry.zeroToggle}</span>
            </button>
          ) : null}

          {isZeroMode ? (
            <div
              className="p-2.5 rounded-xl text-xs font-medium leading-relaxed"
              style={{
                backgroundColor: palette.primarySoft,
                color: palette.textSecondary,
              }}
            >
              {copy.eggs.quickEntry.zeroBanner}
            </div>
          ) : null}
        </div>
      </FormField>

      {/* Coop & Group (compact when available) */}
      {!defaultHenId && coops.length > 0 ? (
        <FormField label={t.eggs.form.coopLabel}>
          <select
            value={coopId ?? ""}
            onChange={(e) => {
              setCoopId(e.target.value || null);
              setGroupId(null);
            }}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          >
            <option value="">{t.eggs.form.allCoops}</option>
            {coops.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </FormField>
      ) : null}

      {!defaultHenId && coopGroups.length > 0 ? (
        <FormField label={t.eggs.form.groupLabel}>
          <select
            value={groupId ?? ""}
            onChange={(e) => setGroupId(e.target.value || null)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          >
            <option value="">{t.eggs.form.noGroup}</option>
            {coopGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </FormField>
      ) : null}

      {/* Collapsible Optional Details & Notes */}
      <button
        type="button"
        onClick={() => setShowDetails((v) => !v)}
        className="self-start inline-flex items-center gap-1.5 text-xs font-bold py-1 cursor-pointer"
        style={{ color: palette.primaryMid }}
      >
        {showDetails ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        <span>
          {showDetails
            ? copy.eggs.quickEntry.hideDetails
            : copy.eggs.quickEntry.detailsToggle}
        </span>
      </button>

      {showDetails ? (
        <div className="flex flex-col gap-3">
          {!isZeroMode ? (
            <div className="grid grid-cols-3 gap-2.5">
              <FormField label={t.eggs.form.timeLabel}>
                <input
                  type="time"
                  value={collectedTime}
                  onChange={(e) => setCollectedTime(e.target.value)}
                  className="w-full rounded-xl border px-2.5 py-2 text-sm outline-none tabular-nums"
                  style={inputStyle}
                />
              </FormField>
              <FormField label={t.eggs.form.brokenLabel}>
                <input
                  type="number"
                  min={0}
                  value={brokenCount}
                  onChange={(e) => setBrokenCount(e.target.value)}
                  className="w-full rounded-xl border px-2.5 py-2 text-sm outline-none tabular-nums"
                  style={inputStyle}
                />
              </FormField>
              <FormField label={t.eggs.form.dirtyLabel}>
                <input
                  type="number"
                  min={0}
                  value={dirtyCount}
                  onChange={(e) => setDirtyCount(e.target.value)}
                  className="w-full rounded-xl border px-2.5 py-2 text-sm outline-none tabular-nums"
                  style={inputStyle}
                />
              </FormField>
            </div>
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
        </div>
      ) : null}
    </ModalSheet>
  );
}
