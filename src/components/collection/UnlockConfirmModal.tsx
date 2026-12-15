import { AlertCircle, Coins, Lock } from "lucide-react";
import React from "react";
import {
  getBreedsCatalogUi,
  getLocalizedBreed,
  type ChickenBreedRecord,
} from "../../core/collection/breedsCatalog";
import { COLLECTION_CONFIG } from "../../core/collection/collectionConfig";
import { getCollectionCopy } from "../../i18n/collectionCopy";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { ModalSheet } from "../ui/ModalSheet";

export function UnlockConfirmModal({
  breed,
  balance,
  submitting,
  errorMessage,
  onConfirm,
  onOpenGetCredits,
  onClose,
}: {
  breed: ChickenBreedRecord | null;
  balance: number;
  submitting: boolean;
  errorMessage: string | null;
  onConfirm: () => void;
  onOpenGetCredits: () => void;
  onClose: () => void;
}) {
  const { palette, resolvedScheme } = useFlockTheme();
  const { locale } = useTranslation();
  const copy = getCollectionCopy(locale);
  const catalogUi = getBreedsCatalogUi(locale);

  if (!breed) return null;

  const cost = COLLECTION_CONFIG.unlockCostCredits;
  const hasEnough = balance >= cost;
  const balanceAfter = Math.max(0, balance - cost);
  const localized = getLocalizedBreed(breed, locale);
  const categoryLabel = catalogUi.categories[localized.category] ?? localized.category;

  return (
    <ModalSheet
      visible={Boolean(breed)}
      title={copy.confirmModal.title}
      onClose={submitting ? () => {} : onClose}
      footer={
        <div className="flex items-center justify-end gap-2 flex-wrap">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: palette.surfaceMuted,
              borderColor: palette.border,
              color: palette.text,
            }}
          >
            {copy.confirmModal.cancelCta}
          </button>

          {hasEnough ? (
            <button
              type="button"
              disabled={submitting}
              onClick={onConfirm}
              className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60 active:scale-[0.98] transition-transform"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              <Coins size={15} />
              <span>
                {submitting ? copy.confirmModal.unlockingCta : copy.confirmModal.confirmCta(cost)}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenGetCredits}
              className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 active:scale-[0.98] transition-transform"
              style={{ backgroundColor: palette.gold, color: "#1A1916" }}
            >
              <Coins size={15} />
              <span>{copy.confirmModal.getMoreCreditsCta}</span>
            </button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-3.5 py-1">
        {/* Mystery Silhouette Preview */}
        <div
          className="rounded-2xl border p-4 flex items-center gap-4"
          style={{ backgroundColor: palette.surfaceWarm, borderColor: palette.border }}
        >
          <div
            className="relative w-20 h-20 rounded-2xl flex items-center justify-center shrink-0 overflow-hidden border"
            style={{
              backgroundColor: resolvedScheme === "dark" ? "#1E2D26" : "#EFECE4",
              borderColor: palette.border,
            }}
          >
            <img
              src={localized.imageUrl}
              alt={copy.unknownBreedTitle}
              className="w-16 h-16 object-contain select-none pointer-events-none"
              style={{
                filter:
                  resolvedScheme === "dark"
                    ? "brightness(0) invert(1) opacity(0.28)"
                    : "brightness(0) opacity(0.3)",
              }}
            />
            <span
              className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center shadow-sm"
              style={{ backgroundColor: palette.surface, color: palette.text }}
            >
              <Lock size={12} />
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="text-sm font-extrabold" style={{ color: palette.text }}>
              {copy.unknownBreedTitle}
            </div>
            <div className="text-xs font-medium mt-0.5" style={{ color: palette.textSecondary }}>
              {categoryLabel}
            </div>
            <p className="text-xs leading-relaxed mt-1.5" style={{ color: palette.textSecondary }}>
              {copy.confirmModal.body(cost)}
            </p>
          </div>
        </div>

        {/* Balance Breakdown */}
        <div
          className="rounded-2xl border p-3.5 flex flex-col gap-2 text-xs tabular-nums"
          style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
        >
          <div className="flex items-center justify-between">
            <span style={{ color: palette.textSecondary }}>{copy.confirmModal.currentBalanceLabel}</span>
            <span className="font-extrabold" style={{ color: palette.text }}>
              {balance} {copy.creditsUnit}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span style={{ color: palette.textSecondary }}>{copy.confirmModal.costLabel}</span>
            <span className="font-extrabold" style={{ color: palette.primary }}>
              -{cost} {copy.creditsUnit}
            </span>
          </div>
          <div className="h-px" style={{ backgroundColor: palette.border }} />
          <div className="flex items-center justify-between">
            <span className="font-bold" style={{ color: palette.text }}>
              {copy.confirmModal.balanceAfterLabel}
            </span>
            <span
              className="font-extrabold"
              style={{ color: hasEnough ? palette.success : palette.danger }}
            >
              {hasEnough ? `${balanceAfter} ${copy.creditsUnit}` : `${balance} ${copy.creditsUnit}`}
            </span>
          </div>
        </div>

        {/* Insufficient Credits Notice */}
        {!hasEnough ? (
          <div
            className="rounded-2xl border p-3.5 flex items-start gap-2.5"
            style={{ backgroundColor: palette.warningSoft, borderColor: palette.warning }}
          >
            <AlertCircle size={17} color={palette.warning} className="shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold" style={{ color: palette.text }}>
                {copy.confirmModal.insufficientTitle}
              </div>
              <p className="text-xs leading-relaxed mt-0.5" style={{ color: palette.textSecondary }}>
                {copy.confirmModal.insufficientBody(cost, balance)}
              </p>
            </div>
          </div>
        ) : null}

        {errorMessage ? (
          <div
            className="rounded-xl p-2.5 text-xs font-bold"
            style={{ backgroundColor: palette.dangerSoft, color: palette.danger }}
          >
            {errorMessage}
          </div>
        ) : null}
      </div>
    </ModalSheet>
  );
}
