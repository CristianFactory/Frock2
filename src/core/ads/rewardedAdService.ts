import { creditsRepository, CreditsRepository } from "../credits/creditsRepository";
import {
  AD_CONFIG,
  AD_PLACEMENTS,
  type AdFormatType,
  type AdPlacementId,
  type AdPlacementSpec,
  isAdTestEnvironment,
} from "./adConfig";

export type RewardedAdMode = "native_android" | "web_preview";

export type RewardedAdStatus =
  | "idle"
  | "loading"
  | "showing"
  | "earned_reward"
  | "dismissed_early"
  | "no_fill"
  | "cooldown"
  | "error";

export interface NativeRewardedAdResult {
  outcome: "earned_reward" | "dismissed_early" | "no_fill" | "error";
  /** Must be explicitly true (or omitted when outcome==='earned_reward' from OnUserEarnedRewardListener) */
  rewardConfirmed?: boolean;
  claimId?: string;
  errorMessage?: string;
}

export interface FlockNativeAdMobBridge {
  initialize?: (options: { appId: string }) => Promise<void>;
  preloadRewardedAd?: (options: {
    adUnitId: string;
    adType?: AdFormatType;
    placement?: AdPlacementId;
  }) => Promise<void>;
  showRewardedAd: (options: {
    adUnitId: string;
    appId?: string;
    adType?: AdFormatType;
    placement?: AdPlacementId;
    sessionId: string;
  }) => Promise<NativeRewardedAdResult>;
}

interface CapacitorAdMobListenerHandle {
  remove: () => Promise<void> | void;
}

interface CapacitorAdMobPlugin {
  initialize?: (options?: {
    initializeForTesting?: boolean;
    testingDevices?: string[];
  }) => Promise<void>;
  prepareRewardVideoAd?: (options: {
    adId: string;
    isTesting?: boolean;
  }) => Promise<unknown>;
  showRewardVideoAd?: () => Promise<{ type?: string; amount?: number } | void>;
  addListener?: (
    eventName: string,
    listenerFunc: (info: Record<string, unknown>) => void
  ) => Promise<CapacitorAdMobListenerHandle> | CapacitorAdMobListenerHandle;
}

declare global {
  interface Window {
    FlockNativeAdMob?: FlockNativeAdMobBridge;
    Capacitor?: {
      Plugins?: {
        AdMob?: CapacitorAdMobPlugin;
      };
    };
  }
}

export interface RewardedAdSession {
  sessionId: string;
  mode: RewardedAdMode;
  appId: string;
  adUnitId: string;
  adType: AdFormatType;
  placement: AdPlacementId;
  rewardAmount: number;
}

export interface RewardedAdCompletionResult {
  outcome: "earned_reward" | "dismissed_early" | "no_fill" | "cooldown" | "error";
  creditsGranted: number;
  newBalance: number;
  mode: RewardedAdMode;
  adUnitId: string;
  adType: AdFormatType;
  placement: AdPlacementId;
  errorMessage?: string;
}

export interface AdIntegrationSummary {
  appId: string;
  adUnitId: string;
  adType: AdFormatType;
  placement: AdPlacementId;
  placementSpec: AdPlacementSpec;
  mode: RewardedAdMode;
  isTestAds: boolean;
  sdkInitialized: boolean;
  isAdPreloaded: boolean;
}

function getNativeBridge(): FlockNativeAdMobBridge | null {
  if (typeof window === "undefined") return null;
  if (
    window.FlockNativeAdMob &&
    typeof window.FlockNativeAdMob.showRewardedAd === "function"
  ) {
    return window.FlockNativeAdMob;
  }
  return null;
}

function getCapacitorAdMobPlugin(): CapacitorAdMobPlugin | null {
  if (typeof window === "undefined") return null;
  const plugin = window.Capacitor?.Plugins?.AdMob;
  if (
    plugin &&
    typeof plugin.prepareRewardVideoAd === "function" &&
    typeof plugin.showRewardVideoAd === "function"
  ) {
    return plugin;
  }
  return null;
}

