import { Award, Check, Coins, History, Lock, PlayCircle, Plus, Search, Sparkles } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlockBrandDivider } from "../components/brand/FlockBrandSystem";
import { BreedDetailModal } from "../components/collection/BreedDetailModal";
import {
  BadgeCelebrationModal,
  CollectionBadgeArt,
} from "../components/collection/CollectionBadgeArt";
import { CreditHistoryModal } from "../components/collection/CreditHistoryModal";
import { EarnCreditsModal } from "../components/collection/EarnCreditsModal";
import { UnlockConfirmModal } from "../components/collection/UnlockConfirmModal";
import { AppHeader } from "../components/ui/AppHeader";
import { Card } from "../components/ui/Card";
import { ScreenContainer } from "../components/ui/ScreenContainer";
import { AD_CONFIG } from "../core/ads/adConfig";
import {
  CHICKEN_BREEDS_CATALOG,
  CHICKEN_COLLECTION_META,
  getBreedIllustrationUrl,
  getBreedsCatalogUi,
  getLocalizedBreed,
  type ChickenBreedCategory,
  type ChickenBreedRecord,
} from "../core/collection/breedsCatalog";
import { COLLECTION_CONFIG, type CollectionBadgeId } from "../core/collection/collectionConfig";
import {
  collectionRepository,
  computeCollectionProgress,
  type CollectionState,
} from "../core/collection/collectionRepository";
import {
  creditsRepository,
  type CreditTransaction,
} from "../core/credits/creditsRepository";
import { getCollectionCopy } from "../i18n/collectionCopy";
import { useTranslation } from "../i18n/I18nProvider";
import { useFlockTheme } from "../theme/ThemeProvider";

type StatusFilter = "all" | "unlocked" | "pending";
type CategoryFilter = "all" | ChickenBreedCategory;

