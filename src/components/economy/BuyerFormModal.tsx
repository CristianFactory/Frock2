import React, { useEffect, useMemo, useState } from "react";
import {
  computeInitialNextDeliveryDate,
  resolveUnitEggCount,
} from "../../core/database/economyRepository";
import type {
  Buyer,
  CustomerNeedState,
  CustomerStatus,
  EggPricingConfig,
  EggQuantityUnit,
  PaymentMethod,
  RecurrenceFrequency,
} from "../../core/models";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { useTranslation } from "../../i18n/I18nProvider";
import { getUiCopy } from "../../i18n/uiCopy";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

export interface BuyerFormValues {
  name: string;
  phone: string;
  email: string;
  addressNote: string;
  notes: string;
  isRegular: boolean;
  customerStatus: CustomerStatus;
  needState: CustomerNeedState;
  usualQuantity: number | null;
  quantityUnit: EggQuantityUnit;
  customUnitSize: number | null;
  usualEggCount: number | null;
  recurrenceFrequency: RecurrenceFrequency;
  customIntervalDays: number | null;
  preferredDayOfWeek: number | null;
  agreedPackSize: number | null;
  agreedPackPriceCents: number | null;
  nextDeliveryDate: string | null;
  registeredAt: string | null;
  defaultPaymentMethod: PaymentMethod | null;
}

interface BuyerFormModalProps {
  visible: boolean;
  initialBuyer?: Buyer | null;
  defaultRegular?: boolean;
  pricing?: EggPricingConfig;
  errorMessage?: string | null;
  onSubmit: (values: BuyerFormValues) => Promise<void>;
  onClose: () => void;
}

const NEED_STATES: CustomerNeedState[] = ["needs", "not_now", "paused"];
const UNITS: EggQuantityUnit[] = ["dozen", "half_dozen", "eggs", "custom"];
const FREQUENCIES: RecurrenceFrequency[] = ["weekly", "biweekly", "monthly", "custom"];
const PAYMENT_METHODS: PaymentMethod[] = ["cash", "transfer", "bizum", "other"];