function createSessionId(): string {
  return `ad_sess_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export class RewardedAdService {
  private creditsRepo: CreditsRepository;
  private activeSession: RewardedAdSession | null = null;
  private status: RewardedAdStatus = "idle";
  private claimedSessions = new Set<string>();
  private claimedExternalIds = new Set<string>();
  private cooldownUntilMs = 0;
  private sdkInitializedAppId: string | null = null;
  private initPromise: Promise<void> | null = null;
  private preloadedAdUnitId: string | null = null;
  private preloadPromise: Promise<boolean> | null = null;

  constructor(creditsRepo: CreditsRepository = creditsRepository) {
    this.creditsRepo = creditsRepo;
  }

  getMode(): RewardedAdMode {
    return getNativeBridge() || getCapacitorAdMobPlugin() ? "native_android" : "web_preview";
  }

  getStatus(): RewardedAdStatus {
    return this.status;
  }

  isUsingTestAds(): boolean {
    return (
      isAdTestEnvironment() ||
      !AD_CONFIG.productionRewardedUnitId ||
      !AD_CONFIG.productionAppId
    );
  }

  getActiveAppId(): string {
    if (isAdTestEnvironment() || !AD_CONFIG.productionAppId) {
      return AD_CONFIG.androidTestAppId;
    }
    return AD_CONFIG.productionAppId;
  }

  getActiveAdUnitId(): string {
    if (isAdTestEnvironment() || !AD_CONFIG.productionRewardedUnitId) {
      return AD_CONFIG.androidTestRewardedUnitId;
    }
    return AD_CONFIG.productionRewardedUnitId;
  }

  getCooldownRemainingMs(nowMs = Date.now()): number {
    return Math.max(0, this.cooldownUntilMs - nowMs);
  }

  isBusy(): boolean {
    return this.activeSession !== null;
  }

  getIntegrationSummary(
    placement: AdPlacementId = AD_CONFIG.defaultPlacement
  ): AdIntegrationSummary {
    const appId = this.getActiveAppId();
    const adUnitId = this.getActiveAdUnitId();
    return {
      appId,
      adUnitId,
      adType: AD_CONFIG.adType,
      placement,
      placementSpec: AD_PLACEMENTS[placement],
      mode: this.getMode(),
      isTestAds: this.isUsingTestAds(),
      sdkInitialized: this.sdkInitializedAppId === appId,
      isAdPreloaded: this.preloadedAdUnitId === adUnitId,
    };
  }

  /**
   * Idempotent single initialization of Google Mobile Ads SDK (MobileAds.initialize).
   */
  async ensureInitialized(): Promise<void> {
    const appId = this.getActiveAppId();
    if (this.sdkInitializedAppId === appId) return;
    if (this.initPromise) return this.initPromise;

    const bridge = getNativeBridge();
    const capacitorAdMob = !bridge ? getCapacitorAdMobPlugin() : null;

    if (!bridge && !capacitorAdMob) {
      // Web/PWA fallback marks SDK readiness cleanly without native bridge
      this.sdkInitializedAppId = appId;
      return;
    }

    const task = (async () => {
      if (bridge?.initialize) {
        await bridge.initialize({ appId });
      } else if (capacitorAdMob?.initialize) {
        await capacitorAdMob.initialize({
          initializeForTesting: this.isUsingTestAds(),
        });
      }
      this.sdkInitializedAppId = appId;
    })().finally(() => {
      this.initPromise = null;
    });

    this.initPromise = task;
    return task;
  }

  /**
   * Preloads a rewarded video ad ahead of user interaction (RewardedAd.load),
   * following the official Google Mobile Ads Rewarded Video guide.
   */
  async preloadRewardedAd(
    placement: AdPlacementId = AD_CONFIG.defaultPlacement
  ): Promise<boolean> {
    if (this.getCooldownRemainingMs() > 0) return false;
    const adUnitId = this.getActiveAdUnitId();
    if (this.preloadedAdUnitId === adUnitId) return true;
    if (this.preloadPromise) return this.preloadPromise;

    const bridge = getNativeBridge();
    const capacitorAdMob = !bridge ? getCapacitorAdMobPlugin() : null;
    if (!bridge && !capacitorAdMob) return false;

    const task = (async () => {
      try {
        await this.ensureInitialized();
        if (bridge) {
          if (bridge.preloadRewardedAd) {
            await bridge.preloadRewardedAd({
              adUnitId,
              adType: AD_CONFIG.adType,
              placement,
            });
          }
          this.preloadedAdUnitId = adUnitId;
          return true;
        }
        if (capacitorAdMob?.prepareRewardVideoAd) {
          await capacitorAdMob.prepareRewardVideoAd({
            adId: adUnitId,
            isTesting: this.isUsingTestAds(),
          });
          this.preloadedAdUnitId = adUnitId;
          return true;
        }
        return false;
      } catch {
        this.preloadedAdUnitId = null;
        return false;
      } finally {
        this.preloadPromise = null;
      }
    })();

    this.preloadPromise = task;
    return task;
  }

  /**
   * Initializes Google Mobile Ads SDK on app startup and preloads the rewarded ad unit.
   */
  async initializeAndPreload(
    placement: AdPlacementId = AD_CONFIG.defaultPlacement
  ): Promise<void> {
    try {
      await this.ensureInitialized();
      await this.preloadRewardedAd(placement);
    } catch {
      // Non-blocking startup initialization; interactive flows handle retry/no_fill cleanly
    }
  }

  /**
   * Starts a voluntary rewarded video ad session.
   * Rejects overlapping sessions or requests during no_fill cooldown.
   * No artificial daily ad caps.
   */
  beginSession(
    nowMs = Date.now(),
    placement: AdPlacementId = AD_CONFIG.defaultPlacement
  ):
    | {
        ok: true;
        session: RewardedAdSession;
      }
    | {
        ok: false;
        reason: "busy" | "cooldown";
        cooldownRemainingMs: number;
      } {
    if (this.activeSession) {
      return { ok: false, reason: "busy", cooldownRemainingMs: 0 };
    }
    const remaining = this.getCooldownRemainingMs(nowMs);
    if (remaining > 0) {
      this.status = "cooldown";
      return { ok: false, reason: "cooldown", cooldownRemainingMs: remaining };
    }

    const session: RewardedAdSession = {
      sessionId: createSessionId(),
      mode: this.getMode(),
      appId: this.getActiveAppId(),
      adUnitId: this.getActiveAdUnitId(),
      adType: AD_CONFIG.adType,
      placement,
      rewardAmount: AD_CONFIG.rewardCreditsAmount,
    };
    this.activeSession = session;
    this.status = "loading";
    return { ok: true, session };
  }

  markShowing(sessionId: string): void {
    if (this.activeSession?.sessionId === sessionId) {
      this.status = "showing";
    }
  }

  private async showViaCapacitorAdMob(
    plugin: CapacitorAdMobPlugin,
    session: RewardedAdSession
  ): Promise<NativeRewardedAdResult> {
    const handles: CapacitorAdMobListenerHandle[] = [];
    let rewardEarned = false;

    const cleanupListeners = async () => {
      for (const h of handles) {
        try {
          await h.remove();
        } catch {
          // ignore
        }
      }
    };

    try {
      await this.ensureInitialized();
      if (this.preloadedAdUnitId !== session.adUnitId) {
        await plugin.prepareRewardVideoAd?.({
          adId: session.adUnitId,
          isTesting: this.isUsingTestAds(),
        });
      }

      let resolveDismiss: ((result: NativeRewardedAdResult) => void) | null = null;
      const dismissalPromise = new Promise<NativeRewardedAdResult>((resolve) => {
        resolveDismiss = resolve;
      });

      if (plugin.addListener) {
        const onReward = await plugin.addListener("onRewardedVideoAdReward", () => {
          rewardEarned = true;
        });
        const onDismissed = await plugin.addListener("onRewardedVideoAdDismissed", () => {
          resolveDismiss?.({
            outcome: rewardEarned ? "earned_reward" : "dismissed_early",
            rewardConfirmed: rewardEarned,
            claimId: rewardEarned ? `cap_${session.sessionId}` : undefined,
          });
        });
        const onFailedToShow = await plugin.addListener(
          "onRewardedVideoAdFailedToShow",
          (info) => {
            resolveDismiss?.({
              outcome: "error",
              errorMessage:
                typeof info?.message === "string" ? info.message : "Failed to show rewarded ad",
            });
          }
        );
        handles.push(onReward, onDismissed, onFailedToShow);
      }

      this.markShowing(session.sessionId);
      const showRes = await plugin.showRewardVideoAd?.();
      this.preloadedAdUnitId = null;

      if (showRes && typeof showRes === "object" && typeof showRes.amount === "number") {
        rewardEarned = true;
      }

      // If addListener wasn't supported or resolved synchronously from showRewardVideoAd
      if (!plugin.addListener) {
        return {
          outcome: rewardEarned ? "earned_reward" : "dismissed_early",
          rewardConfirmed: rewardEarned,
          claimId: rewardEarned ? `cap_${session.sessionId}` : undefined,
        };
      }

      // Wait briefly for dismissal callback if reward was returned directly
      const raceResult = await Promise.race<NativeRewardedAdResult>([
        dismissalPromise,
        new Promise<NativeRewardedAdResult>((resolve) => {
          setTimeout(() => {
            resolve({
              outcome: rewardEarned ? "earned_reward" : "dismissed_early",
              rewardConfirmed: rewardEarned,
              claimId: rewardEarned ? `cap_${session.sessionId}` : undefined,
            });
          }, 500);
        }),
      ]);
      return raceResult;
    } catch (err) {
      this.preloadedAdUnitId = null;
      const msg = err instanceof Error ? err.message : "Capacitor rewarded ad failed";
      const isNoFill = /no[\s_]?fill|inventory|not loaded/i.test(msg);
      return {
        outcome: isNoFill ? "no_fill" : "error",
        errorMessage: msg,
      };
    } finally {
      await cleanupListeners();
    }
  }

  /**
   * Executes native Android AdMob Rewarded Video flow (FlockNativeAdMob or Capacitor AdMob).
   * Credits are granted ONLY via confirmed earned_reward outcome from OnUserEarnedRewardListener.
   * Automatically preloads the next rewarded ad after the fullscreen ad closes.
   */
  async executeNativeSession(session: RewardedAdSession): Promise<RewardedAdCompletionResult> {
    const bridge = getNativeBridge();
    const capacitorAdMob = !bridge ? getCapacitorAdMobPlugin() : null;

    if (!bridge && !capacitorAdMob) {
      return this.completeSession(session.sessionId, "error", "Native AdMob bridge unavailable");
    }

    try {
      let nativeResult: NativeRewardedAdResult;

      if (bridge) {
        await this.ensureInitialized();
        if (bridge.preloadRewardedAd && this.preloadedAdUnitId !== session.adUnitId) {
          await bridge.preloadRewardedAd({
            adUnitId: session.adUnitId,
            adType: session.adType,
            placement: session.placement,
          });
          this.preloadedAdUnitId = session.adUnitId;
        }
        this.markShowing(session.sessionId);
        nativeResult = await bridge.showRewardedAd({
          adUnitId: session.adUnitId,
          appId: session.appId,
          adType: session.adType,
          placement: session.placement,
          sessionId: session.sessionId,
        });
        this.preloadedAdUnitId = null;
      } else {
        nativeResult = await this.showViaCapacitorAdMob(capacitorAdMob!, session);
      }

      // Strict guard: only an explicit confirmed reward callback yields credits
      const normalizedOutcome =
        nativeResult.outcome === "earned_reward" && nativeResult.rewardConfirmed === false
          ? "dismissed_early"
          : nativeResult.outcome;

      const completion = await this.completeSession(
        session.sessionId,
        normalizedOutcome,
        nativeResult.errorMessage,
        nativeResult.claimId
      );

      if (normalizedOutcome === "earned_reward" || normalizedOutcome === "dismissed_early") {
        void this.preloadRewardedAd(session.placement);
      }

      return completion;
    } catch (err) {
      this.preloadedAdUnitId = null;
      const msg = err instanceof Error ? err.message : "Native rewarded ad failed";
      const isNoFill = /no[\s_]?fill|inventory/i.test(msg);
      return this.completeSession(session.sessionId, isNoFill ? "no_fill" : "error", msg);
    }
  }

  /**
   * Finalizes an active rewarded ad session atomically.
   * - Grants exactly +1 credit ONLY on confirmed 'earned_reward' completion.
   * - Grants 0 credits on 'dismissed_early', 'no_fill', or 'error'.
   * - Guards against duplicate callbacks and replayed external claimIds.
   */
  async completeSession(
    sessionId: string,
    outcome: "earned_reward" | "dismissed_early" | "no_fill" | "error",
    errorMessage?: string,
    externalClaimId?: string
  ): Promise<RewardedAdCompletionResult> {
    const session = this.activeSession;
    const mode = session?.mode ?? this.getMode();
    const adUnitId = session?.adUnitId ?? this.getActiveAdUnitId();
    const adType = session?.adType ?? AD_CONFIG.adType;
    const placement = session?.placement ?? AD_CONFIG.defaultPlacement;
    const trimmedExternalId = externalClaimId?.trim() || "";

    if (
      !session ||
      session.sessionId !== sessionId ||
      this.claimedSessions.has(sessionId) ||
      (trimmedExternalId && this.claimedExternalIds.has(trimmedExternalId))
    ) {
      const balance = await this.creditsRepo.getBalance();
      if (session?.sessionId === sessionId) {
        this.activeSession = null;
      }
      return {
        outcome: outcome === "earned_reward" ? "error" : outcome,
        creditsGranted: 0,
        newBalance: balance,
        mode,
        adUnitId,
        adType,
        placement,
        errorMessage: "Duplicate or inactive ad session",
      };
    }

    this.activeSession = null;

    if (outcome === "earned_reward") {
      this.claimedSessions.add(sessionId);
      if (trimmedExternalId) {
        this.claimedExternalIds.add(trimmedExternalId);
      }
      if (AD_CONFIG.cooldownAfterRewardMs > 0) {
        this.cooldownUntilMs = Date.now() + AD_CONFIG.cooldownAfterRewardMs;
      }
      const claimKey = trimmedExternalId || sessionId;
      const res = await this.creditsRepo.grantCredits(
        session.rewardAmount,
        "rewarded_ad",
        claimKey
      );
      this.status = "earned_reward";
      return {
        outcome: "earned_reward",
        creditsGranted: res.granted ? session.rewardAmount : 0,
        newBalance: res.state.balance,
        mode,
        adUnitId,
        adType,
        placement,
      };
    }

    if (outcome === "no_fill") {
      this.cooldownUntilMs = Date.now() + AD_CONFIG.noFillCooldownMs;
      this.status = "no_fill";
    } else if (outcome === "dismissed_early") {
      this.status = "dismissed_early";
    } else {
      this.status = "error";
    }

    const balance = await this.creditsRepo.getBalance();
    return {
      outcome,
      creditsGranted: 0,
      newBalance: balance,
      mode,
      adUnitId,
      adType,
      placement,
      errorMessage,
    };
  }

  resetForTests(): void {
    this.activeSession = null;
    this.status = "idle";
    this.claimedSessions.clear();
    this.claimedExternalIds.clear();
    this.cooldownUntilMs = 0;
    this.sdkInitializedAppId = null;
    this.initPromise = null;
    this.preloadedAdUnitId = null;
    this.preloadPromise = null;
  }
}

export const rewardedAdService = new RewardedAdService();
