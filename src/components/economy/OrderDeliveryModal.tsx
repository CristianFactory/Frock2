import React, { useEffect, useState } from "react";
import { AlertTriangle, Banknote, CheckCircle2, Clock } from "lucide-react";
import {
  economyRepository,
  EconomyValidationError,
} from "../../core/database/economyRepository";
import type { Buyer, CurrencyCode, Order, PaymentMethod, Sale } from "../../core/models";
import { formatCents } from "../../core/utils/formatting";
import { useTranslation } from "../../i18n/I18nProvider";
import { getUiCopy } from "../../i18n/uiCopy";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

interface OrderDeliveryModalProps {
  visible: boolean;
  order: Order | null;
  buyer?: Buyer | null;
  availableEggs: number;
  currency: CurrencyCode;
  onCompleted: () => Promise<void> | void;
  onClose: () => void;
}

const METHODS: PaymentMethod[] = ["cash", "transfer", "bizum", "other"];

function todayLocalIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function OrderDeliveryModal({
  visible,
  order,
  buyer,
  availableEggs,
  currency,
  onCompleted,
  onClose,
}: OrderDeliveryModalProps) {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const inputStyle = useInputStyle();

  const [step, setStep] = useState<"confirm" | "payment">("confirm");
  const [qtyInput, setQtyInput] = useState("12");
  const [soldAt, setSoldAt] = useState(todayLocalIso());
  const [totalInput, setTotalInput] = useState("0.00");
  const [totalManual, setTotalManual] = useState(false);

  const [deliveredSale, setDeliveredSale] = useState<Sale | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [showPartial, setShowPartial] = useState(false);
  const [partialAmountInput, setPartialAmountInput] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !order) return;
    setStep("confirm");
    setQtyInput(String(order.eggQuantity));
    setSoldAt(todayLocalIso());
    setTotalInput((order.agreedTotalCents / 100).toFixed(2));
    setTotalManual(false);
    setDeliveredSale(null);
    setPaymentMethod(buyer?.defaultPaymentMethod ?? "cash");
    setShowPartial(false);
    setPartialAmountInput((order.agreedTotalCents / 100).toFixed(2));
    setErrorMsg(null);
  }, [visible, order, buyer?.defaultPaymentMethod]);

  const parsedQty = Math.max(0, Math.floor(Number.parseInt(qtyInput, 10) || 0));
  const stockInsufficient = parsedQty > availableEggs;

  const handleQtyChange = (nextVal: string) => {
    setQtyInput(nextVal);
    if (!order || totalManual) return;
    const q = Math.max(0, Math.floor(Number.parseInt(nextVal, 10) || 0));
    const proportionalCents =
      order.eggQuantity > 0
        ? Math.round((q / order.eggQuantity) * order.agreedTotalCents)
        : order.agreedTotalCents;
    setTotalInput((proportionalCents / 100).toFixed(2));
  };

  const handleConfirmDelivery = async () => {
    if (!order) return;
    setErrorMsg(null);
    if (parsedQty <= 0) {
      setErrorMsg(t.economy.errors.quantityInvalid);
      return;
    }
    if (stockInsufficient) {
      setErrorMsg(copy.economy.orderDelivery.stockInsufficient(parsedQty, availableEggs));
      return;
    }
    const totalCents = Math.max(
      0,
      Math.round((Number.parseFloat(totalInput.replace(",", ".")) || 0) * 100)
    );

    setSubmitting(true);
    try {
      const result = await economyRepository.deliverOrder({
        orderId: order.id,
        deliveredEggQuantity: parsedQty,
        soldAt,
        totalCents,
        paidCents: 0,
        paymentMethod,
      });
      setDeliveredSale(result.sale);
      setPartialAmountInput((result.sale.totalCents / 100).toFixed(2));
      setStep("payment");
      await onCompleted();
    } catch (err) {
      if (err instanceof EconomyValidationError) {
        if (err.code === "ECON_INSUFFICIENT_EGG_STOCK") {
          setErrorMsg(copy.economy.orderDelivery.stockInsufficient(parsedQty, availableEggs));
        } else if (err.code === "ECON_DUPLICATE_DELIVERY") {
          setErrorMsg(t.economy.errors.duplicateDelivery ?? t.economy.errors.generic);
        } else {
          setErrorMsg(t.economy.errors.generic);
        }
      } else {
        setErrorMsg(t.economy.errors.generic);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayFull = async () => {
    if (!deliveredSale) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (deliveredSale.totalCents > 0) {
        await economyRepository.recordPayment({
          saleId: deliveredSale.id,
          amountCents: deliveredSale.totalCents,
          paidAt: deliveredSale.soldAt,
          method: paymentMethod,
        });
      }
      await onCompleted();
      onClose();
    } catch {
      setErrorMsg(t.economy.errors.generic);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLeaveUnpaid = async () => {
    await onCompleted();
    onClose();
  };

  const handlePayPartial = async () => {
    if (!deliveredSale) return;
    const cents = Math.round(
      (Number.parseFloat(partialAmountInput.replace(",", ".")) || 0) * 100
    );
    if (cents <= 0) {
      setErrorMsg(t.economy.errors.amountInvalid);
      return;
    }
    if (cents > deliveredSale.totalCents) {
      setErrorMsg(t.economy.errors.paymentExceedsDebt);
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await economyRepository.recordPayment({
        saleId: deliveredSale.id,
        amountCents: cents,
        paidAt: deliveredSale.soldAt,
        method: paymentMethod,
      });
      await onCompleted();
      onClose();
    } catch {
      setErrorMsg(t.economy.errors.generic);
    } finally {
      setSubmitting(false);
    }
  };

  const buyerDisplayName =
    buyer?.name ?? order?.buyerNameNote ?? t.economy.sales.occasionalBuyer;

  return (
    <ModalSheet
      visible={visible}
      title={`${copy.economy.orderDelivery.title} · ${buyerDisplayName}`}
      onClose={step === "payment" ? handleLeaveUnpaid : onClose}
      footer={
        step === "confirm" ? (
          <>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border text-sm font-bold cursor-pointer min-h-[46px]"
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
              onClick={handleConfirmDelivery}
              disabled={submitting || parsedQty <= 0 || stockInsufficient}
              className="px-5 py-2.5 rounded-xl text-sm font-extrabold cursor-pointer disabled:opacity-50 min-h-[46px] flex-1"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              {copy.economy.orderDelivery.confirmCta}
            </button>
          </>
        ) : undefined
      }
    >
      {errorMsg ? (
        <div
          className="p-3 rounded-xl text-xs font-bold"
          style={{ backgroundColor: palette.dangerSoft, color: palette.danger }}
        >
          {errorMsg}
        </div>
      ) : null}

      {step === "confirm" && order ? (
        <>
          <div
            className="px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2"
            style={{
              backgroundColor: stockInsufficient ? palette.dangerSoft : palette.primarySoft,
              color: stockInsufficient ? palette.danger : palette.primary,
            }}
          >
            {stockInsufficient ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
            <span>
              {stockInsufficient
                ? copy.economy.orderDelivery.stockInsufficient(parsedQty, availableEggs)
                : copy.economy.orderDelivery.stockAvailableOk(availableEggs)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormField label={copy.economy.orderDelivery.deliveredQtyLabel}>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={qtyInput}
                onChange={(e) => handleQtyChange(e.target.value)}
                className="w-full rounded-xl border px-3 py-2.5 text-lg font-extrabold tabular-nums outline-none"
                style={inputStyle}
              />
            </FormField>
            <FormField label={copy.economy.orderDelivery.totalLabel}>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min={0}
                value={totalInput}
                onChange={(e) => {
                  setTotalManual(true);
                  setTotalInput(e.target.value);
                }}
                className="w-full rounded-xl border px-3 py-2.5 text-lg font-extrabold tabular-nums outline-none"
                style={inputStyle}
              />
            </FormField>
          </div>

          <div className="flex items-center justify-between text-xs px-1" style={{ color: palette.textSecondary }}>
            <span>{copy.economy.orderDelivery.requestedQtyHint(order.eggQuantity)}</span>
            {parsedQty !== order.eggQuantity ? (
              <button
                type="button"
                onClick={() => {
                  setTotalManual(false);
                  handleQtyChange(String(order.eggQuantity));
                }}
                className="font-bold cursor-pointer underline"
                style={{ color: palette.primary }}
              >
                {order.eggQuantity}
              </button>
            ) : null}
          </div>

          <FormField label={copy.economy.orderDelivery.deliveryDateLabel}>
            <input
              type="date"
              value={soldAt}
              onChange={(e) => setSoldAt(e.target.value)}
              className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
              style={inputStyle}
            />
          </FormField>
        </>
      ) : null}

      {step === "payment" && deliveredSale ? (
        <div className="flex flex-col gap-3.5">
          <div
            className="px-3.5 py-3 rounded-xl text-xs font-extrabold flex items-center gap-2"
            style={{ backgroundColor: palette.primarySoft, color: palette.primary }}
          >
            <CheckCircle2 size={16} />
            <span>
              {copy.economy.orderDelivery.deliveredSummary(
                deliveredSale.eggQuantity,
                formatCents(deliveredSale.totalCents, locale, currency)
              )}
            </span>
          </div>

          <div className="text-sm font-extrabold" style={{ color: palette.text }}>
            {copy.economy.orderDelivery.howPaidTitle}
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
              {copy.economy.orderDelivery.paymentMethodLabel}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {METHODS.map((m) => {
                const selected = paymentMethod === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className="px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                      borderColor: selected ? palette.primary : palette.border,
                      color: selected ? palette.onPrimary : palette.text,
                    }}
                  >
                    {t.economy.paymentMethods[m]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handlePayFull}
              disabled={submitting}
              className="py-3.5 px-4 rounded-xl text-sm font-extrabold cursor-pointer disabled:opacity-60 min-h-[50px] inline-flex items-center justify-center gap-2"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              <Banknote size={17} />
              <span>
                {copy.economy.orderDelivery.paidFullCta} ·{" "}
                {formatCents(deliveredSale.totalCents, locale, currency)}
              </span>
            </button>
            <button
              type="button"
              onClick={handleLeaveUnpaid}
              disabled={submitting}
              className="py-3.5 px-4 rounded-xl border text-sm font-extrabold cursor-pointer disabled:opacity-60 min-h-[50px] inline-flex items-center justify-center gap-2"
              style={{
                backgroundColor: palette.warningSoft,
                borderColor: palette.warning,
                color: palette.warning,
              }}
            >
              <Clock size={17} />
              <span>{copy.economy.orderDelivery.unpaidDebtCta}</span>
            </button>
          </div>

          {!showPartial ? (
            <button
              type="button"
              onClick={() => setShowPartial(true)}
              className="self-start text-xs font-bold underline cursor-pointer"
              style={{ color: palette.textSecondary }}
            >
              {copy.economy.orderDelivery.partialPayToggle}
            </button>
          ) : (
            <div
              className="rounded-xl border p-3 flex flex-col gap-2"
              style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
            >
              <FormField label={copy.economy.orderDelivery.partialAmountLabel}>
                <div className="flex gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min={0}
                    value={partialAmountInput}
                    onChange={(e) => setPartialAmountInput(e.target.value)}
                    className="flex-1 rounded-xl border px-3 py-2 text-sm font-bold tabular-nums outline-none"
                    style={inputStyle}
                  />
                  <button
                    type="button"
                    onClick={handlePayPartial}
                    disabled={submitting}
                    className="px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-60"
                    style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
                  >
                    {copy.economy.orderDelivery.confirmPartialCta}
                  </button>
                </div>
              </FormField>
            </div>
          )}
        </div>
      ) : null}
    </ModalSheet>
  );
}