export function CollectionScreen() {
  const { palette, resolvedScheme } = useFlockTheme();
  const { locale } = useTranslation();
  const copy = getCollectionCopy(locale);
  const catalogUi = getBreedsCatalogUi(locale);

  const [collectionState, setCollectionState] = useState<CollectionState>({
    version: 1,
    unlocked: {},
    badges: {},
  });
  const [creditBalance, setCreditBalance] = useState<number>(0);
  const [creditTransactions, setCreditTransactions] = useState<CreditTransaction[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");

  const [selectedUnlockedBreed, setSelectedUnlockedBreed] = useState<ChickenBreedRecord | null>(null);
  const [pendingUnlockBreed, setPendingUnlockBreed] = useState<ChickenBreedRecord | null>(null);
  const [unlockingId, setUnlockingId] = useState<string | null>(null);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [justUnlockedId, setJustUnlockedId] = useState<string | null>(null);

  const [creditsModalOpen, setCreditsModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [celebrationBadgeId, setCelebrationBadgeId] = useState<CollectionBadgeId | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [colState, credState] = await Promise.all([
      collectionRepository.getState(),
      creditsRepository.getState(),
    ]);
    setCollectionState(colState);
    setCreditBalance(credState.balance);
    setCreditTransactions(credState.transactions);
    setLoaded(true);
  }, []);

  useEffect(() => {
    loadData();
    const unsubCol = collectionRepository.subscribe(setCollectionState);
    const unsubCred = creditsRepository.subscribe((s) => {
      setCreditBalance(s.balance);
      setCreditTransactions(s.transactions);
    });
    return () => {
      unsubCol();
      unsubCred();
    };
  }, [loadData]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    if (!justUnlockedId) return;
    const t = setTimeout(() => setJustUnlockedId(null), 2200);
    return () => clearTimeout(t);
  }, [justUnlockedId]);

  const progress = useMemo(() => computeCollectionProgress(collectionState), [collectionState]);

  const filteredBreeds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CHICKEN_BREEDS_CATALOG.filter((breed) => {
      const isUnlocked = Boolean(collectionState.unlocked[breed.id]);
      if (statusFilter === "unlocked" && !isUnlocked) return false;
      if (statusFilter === "pending" && isUnlocked) return false;
      if (categoryFilter !== "all" && breed.category !== categoryFilter) return false;

      if (q) {
        if (!isUnlocked) {
          // Keep locked breeds spoiler-free during name/origin searches
          return copy.unknownBreedTitle.toLowerCase().includes(q);
        }
        const loc = getLocalizedBreed(breed, locale);
        const hay = `${loc.name} ${loc.popularName} ${loc.origin} ${loc.cardTagline}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [
    collectionState.unlocked,
    statusFilter,
    categoryFilter,
    searchQuery,
    locale,
    copy.unknownBreedTitle,
  ]);

  const handleConfirmUnlock = async () => {
    if (!pendingUnlockBreed || unlockingId) return;
    const targetId = pendingUnlockBreed.id;
    setUnlockingId(targetId);
    setUnlockError(null);
    try {
      const res = await collectionRepository.unlockBreedWithCredits(targetId);
      setCollectionState(res.state);
      setCreditBalance(res.creditBalanceAfter);
      setPendingUnlockBreed(null);
      setJustUnlockedId(targetId);

      const localized = getLocalizedBreed(pendingUnlockBreed, locale);
      setToastMsg(`${localized.name} · ${catalogUi.unlockedBadge}`);

      if (res.newlyEarnedBadges.length > 0) {
        // Show celebration modal for the highest newly earned badge
        const latestBadge = res.newlyEarnedBadges[res.newlyEarnedBadges.length - 1];
        setCelebrationBadgeId(latestBadge.badgeId);
      }
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : copy.confirmModal.insufficientTitle);
    } finally {
      setUnlockingId(null);
    }
  };

  const creditChip = (
    <button
      type="button"
      onClick={() => setCreditsModalOpen(true)}
      className="min-h-[36px] px-3 py-1 rounded-full inline-flex items-center gap-1.5 text-xs font-extrabold cursor-pointer border border-white/25 hover:bg-white/15 active:scale-[0.97] transition-all tabular-nums"
      style={{ backgroundColor: "rgba(255,255,255,0.14)", color: palette.headerText }}
      aria-label={copy.getCreditsCta}
    >
      <Coins size={14} color="#F4C542" />
      <span>{creditBalance}</span>
      <Plus size={12} />
    </button>
  );

  return (
    <div className="flex flex-col min-h-full">
      <AppHeader title={copy.title} leftAction="back" rightSlot={creditChip} />

      <ScreenContainer>
        {/* Toast Confirmation */}
        {toastMsg ? (
          <div
            className="animate-flock-rise rounded-2xl border px-4 py-2.5 text-xs font-extrabold flex items-center gap-2"
            style={{
              backgroundColor: palette.accentSoft,
              borderColor: palette.success,
              color: palette.success,
            }}
          >
            <Check size={15} />
            <span>{toastMsg}</span>
          </div>
        ) : null}

        {/* Collection Hero Progress Header */}
        <Card variant="hero" className="p-5 flex flex-col gap-4 relative overflow-hidden">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs font-bold opacity-90">
                <Sparkles size={14} />
                <span>{catalogUi.progressLabel}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-1">
                {copy.title}
              </h2>
              <p className="text-xs sm:text-sm opacity-90 leading-relaxed mt-1">
                {copy.inviteText}
              </p>
            </div>

            <div
              className="px-3.5 py-2 rounded-2xl text-right shrink-0 border border-white/20"
              style={{ backgroundColor: "rgba(250, 248, 244, 0.14)" }}
            >
              <div className="text-2xl sm:text-3xl font-extrabold tabular-nums leading-none">
                {progress.unlockedCount}/{progress.totalCount}
              </div>
              <div className="text-[11px] font-bold opacity-85 mt-1 tabular-nums">
                {progress.percent}%
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="flex flex-col gap-2">
            <div
              className="w-full h-3 rounded-full overflow-hidden"
              style={{ backgroundColor: "rgba(250, 248, 244, 0.2)" }}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progress.percent}%`,
                  backgroundColor: "#F4C542",
                }}
              />
            </div>

            {/* Unlocked / Pending / Credits Counters */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-4 text-xs font-bold tabular-nums">
                <span>
                  {copy.unlockedLabel}: {progress.unlockedCount}
                </span>
                <span className="opacity-85">
                  {copy.pendingLabel}: {progress.pendingCount}
                </span>
              </div>

              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold tabular-nums">
                <Coins size={14} color="#F4C542" />
                <span>
                  {creditBalance} {creditBalance === 1 ? copy.creditsUnitSingular : copy.creditsUnit}
                </span>
              </div>
            </div>

            <div className="text-[11px] font-semibold opacity-85">
              {copy.collectionPricingHint(
                COLLECTION_CONFIG.unlockCostCredits,
                AD_CONFIG.rewardCreditsAmount
              )}
            </div>

            {/* Voluntary Rewarded Ad CTA + Credits Ledger History Button */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCreditsModalOpen(true)}
                className="flex-1 min-w-0 min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-2 text-center leading-snug shadow-sm active:scale-[0.98] transition-transform"
                style={{ backgroundColor: "#FAF8F4", color: "#1B4D3E" }}
              >
                <PlayCircle size={15} color="#1B4D3E" className="shrink-0" />
                <span className="break-words">{copy.watchAdInlineCta(AD_CONFIG.rewardCreditsAmount)}</span>
              </button>

              <button
                type="button"
                onClick={() => setHistoryModalOpen(true)}
                className="min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0 border border-white/25 hover:bg-white/15 active:scale-[0.98] transition-all"
                style={{ backgroundColor: "rgba(250, 248, 244, 0.14)", color: "#FAF8F4" }}
                aria-label={copy.historyCta}
              >
                <History size={14} className="shrink-0" />
                <span>{copy.historyCta}</span>
              </button>
            </div>
          </div>
        </Card>

        {/* Milestone Badges Row (10 / 25 / 50) */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 px-0.5">
            <Award size={16} color={palette.primaryMid} />
            <h3 className="text-sm font-extrabold tracking-tight" style={{ color: palette.text }}>
              {copy.badgesSectionTitle}
            </h3>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
            {COLLECTION_CONFIG.badgeMilestones.map((milestone) => {
              const earnedRecord = collectionState.badges[milestone.id];
              const isEarned = Boolean(earnedRecord);
              const badgeText = copy.badges[milestone.id];
              return (
                <Card
                  key={milestone.id}
                  className="p-2.5 sm:p-3 flex flex-col items-center text-center gap-1.5 min-w-0 overflow-hidden"
                  style={
                    isEarned
                      ? {
                          backgroundColor: palette.goldSoft,
                          borderColor: palette.gold,
                        }
                      : undefined
                  }
                >
                  <CollectionBadgeArt badgeId={milestone.id} earned={isEarned} size={68} />
                  <div
                    className="text-[11px] sm:text-xs font-extrabold leading-tight break-words w-full"
                    style={{ color: palette.text }}
                  >
                    {badgeText.name}
                  </div>
                  <div
                    className="text-[10px] sm:text-[11px] font-semibold tabular-nums leading-tight break-words w-full"
                    style={{ color: isEarned ? palette.primary : palette.textMuted }}
                  >
                    {isEarned ? copy.badgeEarnedHint : badgeText.thresholdText}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>

        <FlockBrandDivider />

        {/* Search & Filters */}
        <div className="flex flex-col gap-2.5">
          {/* Search Input */}
          <div
            className="rounded-2xl border px-3.5 py-2.5 flex items-center gap-2.5"
            style={{ backgroundColor: palette.surface, borderColor: palette.border }}
          >
            <Search size={17} color={palette.textMuted} className="shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={catalogUi.searchPlaceholder}
              className="w-full text-sm bg-transparent outline-none"
              style={{ color: palette.text }}
            />
          </div>

          {/* Status Filter Buttons */}
          <div className="grid grid-cols-3 gap-2">
            {(["all", "unlocked", "pending"] as StatusFilter[]).map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className="min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? palette.primary : palette.surface,
                    borderColor: active ? palette.primary : palette.border,
                    color: active ? palette.onPrimary : palette.textSecondary,
                  }}
                >
                  {catalogUi.filters[status]}
                </button>
              );
            })}
          </div>

          {/* Category Horizontal Scrollable Buttons */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {(["all", ...CHICKEN_COLLECTION_META.categories] as CategoryFilter[]).map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? palette.primarySoft : palette.surface,
                    borderColor: active ? palette.primaryMid : palette.border,
                    color: active ? palette.primary : palette.textSecondary,
                  }}
                >
                  {catalogUi.categories[cat]}
                </button>
              );
            })}
          </div>
        </div>

        {/* 50-Breed Responsive Grid */}
        {!loaded ? null : filteredBreeds.length === 0 ? (
          <Card variant="muted" className="p-6 text-center">
            <p className="text-sm font-semibold" style={{ color: palette.textSecondary }}>
              {catalogUi.emptyState}
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {filteredBreeds.map((breed) => {
              const isUnlocked = Boolean(collectionState.unlocked[breed.id]);
              const isJustUnlocked = justUnlockedId === breed.id;
              const localized = getLocalizedBreed(breed, locale);
              const categoryLabel = catalogUi.categories[breed.category] ?? breed.category;
              const illustrationSrc = getBreedIllustrationUrl(breed);

              return (
                <button
                  key={breed.id}
                  type="button"
                  onClick={() => {
                    if (isUnlocked) {
                      setSelectedUnlockedBreed(breed);
                    } else {
                      setUnlockError(null);
                      setPendingUnlockBreed(breed);
                    }
                  }}
                  className={`min-w-0 text-left cursor-pointer active:scale-[0.98] transition-transform ${
                    isJustUnlocked ? "animate-flock-pop" : ""
                  }`}
                >
                  <Card
                    className="h-full p-3 flex flex-col justify-between gap-2.5 transition-all overflow-hidden"
                    style={
                      isJustUnlocked
                        ? {
                            borderColor: palette.primaryMid,
                            backgroundColor: palette.primarySoft,
                          }
                        : undefined
                    }
                  >
                    {/* Illustration Frame */}
                    <div
                      className="relative w-full aspect-square rounded-2xl flex items-center justify-center overflow-hidden p-2 border"
                      style={{
                        backgroundColor:
                          resolvedScheme === "dark"
                            ? isUnlocked
                              ? "#1E2D26"
                              : "#161E1A"
                            : isUnlocked
                              ? "#FAF8F4"
                              : "#EFECE4",
                        borderColor: isUnlocked ? palette.crestBorder : palette.border,
                      }}
                    >
                      <img
                        src={illustrationSrc}
                        alt={isUnlocked ? localized.name : copy.unknownBreedTitle}
                        loading="lazy"
                        className="w-full h-full object-contain select-none pointer-events-none transition-all duration-300"
                        style={
                          isUnlocked
                            ? undefined
                            : {
                                filter:
                                  resolvedScheme === "dark"
                                    ? "brightness(0) invert(1) opacity(0.24)"
                                    : "brightness(0) opacity(0.26)",
                              }
                        }
                      />

                      {!isUnlocked ? (
                        <span
                          className="absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center border shadow-xs"
                          style={{
                            backgroundColor: palette.surface,
                            borderColor: palette.border,
                            color: palette.text,
                          }}
                          aria-hidden="true"
                        >
                          <Lock size={13} />
                        </span>
                      ) : null}
                    </div>

                    {/* Card Text Content (clean, zero pill badges) */}
                    {isUnlocked ? (
                      <div className="min-w-0 flex flex-col gap-0.5">
                        <div
                          className="text-sm font-extrabold leading-tight truncate"
                          style={{ color: palette.text }}
                        >
                          {localized.name}
                        </div>
                        <div
                          className="text-[11px] font-medium truncate"
                          style={{ color: palette.textSecondary }}
                        >
                          {localized.origin}
                        </div>
                        <div
                          className="text-[11px] font-bold truncate mt-0.5"
                          style={{ color: palette.primaryMid }}
                        >
                          {categoryLabel}
                        </div>
                      </div>
                    ) : (
                      <div className="min-w-0 flex flex-col gap-0.5">
                        <div
                          className="text-sm font-extrabold leading-tight truncate"
                          style={{ color: palette.textSecondary }}
                        >
                          {copy.unknownBreedTitle}
                        </div>
                        <div
                          className="text-[11px] font-medium truncate"
                          style={{ color: palette.textMuted }}
                        >
                          {categoryLabel}
                        </div>
                        <div
                          className="inline-flex items-center gap-1 text-[11px] font-extrabold mt-0.5 tabular-nums"
                          style={{ color: palette.gold }}
                        >
                          <Coins size={12} />
                          <span>{copy.unlockTapCta(COLLECTION_CONFIG.unlockCostCredits)}</span>
                        </div>
                      </div>
                    )}
                  </Card>
                </button>
              );
            })}
          </div>
        )}
      </ScreenContainer>

      {/* Modals */}
      <BreedDetailModal
        breed={selectedUnlockedBreed}
        unlockedAt={
          selectedUnlockedBreed ? collectionState.unlocked[selectedUnlockedBreed.id]?.unlockedAt : undefined
        }
        onClose={() => setSelectedUnlockedBreed(null)}
      />

      <UnlockConfirmModal
        breed={pendingUnlockBreed}
        balance={creditBalance}
        submitting={unlockingId !== null}
        errorMessage={unlockError}
        onConfirm={handleConfirmUnlock}
        onOpenGetCredits={() => {
          setPendingUnlockBreed(null);
          setCreditsModalOpen(true);
        }}
        onClose={() => {
          setPendingUnlockBreed(null);
          setUnlockError(null);
        }}
      />

      <EarnCreditsModal
        visible={creditsModalOpen}
        balance={creditBalance}
        onCreditsUpdated={(newBal, granted) => {
          setCreditBalance(newBal);
          if (granted > 0) {
            setToastMsg(copy.creditsModal.rewardSuccessToast(granted));
          }
        }}
        onOpenHistory={() => setHistoryModalOpen(true)}
        onClose={() => setCreditsModalOpen(false)}
      />

      <CreditHistoryModal
        visible={historyModalOpen}
        balance={creditBalance}
        transactions={creditTransactions}
        onClose={() => setHistoryModalOpen(false)}
      />

      <BadgeCelebrationModal
        badgeId={celebrationBadgeId}
        onClose={() => setCelebrationBadgeId(null)}
      />
    </div>
  );
}
