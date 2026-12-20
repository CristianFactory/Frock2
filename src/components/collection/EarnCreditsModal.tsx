import { Coins, History, Loader2, PlayCircle, RefreshCw, ShieldCheck, Smartphone, WifiOff } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { AD_CONFIG } from "../../core/ads/adConfig";
import {
  rewardedAdService,
  type RewardedAdCompletionResult,
} from "../../core/ads/rewardedAdService";
import { getCollectionCopy, type CollectionCopyPack } from "../../i18n/collectionCopy";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { ModalSheet } from "../ui/ModalSheet";

export interface EarnCreditsFeedback {
  kind: "success" | "warning" | "error" | "info";
  title?: string;
  text: string;
  detail?: string;
  canRetry?: boolean;
  canReviewPrivacy?: boolean;
}

export function mapRewardedCompletionToFeedback(
  res: RewardedAdCompletionResult,
  copy: CollectionCopyPack
): EarnCreditsFeedback {
  if (res.outcome === "earned_reward" && res.creditsGranted > 0) {
    return {
      kind: "success",
      title: copy.creditsModal.rewardReceivedTitle,
      text: copy.creditsModal.rewardSuccessToast(res.creditsGranted),
      canRetry: false,
      canReviewPrivacy: false,
    };
  }
  if (res.outcome === "dismissed_early") {
    return {
      kind: "warning",
      text: copy.creditsModal.dismissedEarlyMsg,
      canRetry: true,
      canReviewPrivacy: false,
    };
  }
  if (res.reasonCode === "offline") {
    return {
      kind: "warning",
      text: copy.creditsModal.offlineMsg,
      canRetry: true,
      canReviewPrivacy: false,
    };
  }
  if (res.reasonCode === "consent_required") {
    const detail =
      res.errorMessage && res.errorMessage !== "Ad consent not obtained"
        ? res.errorMessage
        : undefined;
    return {
      kind: "warning",
      text: copy.creditsModal.consentRequiredMsg,
      detail,
      canRetry: false,
      canReviewPrivacy: true,
    };
  }
  if (res.reasonCode === "pwa_unsupported") {
    return {
      kind: "info",
      text: copy.creditsModal.previewBannerBody,
      canRetry: false,
      canReviewPrivacy: false,
    };
  }
  if (res.outcome === "no_fill" || res.outcome === "cooldown") {
    return {
      kind: "error",
      text: copy.creditsModal.noFillMsg,
      canRetry: true,
      canReviewPrivacy: false,
    };
  }
  return {
    kind: "error",
    text: copy.creditsModal.loadErrorMsg,
    canRetry: true,
    canReviewPrivacy: false,
  };
}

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

  const [phase, setPhase] = useState<"ready" | "loading" | "showing">("ready");
  const [adReady, setAdReady] = useState<boolean>(false);
  const [preloadingOnOpen, setPreloadingOnOpen] = useState<boolean>(false);
  const [reviewingPrivacy, setReviewingPrivacy] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<EarnCreditsFeedback | null>(null);

  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const onCreditsUpdatedRef = useRef(onCreditsUpdated);
  onCreditsUpdatedRef.current = onCreditsUpdated;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const mode = rewardedAdService.getMode();

  useEffect(() => {
    if (!visible) return;
    return rewardedAdService.subscribeStatus((status) => {
      if (!mountedRef.current || !inFlightRef.current) return;
      if (status === "showing") {
        setPhase("showing");
      } else if (status === "loading") {
        setPhase("loading");
      }
    });
  }, [visible]);

  useEffect(() => {
    if (!visible) {
      inFlightRef.current = false;
      setPhase("ready");
      setPreloadingOnOpen(false);
      setFeedback(null);
      return;
    }

    if (mode !== "native_android") {
      setAdReady(false);
      setPreloadingOnOpen(false);
      return;
    }

    setAdReady(rewardedAdService.isAdPreloaded());
    if (!rewardedAdService.isAdPreloaded()) {
      setPreloadingOnOpen(true);
      void rewardedAdService
        .preloadRewardedAd(AD_CONFIG.defaultPlacement)
        .then((loaded) => {
          if (mountedRef.current) {
            setAdReady(loaded);
            setPreloadingOnOpen(false);
          }
        })
        .catch(() => {
          if (mountedRef.current) {
            setAdReady(false);
            setPreloadingOnOpen(false);
          }
        });
    }
  }, [visible, mode]);

  const applyAdCompletion = (res: RewardedAdCompletionResult) => {
    if (!mountedRef.current) return;

    if (res.outcome === "earned_reward" && res.creditsGranted > 0) {
      onCreditsUpdatedRef.current(res.newBalance, res.creditsGranted);
    }

    setFeedback(mapRewardedCompletionToFeedback(res, copy));
    setAdReady(rewardedAdService.isAdPreloaded());
  };

  const handleStartRewarded = async () => {
    // Synchronous double-tap & concurrency guard
    if (inFlightRef.current || phase !== "ready" || rewardedAdService.isBusy()) {
      return;
    }

    setFeedback(null);

    // PWA / Browser fallback: never fail, explain Android availability, keep collection & balance intact
    if (mode !== "native_android") {
      setFeedback({
        kind: "info",
        text: copy.creditsModal.previewBannerBody,
      });
      return;
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setFeedback({
        kind: "warning",
        text: copy.creditsModal.offlineMsg,
        canRetry: true,
      });
      return;
    }

    inFlightRef.current = true;
    const start = rewardedAdService.beginSession(Date.now(), AD_CONFIG.defaultPlacement);
    if (!start.ok) {
      inFlightRef.current = false;
      if (start.reason === "cooldown") {
        const seconds = Math.max(1, Math.ceil(start.cooldownRemainingMs / 1000));
        setFeedback({
          kind: "error",
          text: copy.creditsModal.cooldownMsg(seconds),
          canRetry: true,
        });
      }
      return;
    }

    setPhase("loading");

    try {
      const res = await rewardedAdService.executeNativeSession(start.session);
      applyAdCompletion(res);
    } catch {
      if (mountedRef.current) {
        setFeedback({
          kind: "error",
          text: copy.creditsModal.loadErrorMsg,
          canRetry: true,
        });
      }
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) {
        setPhase("ready");
      }
    }
  };

  const handleReviewPrivacy = async () => {
    if (reviewingPrivacy) return;
    setReviewingPrivacy(true);
    try {
      const currentConsent = rewardedAdService.getConsentSummary();
      let opened = false;
      if (currentConsent?.privacyOptionsRequirementStatus === "REQUIRED") {
        opened = await rewardedAdService.openPrivacyOptionsForm();
      }
      if (!opened) {
        await rewardedAdService.ensureConsentGathered({ forceRefresh: true });
      }
      const consent = rewardedAdService.getConsentSummary();
      if (consent?.canRequestAds && mountedRef.current) {
        setFeedback(null);
        void rewardedAdService.preloadRewardedAd(AD_CONFIG.defaultPlacement).then((loaded) => {
          if (mountedRef.current) setAdReady(loaded);
        });
        return;
      }
      if (mountedRef.current) {
        const lastError = rewardedAdService.getLastConsentError();
        const detail =
          lastError ||
          (consent
            ? `UMP: ${consent.status}${consent.isConsentFormAvailable === false ? " · form unavailable" : ""}`
            : undefined);
        setFeedback({
          kind: "warning",
          text: copy.creditsModal.consentRequiredMsg,
          detail,
          canRetry: false,
          canReviewPrivacy: true,
        });
      }
    } finally {
      if (mountedRef.current) {
        setReviewingPrivacy(false);
      }
    }
  };

  const isBusy = phase !== "ready";
  const isOffline =
    typeof navigator !== "undefined" && typeof navigator.onLine === "boolean" && !navigator.onLine;

  return (
    <ModalSheet
      visible={visible}
      title={copy.creditsModal.title}
      onClose={isBusy ? () => {} : onClose}
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          {onOpenHistory ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                onClose();
                onOpenHistory();
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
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
            disabled={isBusy}
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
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

        {/* Rewarded Video Ad Action Card */}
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
              className="rounded-xl border px-3 py-2.5 text-[11px] leading-relaxed flex items-start gap-2"
              style={{
                backgroundColor: palette.surfaceWarm,
                borderColor: palette.border,
                color: palette.textSecondary,
              }}
            >
              <Smartphone size={15} color={palette.primaryMid} className="shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="font-bold" style={{ color: palette.text }}>
                  {copy.creditsModal.previewBannerTitle}
                </div>
                <div className="mt-0.5">{copy.creditsModal.previewBannerBody}</div>
              </div>
            </div>
          ) : null}

          {mode === "native_android" && isOffline ? (
            <div
              className="rounded-xl border px-3 py-2 text-[11px] font-semibold flex items-center gap-2"
              style={{
                backgroundColor: palette.warningSoft,
                borderColor: palette.warning,
                color: palette.text,
              }}
            >
              <WifiOff size={14} color={palette.warning} className="shrink-0" />
              <span>{copy.creditsModal.offlineMsg}</span>
            </div>
          ) : null}

          <button
            type="button"
            disabled={isBusy}
            onClick={handleStartRewarded}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 active:scale-[0.98] transition-transform"
            style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
          >
            {isBusy ? (
              <Loader2 size={17} className="animate-spin shrink-0" />
            ) : (
              <PlayCircle size={17} className="shrink-0" />
            )}
            <span>
              {phase === "showing"
                ? copy.creditsModal.showingAdStatus
                : phase === "loading"
                  ? copy.creditsModal.preparingAdStatus
                  : copy.creditsModal.watchRewardedCta(AD_CONFIG.rewardCreditsAmount)}
            </span>
          </button>

          {mode === "native_android" && !isOffline && (phase !== "ready" || preloadingOnOpen || adReady) ? (
            <p className="text-[11px] font-semibold" style={{ color: palette.textSecondary }}>
              {phase === "showing"
                ? copy.creditsModal.showingAdStatus
                : phase === "loading" || preloadingOnOpen
                  ? copy.creditsModal.preparingAdStatus
                  : `${copy.creditsModal.adAvailableStatus} · ${copy.creditsModal.adReadyHint}`}
            </p>
          ) : null}

          <p className="text-[11px] leading-relaxed" style={{ color: palette.textMuted }}>
            {copy.creditsModal.termsNote}
          </p>
        </div>

        {feedback ? (
          <div
            className="rounded-xl border px-3 py-2.5 text-xs font-bold flex flex-col gap-2"
            style={{
              backgroundColor:
                feedback.kind === "success"
                  ? palette.accentSoft
                  : feedback.kind === "warning"
                    ? palette.warningSoft
                    : feedback.kind === "info"
                      ? palette.primarySoft
                      : palette.dangerSoft,
              borderColor:
                feedback.kind === "success"
                  ? palette.success
                  : feedback.kind === "warning"
                    ? palette.warning
                    : feedback.kind === "info"
                      ? palette.crestBorder
                      : palette.danger,
              color:
                feedback.kind === "success"
                  ? palette.success
                  : feedback.kind === "warning"
                    ? palette.text
                    : feedback.kind === "info"
                      ? palette.primary
                      : palette.danger,
            }}
          >
            {feedback.title ? <span className="text-[11px] uppercase tracking-wide">{feedback.title}</span> : null}
            <span>{feedback.text}</span>
            {feedback.detail ? (
              <span className="text-[11px] font-medium opacity-80 break-words">
                {feedback.detail}
              </span>
            ) : null}
            {feedback.canReviewPrivacy ? (
              <button
                type="button"
                onClick={handleReviewPrivacy}
                disabled={reviewingPrivacy}
                className="self-start px-3 py-1.5 rounded-lg border text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  color: palette.primary,
                }}
              >
                {reviewingPrivacy ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <ShieldCheck size={13} />
                )}
                <span>{copy.creditsModal.consentReviewCta}</span>
              </button>
            ) : null}
            {feedback.canRetry && !isBusy && mode === "native_android" ? (
              <button
                type="button"
                onClick={handleStartRewarded}
                className="self-start px-3 py-1.5 rounded-lg border text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  color: palette.primary,
                }}
              >
                <RefreshCw size={12} />
                <span>{copy.creditsModal.retryAdCta}</span>
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </ModalSheet>
  );
}
