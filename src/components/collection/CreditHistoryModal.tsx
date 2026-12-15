import { ArrowDownLeft, ArrowUpRight, Coins, History } from "lucide-react";
import React from "react";
import { getBreedById, getLocalizedBreed } from "../../core/collection/breedsCatalog";
import type { CreditTransaction } from "../../core/credits/creditsRepository";
import type { SupportedLocale } from "../../core/models";
import { getCollectionCopy } from "../../i18n/collectionCopy";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { ModalSheet } from "../ui/ModalSheet";

const DATE_TIME_LOCALE: Record<SupportedLocale, string> = {
  es: "es-ES",
  fr: "fr-FR",
  en: "en-IE",
  eu: "eu-ES",
  pt: "pt-PT",
};

function formatDateTime(iso: string, locale: SupportedLocale): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(DATE_TIME_LOCALE[locale], {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(parsed);
  } catch {
    return iso.slice(0, 16).replace("T", " ");
  }
}

export function resolveCreditTransactionReason(
  tx: CreditTransaction,
  locale: SupportedLocale
): string {
  const copy = getCollectionCopy(locale);
  switch (tx.reason) {
    case "rewarded_ad":
      return copy.historyModal.reasons.rewardedAd;
    case "breed_unlock": {
      const breed = tx.referenceId ? getBreedById(tx.referenceId) : undefined;
      const breedName = breed
        ? getLocalizedBreed(breed, locale).name
        : tx.referenceId ?? copy.unknownBreedTitle;
      return copy.historyModal.reasons.breedUnlock(breedName);
    }
    case "welcome_bonus":
      return copy.historyModal.reasons.welcomeBonus;
    case "backup_restore":
      return copy.historyModal.reasons.backupRestore;
    case "adjustment":
    default:
      return copy.historyModal.reasons.adjustment;
  }
}

export function CreditHistoryModal({
  visible,
  balance,
  transactions,
  onClose,
}: {
  visible: boolean;
  balance: number;
  transactions: CreditTransaction[];
  onClose: () => void;
}) {
  const { palette } = useFlockTheme();
  const { locale } = useTranslation();
  const copy = getCollectionCopy(locale);

  const ordered = [...transactions].reverse();

  return (
    <ModalSheet
      visible={visible}
      title={copy.historyModal.title}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-bold cursor-pointer"
          style={{
            backgroundColor: palette.primary,
            color: palette.onPrimary,
          }}
        >
          {copy.creditsModal.closeCta}
        </button>
      }
    >
      <div className="flex flex-col gap-3 py-1">
        <p className="text-xs leading-relaxed" style={{ color: palette.textSecondary }}>
          {copy.historyModal.subtitle}
        </p>

        {/* Current Balance Summary */}
        <div
          className="rounded-2xl border px-3.5 py-2.5 flex items-center justify-between"
          style={{ backgroundColor: palette.primarySoft, borderColor: palette.crestBorder }}
        >
          <span className="text-xs font-bold" style={{ color: palette.primary }}>
            {copy.creditsModal.currentBalanceLabel}
          </span>
          <span
            className="inline-flex items-center gap-1.5 text-base font-extrabold tabular-nums"
            style={{ color: palette.primary }}
          >
            <Coins size={16} color={palette.gold} />
            <span>{balance}</span>
          </span>
        </div>

        {/* Movements List */}
        {ordered.length === 0 ? (
          <div
            className="rounded-2xl border p-6 flex flex-col items-center text-center gap-2"
            style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
          >
            <History size={22} color={palette.textMuted} />
            <p className="text-xs font-semibold" style={{ color: palette.textSecondary }}>
              {copy.historyModal.emptyState}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2 max-h-[52vh] overflow-y-auto pr-0.5">
            {ordered.map((tx) => {
              const isCredit = tx.delta >= 0;
              const reasonLabel = resolveCreditTransactionReason(tx, locale);
              const deltaLabel = copy.historyModal.creditDeltaLabel(tx.delta);
              const dateLabel = formatDateTime(tx.createdAt, locale);

              return (
                <div
                  key={tx.id}
                  className="rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: isCredit ? palette.accentSoft : palette.warningSoft,
                        color: isCredit ? palette.success : palette.gold,
                      }}
                    >
                      {isCredit ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}
                    </div>

                    <div className="min-w-0">
                      <div
                        className="text-xs font-extrabold truncate"
                        style={{ color: palette.text }}
                      >
                        {deltaLabel} — {reasonLabel}
                      </div>
                      <div
                        className="text-[11px] font-medium mt-0.5"
                        style={{ color: palette.textMuted }}
                      >
                        {dateLabel}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <div
                      className="text-xs font-extrabold"
                      style={{ color: isCredit ? palette.success : palette.text }}
                    >
                      {tx.delta > 0 ? `+${tx.delta}` : tx.delta}
                    </div>
                    <div
                      className="text-[10px] font-semibold"
                      style={{ color: palette.textMuted }}
                    >
                      {copy.historyModal.balanceAfterLabel(tx.balanceAfter)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ModalSheet>
  );
}
