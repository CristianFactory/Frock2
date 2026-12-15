import { Coins, History, PlayCircle } from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AD_CONFIG } from "../../core/ads/adConfig";
import {
  rewardedAdService,
  type RewardedAdSession,
} from "../../core/ads/rewardedAdService";
import { getCollectionCopy } from "../../i18n/collectionCopy";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { ModalSheet } from "../ui/ModalSheet";
import { AdMobDemoOverlay } from "./AdMobDemoOverlay";

export function EarnCreditsModal({
  visible,
  balance,
  onCreditsUpdated,
  onOpenHistory,
  onClose,
}: {
  visible: boolean;
  balance: number;
  onCreditsUpdated: (newBalance: number, grantedCredits: number) => void;
  onOpenHistory?: () => void;
  onClose: () => void;
}) {
  const { palette } = useFlockTheme();
  const { locale } = useTranslation();
  const copy = getCollectionCopy(locale);

  const [session, setSession] = useState<RewardedAdSession | null>(null);
  const [phase, setPhase] = useState<
    "ready" | "demo_playing" | "demo_completed" | "native_pending"
  >("ready");
  const [feedback, setFeedback] = useState<{
    kind: "success" | "warning" | "error";
    text: string;
  } | null>(null);

  const sessionRef = useRef<RewardedAdSession | null>(null);
  const completedSessionRef = useRef<string | null>(null);
  const onCreditsUpdatedRef = useRef(onCreditsUpdated);
  onCreditsUpdatedRef.current = onCreditsUpdated;

  // Cleanup any unfinished session if the modal closes or unmounts; preload when opening
  useEffect(() => {
    if (visible) {
      void rewardedAdService.preloadRewardedAd(AD_CONFIG.defaultPlacement);
      return;
    }
    const pending = sessionRef.current;
    if (pending && completedSessionRef.current !== pending.sessionId) {
      void rewardedAdService.completeSession(pending.sessionId, "dismissed_early");
    }
    sessionRef.current = null;
    completedSessionRef.current = null;
    setSession(null);
    setPhase("ready");
    setFeedback(null);
  }, [visible]);

  useEffect(() => {
    return () => {
      const pending = sessionRef.current;
      if (pending && completedSessionRef.current !== pending.sessionId) {
        void rewardedAdService.completeSession(pending.sessionId, "dismissed_early");
      }
    };
  }, []);

  const handleStartRewarded = async () => {
    if (phase !== "ready") return;
    setFeedback(null);

    const start = rewardedAdService.beginSession(Date.now(), AD_CONFIG.defaultPlacement);
    if (!start.ok) {
      if (start.reason === "cooldown") {
        const secs = Math.max(1, Math.ceil(start.cooldownRemainingMs / 1000));
        setFeedback({ kind: "warning", text: copy.creditsModal.cooldownMsg(secs) });
      } else {
        setFeedback({ kind: "warning", text: copy.creditsModal.loadingAdCta });
      }
      return;
    }

    const activeSession = start.session;
    sessionRef.current = activeSession;
    setSession(activeSession);

    if (activeSession.mode === "native_android") {
      setPhase("native_pending");
      const res = await rewardedAdService.executeNativeSession(activeSession);
      sessionRef.current = null;
      setSession(null);
      setPhase("ready");
      if (res.outcome === "earned_reward" && res.creditsGranted > 0) {
        onCreditsUpdatedRef.current(res.newBalance, res.creditsGranted);
        setFeedback({
          kind: "success",
          text: copy.creditsModal.rewardSuccessToast(res.creditsGranted),
        });
      } else if (res.outcome === "dismissed_early") {
        setFeedback({ kind: "warning", text: copy.creditsModal.dismissedEarlyMsg });
      } else {
        setFeedback({ kind: "error", text: copy.creditsModal.noFillMsg });
      }
      return;
    }

    // Launch fullscreen AdMob Demo Rewarded Ad player in web/PWA mode
    rewardedAdService.markShowing(activeSession.sessionId);
    setPhase("demo_playing");
  };

  const handleDemoRewardEarned = useCallback(async () => {
    const active = sessionRef.current;
    if (!active || completedSessionRef.current === active.sessionId) return;
    completedSessionRef.current = active.sessionId;

    const res = await rewardedAdService.completeSession(active.sessionId, "earned_reward");
    sessionRef.current = null;
    setPhase("demo_completed");

    if (res.outcome === "earned_reward" && res.creditsGranted > 0) {
      onCreditsUpdatedRef.current(res.newBalance, res.creditsGranted);
      setFeedback({
        kind: "success",
        text: copy.creditsModal.rewardSuccessToast(res.creditsGranted),
      });
    }
  }, [copy.creditsModal]);

  const handleDemoDismissEarly = useCallback(async () => {
    const active = sessionRef.current;
    if (active && completedSessionRef.current !== active.sessionId) {
      await rewardedAdService.completeSession(active.sessionId, "dismissed_early");
    }
    sessionRef.current = null;
    completedSessionRef.current = null;
    setSession(null);
    setPhase("ready");
    setFeedback({ kind: "warning", text: copy.creditsModal.dismissedEarlyMsg });
  }, [copy.creditsModal.dismissedEarlyMsg]);

  const handleDemoCloseCompleted = useCallback(() => {
    sessionRef.current = null;
    setSession(null);
    setPhase("ready");
  }, []);

  const mode = rewardedAdService.getMode();
  const isDemoVisible =
    visible && Boolean(session) && (phase === "demo_playing" || phase === "demo_completed");

  return (
    <>
      <ModalSheet
        visible={visible}
        title={copy.creditsModal.title}
        onClose={onClose}
        footer={
          <div className="flex items-center justify-between gap-2 w-full">
            {onOpenHistory ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenHistory();
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                style={{
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  color: palette.text,
                }}
              >
                <History size={14} />
                <span>{copy.historyCta}</span>
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: palette.surfaceMuted,
                color: palette.text,
              }}
            >
              {copy.creditsModal.closeCta}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3.5 py-1">
          <p className="text-xs leading-relaxed" style={{ color: palette.textSecondary }}>
            {copy.creditsModal.subtitle}
          </p>

          {/* Current Balance Card */}
          <div
            className="rounded-2xl border p-3.5 flex items-center justify-between"
            style={{ backgroundColor: palette.primarySoft, borderColor: palette.crestBorder }}
          >
            <span className="text-xs font-bold" style={{ color: palette.primary }}>
              {copy.creditsModal.currentBalanceLabel}
            </span>
            <span
              className="inline-flex items-center gap-1.5 text-lg font-extrabold tabular-nums"
              style={{ color: palette.primary }}
            >
              <Coins size={18} color={palette.gold} />
              <span>{balance}</span>
            </span>
          </div>

          {/* Rewarded Ad Action Card */}
          <div
            className="rounded-2xl border p-4 flex flex-col gap-3"
            style={{ backgroundColor: palette.surface, borderColor: palette.border }}
          >
            <div className="flex items-start gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: palette.goldSoft }}
              >
                <PlayCircle size={20} color={palette.gold} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-extrabold" style={{ color: palette.text }}>
                  {copy.creditsModal.howItWorksTitle}
                </div>
                <p className="text-xs leading-relaxed mt-1" style={{ color: palette.textSecondary }}>
                  {copy.creditsModal.howItWorksBody(AD_CONFIG.rewardCreditsAmount)}
                </p>
              </div>
            </div>

            {mode === "web_preview" ? (
              <div
                className="rounded-xl border px-3 py-2.5 text-[11px] leading-relaxed"
                style={{
                  backgroundColor: palette.surfaceWarm,
                  borderColor: palette.border,
                  color: palette.textSecondary,
                }}
              >
                <span className="font-bold" style={{ color: palette.text }}>
                  {copy.creditsModal.previewBannerTitle}:{" "}
                </span>
                {copy.creditsModal.previewBannerBody}
              </div>
            ) : null}

            <button
              type="button"
              disabled={phase !== "ready"}
              onClick={handleStartRewarded}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 active:scale-[0.98] transition-transform"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              <PlayCircle size={17} />
              <span>
                {phase === "native_pending"
                  ? copy.creditsModal.loadingAdCta
                  : copy.creditsModal.watchRewardedCta(AD_CONFIG.rewardCreditsAmount)}
              </span>
            </button>

            <p className="text-[11px] leading-relaxed" style={{ color: palette.textMuted }}>
              {copy.creditsModal.termsNote}
            </p>
          </div>

          {feedback ? (
            <div
              className="rounded-xl border px-3 py-2.5 text-xs font-bold"
              style={{
                backgroundColor:
                  feedback.kind === "success"
                    ? palette.accentSoft
                    : feedback.kind === "warning"
                      ? palette.warningSoft
                      : palette.dangerSoft,
                borderColor:
                  feedback.kind === "success"
                    ? palette.success
                    : feedback.kind === "warning"
                      ? palette.warning
                      : palette.danger,
                color:
                  feedback.kind === "success"
                    ? palette.success
                    : feedback.kind === "warning"
                      ? palette.text
                      : palette.danger,
              }}
            >
              {feedback.text}
            </div>
          ) : null}
        </div>
      </ModalSheet>

      <AdMobDemoOverlay
        visible={isDemoVisible}
        adUnitId={session?.adUnitId ?? AD_CONFIG.androidTestRewardedUnitId}
        rewardAmount={session?.rewardAmount ?? AD_CONFIG.rewardCreditsAmount}
        onRewardEarned={handleDemoRewardEarned}
        onDismissEarly={handleDemoDismissEarly}
        onCloseCompleted={handleDemoCloseCompleted}
      />
    </>
  );
}
