import { BellRing, CheckCircle2, ChevronRight, Clock, Coins, X } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { HenMiniSilhouette } from "../brand/FlockArtwork";
import {
  collectionRepository,
  type CollectionState,
} from "../../core/collection/collectionRepository";
import {
  dismissCollectionReminder,
  evaluateCollectionReminder,
} from "../../core/collection/weeklyChallenge";
import { creditsRepository } from "../../core/credits/creditsRepository";
import { useAppRouter } from "../../core/navigation/RouterContext";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { getCollectionCopy } from "../../i18n/collectionCopy";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";

/**
 * Compact, mandatory Weekly Collection Challenge card («Reto semanal»).
 * Reads real collection unlock timestamps + credit balance, shows Mon/Wed/Fri/Sun
 * in-app reminders until a new hen is unlocked during the current local week.
 */
export function WeeklyChallengeCard() {
  const { palette, resolvedScheme } = useFlockTheme();
  const { locale } = useTranslation();
  const { navigate } = useAppRouter();
  const { settings, updateSettings } = useFlockApp();
  const copy = getCollectionCopy(locale);

  const [collectionState, setCollectionState] = useState<CollectionState>({
    version: 1,
    unlocked: {},
    badges: {},
  });
  const [creditBalance, setCreditBalance] = useState<number>(0);
  const [tickNow, setTickNow] = useState<number>(() => Date.now());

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
    const timer = setInterval(() => setTickNow(Date.now()), 60_000);
    return () => {
      unsubCol();
      unsubCred();
      clearInterval(timer);
    };
  }, [syncData]);

  const evaluation = useMemo(
    () =>
      evaluateCollectionReminder(
        settings.collectionReminder,
        collectionState,
        creditBalance,
        new Date(tickNow)
      ),
    [settings.collectionReminder, collectionState, creditBalance, tickNow]
  );

  const { challenge } = evaluation;
  const isDark = resolvedScheme === "dark";

  const cardBg = isDark ? "#13261E" : "#FAF8F4";
  const cardBorder = challenge.isCompleted
    ? "#42B883"
    : isDark
      ? "#2A5442"
      : "#D3E2D8";
  const titleColor = isDark ? "#FAF8F4" : "#1B4D3E";
  const mutedColor = isDark ? "#C6D9CF" : "#355E50";
  const trackBg = isDark ? "rgba(250, 248, 244, 0.14)" : "rgba(27, 77, 62, 0.12)";
  const reminderBg = isDark ? "#1B3B2E" : "#EDF6F1";
  const reminderBorder = isDark ? "#357559" : "#BCE0CB";

  const progressPercent =
    challenge.unlockCostCredits > 0
      ? Math.round((challenge.creditsTowardsNext / challenge.unlockCostCredits) * 100)
      : 0;

  const remainingText = challenge.week.isLastDay
    ? copy.weeklyChallenge.lastDayHoursRemaining(Math.max(1, challenge.week.remainingHours))
    : copy.weeklyChallenge.daysRemaining(Math.max(1, challenge.week.remainingDays));

  const handleDismissReminder = async () => {
    await updateSettings({
      collectionReminder: dismissCollectionReminder(
        settings.collectionReminder,
        new Date()
      ),
    });
  };

  if (challenge.isCompleted || challenge.allBreedsUnlocked) {
    return (
      <section
        aria-label={copy.weeklyChallenge.title}
        data-mandatory-section="weekly_challenge"
        className="rounded-2xl border p-3.5 sm:p-4 flex flex-col gap-2.5 shadow-sm transition-colors"
        style={{
          backgroundColor: cardBg,
          borderColor: cardBorder,
        }}
      >
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: isDark ? "#1B3B2E" : "#E6F4EC" }}
            >
              <CheckCircle2 size={18} color="#42B883" />
            </div>
            <div className="min-w-0">
              <div
                className="text-xs font-extrabold uppercase tracking-wide leading-tight"
                style={{ color: "#42B883" }}
              >
                {copy.weeklyChallenge.title}
              </div>
              <p
                className="text-xs sm:text-sm font-bold leading-snug mt-0.5 break-words"
                style={{ color: titleColor }}
              >
                {challenge.allBreedsUnlocked && !challenge.isCompleted
                  ? copy.weeklyChallenge.allUnlockedMessage
                  : copy.weeklyChallenge.completedMessage}
              </p>
            </div>
          </div>
          <HenMiniSilhouette size={22} color="#42B883" />
        </div>

        <button
          type="button"
          onClick={() => navigate("/collection")}
          className="self-start min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 active:scale-[0.98] transition-transform"
          style={{
            backgroundColor: isDark ? "#1B4D3E" : "#EDF6F1",
            color: isDark ? "#FAF8F4" : "#1B4D3E",
            border: `1px solid ${isDark ? "#42B883" : "#B8DCC7"}`,
          }}
        >
          <span>{copy.weeklyChallenge.cta}</span>
          <ChevronRight size={14} className="shrink-0" />
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label={copy.weeklyChallenge.title}
      data-mandatory-section="weekly_challenge"
      className="rounded-2xl border p-3.5 sm:p-4 flex flex-col gap-2.5 shadow-sm transition-colors"
      style={{
        backgroundColor: cardBg,
        borderColor: cardBorder,
      }}
    >
      {/* Header Row: Hen Icon + Title + Time Remaining */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: isDark ? "#1B352A" : "#EDF6F1" }}
          >
            <HenMiniSilhouette size={20} color={titleColor} />
          </div>
          <div className="min-w-0">
            <h3
              className="text-xs sm:text-sm font-extrabold uppercase tracking-wide leading-tight"
              style={{ color: titleColor }}
            >
              {copy.weeklyChallenge.title}
            </h3>
            <div className="text-xs font-semibold leading-tight" style={{ color: mutedColor }}>
              {copy.weeklyChallenge.subtitle}
            </div>
          </div>
        </div>

        <div
          className="inline-flex items-center gap-1 text-[11px] font-bold tabular-nums shrink-0"
          style={{ color: mutedColor }}
        >
          <Clock size={12} color="#42B883" className="shrink-0" />
          <span>{remainingText}</span>
        </div>
      </div>

      {/* Progress Row + Credits Summary */}
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs font-extrabold tabular-nums">
          <span style={{ color: titleColor }}>
            {copy.weeklyChallenge.creditsProgress(
              challenge.creditsTowardsNext,
              challenge.unlockCostCredits
            )}
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold" style={{ color: mutedColor }}>
            <Coins size={12} color="#D99B1C" className="shrink-0" />
            <span>{copy.weeklyChallenge.creditsAvailable(challenge.creditBalance)}</span>
          </span>
        </div>

        <div
          className="w-full h-2.5 rounded-full overflow-hidden"
          style={{ backgroundColor: trackBg }}
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${progressPercent}%`,
              backgroundColor: "#42B883",
            }}
          />
        </div>

        <div className="text-[11px] font-semibold leading-snug" style={{ color: mutedColor }}>
          {challenge.creditsMissing > 0
            ? copy.weeklyChallenge.creditsMissing(challenge.creditsMissing)
            : copy.weeklyChallenge.readyToUnlockHint}
        </div>
      </div>

      {/* Active Automatic Reminder Message (Mon / Wed / Fri / Sun until unlocked) */}
      {evaluation.shouldShowInApp && evaluation.slot ? (
        <div
          role="status"
          className="rounded-xl border px-3 py-2 flex items-start justify-between gap-2"
          style={{
            backgroundColor: reminderBg,
            borderColor: reminderBorder,
          }}
        >
          <div className="flex items-start gap-2 min-w-0">
            <BellRing size={14} color="#42B883" className="shrink-0 mt-0.5" />
            <p className="text-xs font-bold leading-snug break-words" style={{ color: titleColor }}>
              {copy.collectionReminders.messages[evaluation.slot]}
            </p>
          </div>
          <button
            type="button"
            onClick={handleDismissReminder}
            aria-label={copy.weeklyChallenge.dismissReminderLabel}
            className="p-1 rounded-lg cursor-pointer shrink-0 opacity-75 hover:opacity-100"
            style={{ color: mutedColor }}
          >
            <X size={13} />
          </button>
        </div>
      ) : null}

      {/* Compact CTA */}
      <button
        type="button"
        onClick={() => navigate("/collection")}
        className="w-full min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
        style={{
          backgroundColor: palette.primary,
          color: palette.onPrimary,
        }}
      >
        <span>{copy.weeklyChallenge.cta}</span>
        <ChevronRight size={15} className="shrink-0" />
      </button>
    </section>
  );
}
