import { ChevronRight, Coins, PlayCircle, Sparkles } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlockOfficialMark, GoldenEggVector } from "../brand/FlockArtwork";
import { AD_CONFIG } from "../../core/ads/adConfig";
import {
  getBreedById,
  getBreedIllustrationUrl,
  getBreedsCatalogUi,
} from "../../core/collection/breedsCatalog";
import { COLLECTION_CONFIG } from "../../core/collection/collectionConfig";
import {
  collectionRepository,
  computeCollectionMotivation,
  type CollectionState,
} from "../../core/collection/collectionRepository";
import { creditsRepository } from "../../core/credits/creditsRepository";
import { useAppRouter } from "../../core/navigation/RouterContext";
import { getCollectionCopy } from "../../i18n/collectionCopy";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { CollectionBadgeArt } from "./CollectionBadgeArt";
import { EarnCreditsModal } from "./EarnCreditsModal";

/**
 * Mandatory, always-visible Dashboard showcase card for «Mi colección».
 * Positioned at the end of Inicio and cannot be hidden or disabled by personalization modes.
 */
export function DashboardCollectionCard() {
  const { palette, resolvedScheme } = useFlockTheme();
  const { locale } = useTranslation();
  const { navigate } = useAppRouter();
  const copy = getCollectionCopy(locale);
  const catalogUi = getBreedsCatalogUi(locale);

  const [collectionState, setCollectionState] = useState<CollectionState>({
    version: 1,
    unlocked: {},
    badges: {},
  });
  const [creditBalance, setCreditBalance] = useState<number>(0);
  const [creditsModalOpen, setCreditsModalOpen] = useState(false);

  const syncData = useCallback(async () => {
    const [colState, bal] = await Promise.all([
      collectionRepository.getState(),
      creditsRepository.getBalance(),
    ]);
    setCollectionState(colState);
    setCreditBalance(bal);
  }, []);

  useEffect(() => {
    syncData();
    const unsubCol = collectionRepository.subscribe(setCollectionState);
    const unsubCred = creditsRepository.subscribe((s) => setCreditBalance(s.balance));
    return () => {
      unsubCol();
      unsubCred();
    };
  }, [syncData]);

  const motivation = useMemo(
    () => computeCollectionMotivation(collectionState, creditBalance),
    [collectionState, creditBalance]
  );

  const { progress } = motivation;
  const latestBreed = motivation.latestUnlockedBreedId
    ? getBreedById(motivation.latestUnlockedBreedId)
    : undefined;

  const isDark = resolvedScheme === "dark";
  const cardBg = isDark ? "#13261E" : "#FAF8F4";
  const cardBorder = isDark ? "#2D5F4A" : "#1B4D3E";
  const primaryTitleColor = isDark ? "#FAF8F4" : "#1B4D3E";
  const secondaryTextColor = isDark ? "#C6D9CF" : "#355E50";
  const illustrationFrameBg = isDark ? "#1B352A" : "#F0ECE1";
  const progressTrackBg = isDark ? "rgba(250, 248, 244, 0.14)" : "rgba(27, 77, 62, 0.12)";
  const accentStripBg = isDark ? "#1B4D3E" : "#EDF6F1";

  let primaryMotivationLine: string;
  if (motivation.highlightKind === "completed_album") {
    primaryMotivationLine = copy.dashboardHero.albumCompleted;
  } else if (motivation.highlightKind === "near_badge" && motivation.nextBadge) {
    primaryMotivationLine = copy.dashboardHero.nextBadgeGoal(
      motivation.nextBadge.remaining,
      copy.badges[motivation.nextBadge.badgeId].name
    );
  } else if (
    motivation.highlightKind === "near_category" &&
    motivation.closestIncompleteCategory
  ) {
    primaryMotivationLine = copy.dashboardHero.nearCategoryGoal(
      motivation.closestIncompleteCategory.remainingCount,
      catalogUi.categories[motivation.closestIncompleteCategory.category] ??
        motivation.closestIncompleteCategory.category
    );
  } else if (motivation.highlightKind === "halfway_milestone") {
    primaryMotivationLine = copy.dashboardHero.halfwayMilestone(progress.percent);
  } else {
    primaryMotivationLine = copy.dashboardHero.remainingToDiscover(progress.pendingCount);
  }

  const creditActionHint =
    progress.pendingCount === 0
      ? copy.dashboardHero.creditBalanceLabel(motivation.creditBalance)
      : motivation.canUnlockCount > 0
        ? copy.dashboardHero.canUnlockNow(motivation.canUnlockCount)
        : copy.dashboardHero.creditsNeedMore(motivation.creditsNeededForNextUnlock);

  return (
    <>
      <section
        aria-label={copy.dashboardHero.title}
        data-mandatory-section="chicken_collection"
        className="rounded-3xl border-2 p-4 sm:p-5 flex flex-col gap-3.5 shadow-sm transition-colors overflow-hidden"
        style={{
          backgroundColor: cardBg,
          borderColor: cardBorder,
        }}
      >
        {/* Full-width Top Header Row (prevents narrow-column wrapping/overflow) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            className="text-base sm:text-lg font-extrabold tracking-tight leading-tight uppercase break-words min-w-0"
            style={{ color: primaryTitleColor }}
          >
            {copy.dashboardHero.title}
          </h2>

          {/* 3 Embroidered Rank Badges Strip */}
          <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
            {COLLECTION_CONFIG.badgeMilestones.map((m) => (
              <CollectionBadgeArt
                key={m.id}
                badgeId={m.id}
                earned={
                  progress.unlockedCount >= m.threshold ||
                  Boolean(collectionState.badges[m.id])
                }
                size={32}
              />
            ))}
          </div>
        </div>

        {/* Middle Row: Representative Hen Artwork + Exact Real Progress */}
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
          {/* Framed Chicken Illustration (latest unlocked breed or spoiler-free OILOAK crest) */}
          <button
            type="button"
            onClick={() => navigate("/collection")}
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border flex items-center justify-center shrink-0 overflow-hidden p-2 cursor-pointer active:scale-[0.98] transition-transform"
            style={{
              backgroundColor: illustrationFrameBg,
              borderColor: isDark ? "#38755B" : "#D4DFD8",
            }}
            aria-label={copy.dashboardHero.viewCollectionCta}
          >
            {latestBreed ? (
              <img
                src={getBreedIllustrationUrl(latestBreed)}
                alt={copy.dashboardHero.title}
                className="w-full h-full object-contain select-none pointer-events-none"
              />
            ) : (
              <div className="relative flex flex-col items-center justify-center">
                <FlockOfficialMark
                  size={58}
                  variant="standalone"
                  tone={isDark ? "dark" : "light"}
                />
                <span className="absolute -bottom-1 -right-1">
                  <GoldenEggVector size={20} />
                </span>
              </div>
            )}
          </button>

          {/* Exact Real Counts, Visual Progress Bar & Motivation */}
          <div className="min-w-0 flex-1 flex flex-col gap-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <div
                className="text-sm sm:text-base font-extrabold tabular-nums leading-snug break-words"
                style={{ color: primaryTitleColor }}
              >
                {copy.dashboardHero.discoveredCount(progress.unlockedCount, progress.totalCount)}
              </div>
              <span
                className="text-xs font-extrabold tabular-nums shrink-0"
                style={{ color: "#42B883" }}
              >
                {copy.dashboardHero.percentCompleted(progress.percent)}
              </span>
            </div>

            {/* Visual Progress Bar (#42B883) */}
            <div
              className="w-full h-3 rounded-full overflow-hidden"
              style={{ backgroundColor: progressTrackBg }}
              role="progressbar"
              aria-valuenow={progress.percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progress.percent}%`,
                  backgroundColor: "#42B883",
                }}
              />
            </div>

            <div
              className="flex items-start gap-1.5 text-xs font-semibold leading-snug min-w-0"
              style={{ color: secondaryTextColor }}
            >
              <Sparkles size={13} color="#42B883" className="shrink-0 mt-0.5" />
              <span className="break-words min-w-0">{primaryMotivationLine}</span>
            </div>
          </div>
        </div>

        {/* Credits, Unlock Cost Clarity & Voluntary Rewarded Ad Strip */}
        <div
          className="rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 border min-w-0"
          style={{
            backgroundColor: accentStripBg,
            borderColor: isDark ? "#2A5844" : "#CFE5D8",
          }}
        >
          <div className="min-w-0 flex-1 flex flex-col gap-0.5">
            <div
              className="flex items-center gap-1.5 text-xs font-extrabold tabular-nums"
              style={{ color: primaryTitleColor }}
            >
              <Coins size={14} color="#D99B1C" className="shrink-0" />
              <span className="break-words">{copy.dashboardHero.creditBalanceLabel(motivation.creditBalance)}</span>
            </div>
            <div className="text-[11px] font-semibold leading-snug break-words" style={{ color: secondaryTextColor }}>
              {creditActionHint} ·{" "}
              {copy.collectionPricingHint(
                COLLECTION_CONFIG.unlockCostCredits,
                AD_CONFIG.rewardCreditsAmount
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCreditsModalOpen(true)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0 active:scale-[0.98] transition-transform"
            style={{
              backgroundColor: palette.surface,
              borderColor: isDark ? "#42B883" : "#1B4D3E",
              color: isDark ? "#FAF8F4" : "#1B4D3E",
            }}
          >
            <PlayCircle size={14} color="#42B883" className="shrink-0" />
            <span>{copy.dashboardHero.earnCreditCta(AD_CONFIG.rewardCreditsAmount)}</span>
          </button>
        </div>

        {/* Prominent Primary CTA Button */}
        <button
          type="button"
          onClick={() => navigate("/collection")}
          className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-2 text-center leading-snug shadow-sm active:scale-[0.98] transition-transform"
          style={{
            backgroundColor: "#1B4D3E",
            color: "#FAF8F4",
            border: isDark ? "1px solid #42B883" : "none",
          }}
        >
          <span>{copy.dashboardHero.viewCollectionCta}</span>
          <ChevronRight size={17} className="shrink-0" />
        </button>
      </section>

      <EarnCreditsModal
        visible={creditsModalOpen}
        balance={creditBalance}
        onCreditsUpdated={(newBal) => {
          setCreditBalance(newBal);
        }}
        onClose={() => setCreditsModalOpen(false)}
      />
    </>
  );
}