export function BuyerFormModal({
  visible,
  initialBuyer,
  defaultRegular = false,
  pricing,
  errorMessage,
  onSubmit,
  onClose,
}: BuyerFormModalProps) {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const { settings } = useFlockApp();
  const inputStyle = useInputStyle();

  const effectivePricing = pricing ?? settings.eggPricing;
  const todayIso = new Date().toISOString().slice(0, 10);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [addressNote, setAddressNote] = useState("");
  const [notes, setNotes] = useState("");

  const [isRegular, setIsRegular] = useState(false);
  const [customerStatus, setCustomerStatus] = useState<CustomerStatus>("active");
  const [needState, setNeedState] = useState<CustomerNeedState>("needs");
  const [usualQtyInput, setUsualQtyInput] = useState("1");
  const [quantityUnit, setQuantityUnit] = useState<EggQuantityUnit>("dozen");
  const [customUnitInput, setCustomUnitInput] = useState("30");
  const [recurrenceFrequency, setRecurrenceFrequency] =
    useState<RecurrenceFrequency>("weekly");
  const [customDaysInput, setCustomDaysInput] = useState("10");
  const [preferredDay, setPreferredDay] = useState<string>("");
  const [agreedPackSizeInput, setAgreedPackSizeInput] = useState(
    String(effectivePricing.packSize)
  );
  const [agreedPackPriceInput, setAgreedPackPriceInput] = useState(
    (effectivePricing.packPriceCents / 100).toFixed(2)
  );
  const [nextDeliveryDate, setNextDeliveryDate] = useState("");
  const [registeredAt, setRegisteredAt] = useState(todayIso);
  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState<PaymentMethod | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const b = initialBuyer;
    const nextRegular = b ? Boolean(b.isRegular) : defaultRegular;
    setName(b?.name ?? "");
    setPhone(b?.phone ?? "");
    setEmail(b?.email ?? "");
    setAddressNote(b?.addressNote ?? "");
    setNotes(b?.notes ?? "");
    setIsRegular(nextRegular);
    setCustomerStatus(b?.customerStatus ?? "active");
    setNeedState(b?.needState ?? "needs");

    const unit: EggQuantityUnit = b?.quantityUnit ?? "dozen";
    setQuantityUnit(unit);
    setCustomUnitInput(String(b?.customUnitSize ?? 30));
    if (b?.usualQuantity && b.usualQuantity > 0) {
      setUsualQtyInput(String(b.usualQuantity));
    } else if (b?.usualEggCount && b.usualEggCount > 0) {
      setUsualQtyInput(String(b.usualEggCount));
      setQuantityUnit("eggs");
    } else {
      setUsualQtyInput("1");
    }

    setRecurrenceFrequency(b?.recurrenceFrequency ?? "weekly");
    setCustomDaysInput(String(b?.customIntervalDays ?? 10));
    setPreferredDay(
      b?.preferredDayOfWeek !== null && b?.preferredDayOfWeek !== undefined
        ? String(b.preferredDayOfWeek)
        : ""
    );
    setAgreedPackSizeInput(String(b?.agreedPackSize ?? effectivePricing.packSize));
    setAgreedPackPriceInput(
      ((b?.agreedPackPriceCents ?? effectivePricing.packPriceCents) / 100).toFixed(2)
    );
    setNextDeliveryDate(b?.nextDeliveryDate ?? "");
    setRegisteredAt(b?.registeredAt ?? todayIso);
    setDefaultPaymentMethod(b?.defaultPaymentMethod ?? null);
  }, [visible, initialBuyer, defaultRegular, effectivePricing.packSize, effectivePricing.packPriceCents, todayIso]);

  const computedUsualEggs = useMemo(() => {
    if (!isRegular) return 0;
    const q = Number.parseFloat(usualQtyInput.replace(",", ".")) || 0;
    const customSize = Math.max(1, Number.parseInt(customUnitInput, 10) || 1);
    return resolveUnitEggCount(q, quantityUnit, customSize);
  }, [isRegular, usualQtyInput, quantityUnit, customUnitInput]);

  const handleToggleRegular = (next: boolean) => {
    setIsRegular(next);
    if (next && !nextDeliveryDate && preferredDay !== "") {
      const dayNum = Number.parseInt(preferredDay, 10);
      if (Number.isFinite(dayNum)) {
        setNextDeliveryDate(computeInitialNextDeliveryDate(dayNum, todayIso));
      }
    }
  };

  const handlePreferredDayChange = (val: string) => {
    setPreferredDay(val);
    if (val !== "" && !initialBuyer?.nextDeliveryDate) {
      const dayNum = Number.parseInt(val, 10);
      if (Number.isFinite(dayNum)) {
        setNextDeliveryDate(computeInitialNextDeliveryDate(dayNum, todayIso));
      }
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const parsedQty = Number.parseFloat(usualQtyInput.replace(",", ".")) || 0;
      const parsedCustomUnit = Math.max(1, Number.parseInt(customUnitInput, 10) || 1);
      const parsedCustomDays = Math.max(1, Number.parseInt(customDaysInput, 10) || 7);
      const parsedDay = preferredDay === "" ? null : Number.parseInt(preferredDay, 10);
      const parsedPackSize = Math.max(
        1,
        Number.parseInt(agreedPackSizeInput, 10) || effectivePricing.packSize
      );
      const parsedPackPriceCents = Math.max(
        0,
        Math.round((Number.parseFloat(agreedPackPriceInput.replace(",", ".")) || 0) * 100)
      );

      await onSubmit({
        name,
        phone,
        email,
        addressNote,
        notes,
        isRegular,
        customerStatus,
        needState,
        usualQuantity: isRegular && parsedQty > 0 ? parsedQty : null,
        quantityUnit,
        customUnitSize: quantityUnit === "custom" ? parsedCustomUnit : null,
        usualEggCount: isRegular && computedUsualEggs > 0 ? computedUsualEggs : null,
        recurrenceFrequency,
        customIntervalDays: recurrenceFrequency === "custom" ? parsedCustomDays : null,
        preferredDayOfWeek: Number.isFinite(parsedDay as number) ? parsedDay : null,
        agreedPackSize: isRegular ? parsedPackSize : null,
        agreedPackPriceCents: isRegular ? parsedPackPriceCents : null,
        nextDeliveryDate: isRegular ? nextDeliveryDate.trim() || null : null,
        registeredAt: registeredAt.trim() || todayIso,
        defaultPaymentMethod,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={initialBuyer ? t.economy.buyers.editBuyer : t.economy.buyers.newBuyer}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full border text-sm font-bold cursor-pointer min-h-[44px]"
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
            className="px-5 py-2 rounded-full text-sm font-bold cursor-pointer disabled:opacity-60 min-h-[44px]"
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

      <FormField label={t.economy.form.buyerNameLabel}>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label={t.economy.form.phoneLabel}>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
        <FormField label={copy.economy.form.registeredAtLabel}>
          <input
            type="date"
            value={registeredAt}
            onChange={(e) => setRegisteredAt(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      </div>

      {/* Regular customer opt-in card */}
      <button
        type="button"
        onClick={() => handleToggleRegular(!isRegular)}
        className="w-full text-left rounded-2xl border p-3.5 transition-colors cursor-pointer"
        style={{
          backgroundColor: isRegular ? palette.primarySoft : palette.surfaceMuted,
          borderColor: isRegular ? palette.primary : palette.border,
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-extrabold" style={{ color: palette.text }}>
              {copy.economy.form.isRegularLabel}
            </div>
            <div className="text-xs mt-0.5 leading-snug" style={{ color: palette.textSecondary }}>
              {copy.economy.form.isRegularHint}
            </div>
          </div>
          <span
            className="w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-colors"
            style={{
              backgroundColor: isRegular ? palette.primary : palette.border,
              justifyContent: isRegular ? "flex-end" : "flex-start",
            }}
          >
            <span
              className="w-5 h-5 rounded-full"
              style={{ backgroundColor: palette.surface }}
            />
          </span>
        </div>
      </button>

      {isRegular ? (
        <div
          className="flex flex-col gap-3 rounded-2xl border p-3.5"
          style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
        >
          {/* Customer Status + Need State */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
              {copy.economy.form.customerStatusLabel}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(["active", "inactive"] as CustomerStatus[]).map((st) => {
                const selected = customerStatus === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setCustomerStatus(st)}
                    className="py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: selected ? palette.primary : palette.surface,
                      borderColor: selected ? palette.primary : palette.border,
                      color: selected ? palette.onPrimary : palette.text,
                    }}
                  >
                    {copy.economy.regulars.customerStatuses[st]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
              {copy.economy.form.needStateLabel}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {NEED_STATES.map((ns) => {
                const selected = needState === ns;
                return (
                  <button
                    key={ns}
                    type="button"
                    onClick={() => setNeedState(ns)}
                    className="py-2 px-2 rounded-xl border text-[11px] font-bold cursor-pointer text-center"
                    style={{
                      backgroundColor: selected ? palette.primary : palette.surface,
                      borderColor: selected ? palette.primary : palette.border,
                      color: selected ? palette.onPrimary : palette.text,
                    }}
                  >
                    {copy.economy.regulars.needStates[ns]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Usual quantity & unit */}
          <div className="grid grid-cols-2 gap-3">
            <FormField label={copy.economy.form.usualQuantityLabel}>
              <input
                type="number"
                step="0.5"
                min={0}
                value={usualQtyInput}
                onChange={(e) => setUsualQtyInput(e.target.value)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none tabular-nums"
                style={inputStyle}
              />
            </FormField>
            <FormField label={copy.economy.form.quantityUnitLabel}>
              <select
                value={quantityUnit}
                onChange={(e) => setQuantityUnit(e.target.value as EggQuantityUnit)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
                style={inputStyle}
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {copy.economy.regulars.units[u]}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          {quantityUnit === "custom" ? (
            <FormField label={copy.economy.form.customUnitSizeLabel}>
              <input
                type="number"
                min={1}
                value={customUnitInput}
                onChange={(e) => setCustomUnitInput(e.target.value)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none tabular-nums"
                style={inputStyle}
              />
            </FormField>
          ) : null}

          {computedUsualEggs > 0 ? (
            <div className="text-xs font-bold tabular-nums" style={{ color: palette.primary }}>
              = {computedUsualEggs} {t.common.eggsUnit}
            </div>
          ) : null}

          {/* Frequency & Preferred Day */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label={copy.economy.form.frequencyLabel}>
              <select
                value={recurrenceFrequency}
                onChange={(e) => setRecurrenceFrequency(e.target.value as RecurrenceFrequency)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
                style={inputStyle}
              >
                {FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {copy.economy.regulars.frequencies[f]}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label={copy.economy.form.preferredDayLabel}>
              <select
                value={preferredDay}
                onChange={(e) => handlePreferredDayChange(e.target.value)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
                style={inputStyle}
              >
                <option value="">{copy.economy.form.noPreferredDay}</option>
                {[1, 2, 3, 4, 5, 6, 0].map((dayIdx) => (
                  <option key={dayIdx} value={String(dayIdx)}>
                    {copy.economy.regulars.weekdays[dayIdx]}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          {recurrenceFrequency === "custom" ? (
            <FormField label={copy.economy.form.customIntervalDaysLabel}>
              <input
                type="number"
                min={1}
                value={customDaysInput}
                onChange={(e) => setCustomDaysInput(e.target.value)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none tabular-nums"
                style={inputStyle}
              />
            </FormField>
          ) : null}

          {/* Next delivery + Agreed pack pricing */}
          <FormField label={copy.economy.form.nextDeliveryDateLabel}>
            <input
              type="date"
              value={nextDeliveryDate}
              onChange={(e) => setNextDeliveryDate(e.target.value)}
              className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
              style={inputStyle}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label={copy.economy.form.agreedPackSizeLabel}>
              <input
                type="number"
                min={1}
                value={agreedPackSizeInput}
                onChange={(e) => setAgreedPackSizeInput(e.target.value)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none tabular-nums"
                style={inputStyle}
              />
            </FormField>
            <FormField label={copy.economy.form.agreedPackPriceLabel}>
              <input
                type="number"
                step="0.01"
                min={0}
                value={agreedPackPriceInput}
                onChange={(e) => setAgreedPackPriceInput(e.target.value)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none tabular-nums"
                style={inputStyle}
              />
            </FormField>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
          {copy.economy.detail.defaultPaymentMethodLabel}
        </span>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setDefaultPaymentMethod(null)}
            className="px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: defaultPaymentMethod === null ? palette.primary : palette.surfaceMuted,
              borderColor: defaultPaymentMethod === null ? palette.primary : palette.border,
              color: defaultPaymentMethod === null ? palette.onPrimary : palette.text,
            }}
          >
            {copy.economy.detail.noPaymentPreference}
          </button>
          {PAYMENT_METHODS.map((pm) => {
            const selected = defaultPaymentMethod === pm;
            return (
              <button
                key={pm}
                type="button"
                onClick={() => setDefaultPaymentMethod(pm)}
                className="px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                  borderColor: selected ? palette.primary : palette.border,
                  color: selected ? palette.onPrimary : palette.text,
                }}
              >
                {t.economy.paymentMethods[pm]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label={t.economy.form.emailLabel}>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
        <FormField label={t.economy.form.addressLabel}>
          <input
            type="text"
            value={addressNote}
            onChange={(e) => setAddressNote(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
            style={inputStyle}
          />
        </FormField>
      </div>

      <FormField label={t.economy.form.notesLabel}>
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
