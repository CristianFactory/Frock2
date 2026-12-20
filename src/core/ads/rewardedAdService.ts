import { AdMob, RewardAdPluginEvents } from "@capacitor-community/admob";
import { Capacitor } from "@capacitor/core";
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

export type RewardedAdReasonCode =
  | "earned_reward"
  | "dismissed_early"
  | "no_fill"
  | "offline"
  | "consent_required"
  | "cooldown"
  | "already_showing"
  | "load_error"
  | "pwa_unsupported"
  | "duplicate";

export interface NativeRewardedAdResult {
  outcome: "earned_reward" | "dismissed_early" | "no_fill" | "error";
  /** Must be true ONLY when Google AdMob's official OnUserEarnedReward event fired */
  rewardConfirmed?: boolean;
  claimId?: string;
  reasonCode?: RewardedAdReasonCode;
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

export interface CapacitorConsentInfo {
  status: "NOT_REQUIRED" | "OBTAINED" | "REQUIRED" | "UNKNOWN" | string;
  isConsentFormAvailable?: boolean;
  canRequestAds: boolean;
  privacyOptionsRequirementStatus?: "NOT_REQUIRED" | "REQUIRED" | "UNKNOWN" | string;
}

interface CapacitorAdMobPlugin {
  initialize?: (options?: {
    initializeForTesting?: boolean;
    testingDevices?: string[];
  }) => Promise<void>;
  requestConsentInfo?: (options?: {
    debugGeography?: number;
    testDeviceIdentifiers?: string[];
    tagForUnderAgeOfConsent?: boolean;
  }) => Promise<CapacitorConsentInfo>;
  showConsentForm?: () => Promise<CapacitorConsentInfo>;
  showPrivacyOptionsForm?: () => Promise<void>;
  prepareRewardVideoAd?: (options: {
    adId: string;
    isTesting?: boolean;
    npa?: boolean;
    immersiveMode?: boolean;
  }) => Promise<unknown>;
  showRewardVideoAd?: (options?: { adId?: string }) => Promise<{ type?: string; amount?: number } | void>;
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
  reasonCode?: RewardedAdReasonCode;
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
  consentStatus: CapacitorConsentInfo | null;
  requiresNonPersonalizedAds: boolean;
  privacyOptionsRequired: boolean;
}

export interface RewardedAdServiceTimeouts {
  consentRequestMs?: number;
  consentFormMs?: number;
  sdkInitMs?: number;
  prepareAdMs?: number;
  presentAdMs?: number;
  postShowDismissGraceMs?: number;
  postShowMaxWaitMs?: number;
}

const DEFAULT_AD_TIMEOUTS: Required<RewardedAdServiceTimeouts> = {
  consentRequestMs: 8_000,
  consentFormMs: 60_000,
  sdkInitMs: 10_000,
  prepareAdMs: 15_000,
  presentAdMs: 15_000,
  postShowDismissGraceMs: 1_500,
  postShowMaxWaitMs: 90_000,
};

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  if (!Number.isFinite(ms) || ms <= 0) {
    return promise;
  }
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`AdMob timeout (${label}) after ${ms}ms`));
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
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
  const cap = window.Capacitor as
    | {
        isNativePlatform?: () => boolean;
        Plugins?: { AdMob?: CapacitorAdMobPlugin };
      }
    | undefined;

  // Real Capacitor runtime defines Capacitor.isNativePlatform().
  // Never treat Capacitor's web proxy (AdMobWeb) as native Android on web/PWA/browser preview.
  if (cap && typeof cap.isNativePlatform === "function") {
    if (!cap.isNativePlatform()) {
      return null;
    }
    try {
      return (cap.Plugins?.AdMob ?? (AdMob as unknown as CapacitorAdMobPlugin)) || null;
    } catch {
      return null;
    }
  }

  // Test/custom bridge injection where window.Capacitor.Plugins.AdMob is mocked directly
  const windowPlugin = cap?.Plugins?.AdMob;
  if (
    windowPlugin &&
    typeof windowPlugin.prepareRewardVideoAd === "function" &&
    typeof windowPlugin.showRewardVideoAd === "function"
  ) {
    return windowPlugin;
  }

  try {
    if (Capacitor.isNativePlatform()) {
      return AdMob as unknown as CapacitorAdMobPlugin;
    }
  } catch {
    // Non-native PWA fallback
  }
  return null;
}

function isDeviceOnline(): boolean {
  if (typeof navigator !== "undefined" && typeof navigator.onLine === "boolean") {
    return navigator.onLine;
  }
  return true;
}

function createSessionId(): string {
  return `ad_sess_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function extractErrorDetails(err: unknown): { code: string; message: string } {
  if (err && typeof err === "object") {
    const record = err as { code?: unknown; message?: unknown };
    return {
      code: typeof record.code === "string" || typeof record.code === "number" ? String(record.code) : "",
      message: typeof record.message === "string" ? record.message : "",
    };
  }
  return {
    code: "",
    message: typeof err === "string" ? err : "",
  };
}

function isCancelledAdError(err: unknown): boolean {
  const { code, message } = extractErrorDetails(err);
  if (code === "REWARDED_AD_CANCELLED") return true;
  return /dismissed before earning|cancelled|canceled/i.test(message);
}

function isNoFillAdError(err: unknown): boolean {
  const { code, message } = extractErrorDetails(err);
  if (code === "3") return true; // AdRequest.ERROR_CODE_NO_FILL
  return /no[\s_]?fill|inventory|not prepared|not loaded|no reward video ad can be shown/i.test(
    message
  );
}

function isNetworkAdError(err: unknown): boolean {
  const { code, message } = extractErrorDetails(err);
  if (code === "2") return true; // AdRequest.ERROR_CODE_NETWORK_ERROR
  return /network\s*error|offline|no\s*internet|unable to resolve host/i.test(message);
}

export class RewardedAdService {
  private creditsRepo: CreditsRepository;
  private activeSession: RewardedAdSession | null = null;
  private status: RewardedAdStatus = "idle";
  private claimedSessions = new Set<string>();
  private claimedExternalIds = new Set<string>();
  private cooldownUntilMs = 0;
  private sdkInitializedAppId: string | null = null;
  private initPromise: Promise<boolean> | null = null;
  private preloadedAdUnitId: string | null = null;
  private preparedNativeAdId: string | null = null;
  private preloadPromise: Promise<boolean> | null = null;
  private executingSessionId: string | null = null;
  private lastConsentInfo: CapacitorConsentInfo | null = null;
  private lastConsentError: string | null = null;
  private consentPromise: Promise<CapacitorConsentInfo | null> | null = null;
  private consentListeners = new Set<(info: CapacitorConsentInfo | null) => void>();
  private statusListeners = new Set<(status: RewardedAdStatus) => void>();
  private testModeOverride: boolean | null = null;
  private timeouts: Required<RewardedAdServiceTimeouts>;

  constructor(
    creditsRepo: CreditsRepository = creditsRepository,
    options?: {
      isTestModeOverride?: boolean | null;
      timeouts?: RewardedAdServiceTimeouts;
    }
  ) {
    this.creditsRepo = creditsRepo;
    this.testModeOverride = options?.isTestModeOverride ?? null;
    this.timeouts = {
      ...DEFAULT_AD_TIMEOUTS,
      ...(options?.timeouts ?? {}),
    };
  }

  private resolveTestMode(): boolean {
    return this.testModeOverride !== null ? this.testModeOverride : isAdTestEnvironment();
  }

  getMode(): RewardedAdMode {
    return getNativeBridge() || getCapacitorAdMobPlugin() ? "native_android" : "web_preview";
  }

  getStatus(): RewardedAdStatus {
    return this.status;
  }

  private setStatus(next: RewardedAdStatus): void {
    this.status = next;
    for (const listener of this.statusListeners) {
      listener(next);
    }
  }

  subscribeStatus(listener: (status: RewardedAdStatus) => void): () => void {
    this.statusListeners.add(listener);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  isUsingTestAds(): boolean {
    return (
      this.resolveTestMode() ||
      !AD_CONFIG.productionRewardedUnitId ||
      !AD_CONFIG.productionAppId
    );
  }

  getActiveAppId(): string {
    if (this.resolveTestMode() || !AD_CONFIG.productionAppId) {
      return AD_CONFIG.androidTestAppId;
    }
    return AD_CONFIG.productionAppId;
  }

  getActiveAdUnitId(): string {
    if (this.resolveTestMode() || !AD_CONFIG.productionRewardedUnitId) {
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

  isAdPreloaded(): boolean {
    return this.preloadedAdUnitId === this.getActiveAdUnitId();
  }

  shouldRequestNonPersonalizedAds(): boolean {
    const plugin = getCapacitorAdMobPlugin();
    if (!plugin?.requestConsentInfo) {
      // Custom native bridge or non-UMP mock
      return false;
    }
    const status = this.lastConsentInfo?.status;
    // Request non-personalized ads unless UMP explicitly reports OBTAINED or NOT_REQUIRED.
    return status !== "OBTAINED" && status !== "NOT_REQUIRED";
  }

  isPrivacyOptionsRequired(): boolean {
    return this.lastConsentInfo?.privacyOptionsRequirementStatus === "REQUIRED";
  }

  subscribeConsent(listener: (info: CapacitorConsentInfo | null) => void): () => void {
    this.consentListeners.add(listener);
    return () => {
      this.consentListeners.delete(listener);
    };
  }

  private notifyConsentListeners(info: CapacitorConsentInfo | null): void {
    for (const listener of this.consentListeners) {
      listener(info);
    }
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
      consentStatus: this.lastConsentInfo,
      requiresNonPersonalizedAds: this.shouldRequestNonPersonalizedAds(),
      privacyOptionsRequired: this.isPrivacyOptionsRequired(),
    };
  }

  getConsentSummary(): CapacitorConsentInfo | null {
    return this.lastConsentInfo;
  }

  getLastConsentError(): string | null {
    return this.lastConsentError;
  }

  /**
   * Requests genuine Google UMP consent information and shows the consent form
   * if required (EEA / UK / Switzerland). Never fabricates consent states.
   */
  async ensureConsentGathered(options?: { forceRefresh?: boolean }): Promise<CapacitorConsentInfo | null> {
    if (!options?.forceRefresh && this.lastConsentInfo?.canRequestAds) {
      return this.lastConsentInfo;
    }
    if (this.consentPromise) return this.consentPromise;

    const plugin = getCapacitorAdMobPlugin();
    if (!plugin?.requestConsentInfo) {
      return null;
    }
    if (!isDeviceOnline()) {
      return this.lastConsentInfo;
    }

    const task = (async () => {
      try {
        let info = await withTimeout(
          Promise.resolve(plugin.requestConsentInfo?.()),
          this.timeouts.consentRequestMs,
          "requestConsentInfo"
        );
        if (
          info &&
          info.status === "REQUIRED" &&
          info.isConsentFormAvailable &&
          plugin.showConsentForm
        ) {
          info = await withTimeout(
            Promise.resolve(plugin.showConsentForm()),
            this.timeouts.consentFormMs,
            "showConsentForm"
          );
        }
        if (info) {
          const prev = this.lastConsentInfo;
          const consentChanged =
            !prev ||
            prev.status !== info.status ||
            prev.canRequestAds !== info.canRequestAds;
          this.lastConsentInfo = info;
          this.lastConsentError = null;
          if (info.canRequestAds !== true || consentChanged) {
            this.preloadedAdUnitId = null;
            this.preparedNativeAdId = null;
          }
          this.notifyConsentListeners(info);
          return info;
        }
        return this.lastConsentInfo;
      } catch (err) {
        // Offline, timeout, or UMP message unavailable; do NOT invent a consent status
        const { message } = extractErrorDetails(err);
        this.lastConsentError = message || "UMP consent unavailable";
        return this.lastConsentInfo;
      } finally {
        this.consentPromise = null;
      }
    })();

    this.consentPromise = task;
    return task;
  }

  async openPrivacyOptionsForm(): Promise<boolean> {
    const plugin = getCapacitorAdMobPlugin();
    if (!plugin?.showPrivacyOptionsForm) return false;
    try {
      await withTimeout(
        Promise.resolve(plugin.showPrivacyOptionsForm()),
        this.timeouts.consentFormMs,
        "showPrivacyOptionsForm"
      );
      this.lastConsentError = null;
      // Discard any ad prepared prior to updating privacy choices
      this.preloadedAdUnitId = null;
      this.preparedNativeAdId = null;
      await this.ensureConsentGathered({ forceRefresh: true });
      return true;
    } catch (err) {
      const { message } = extractErrorDetails(err);
      this.lastConsentError = message || "Privacy options form unavailable";
      return false;
    }
  }

  /**
   * Idempotent single initialization of Google Mobile Ads SDK,
   * preceded by Google UMP consent check when available.
   * Returns true ONLY if ads can legally be requested (UMP resolved canRequestAds === true when UMP is active).
   */
  async ensureInitialized(): Promise<boolean> {
    const appId = this.getActiveAppId();
    const bridge = getNativeBridge();
    const capacitorAdMob = !bridge ? getCapacitorAdMobPlugin() : null;

    if (!bridge && !capacitorAdMob) {
      // Web/PWA does not initialize the native Google Mobile Ads SDK
      return false;
    }

    if (this.sdkInitializedAppId === appId) {
      if (capacitorAdMob?.requestConsentInfo) {
        return this.lastConsentInfo?.canRequestAds === true;
      }
      return this.lastConsentInfo ? this.lastConsentInfo.canRequestAds === true : true;
    }
    if (this.initPromise) return this.initPromise;

    const task = (async () => {
      if (capacitorAdMob?.requestConsentInfo) {
        const consentInfo = await this.ensureConsentGathered();
        // Policy guard: never initialize AdMob or request ads (even npa=true) until UMP resolves canRequestAds === true
        if (!consentInfo || consentInfo.canRequestAds !== true) {
          return false;
        }
      }
      if (bridge?.initialize) {
        await withTimeout(
          Promise.resolve(bridge.initialize({ appId })),
          this.timeouts.sdkInitMs,
          "bridge.initialize"
        );
      } else if (capacitorAdMob?.initialize) {
        await withTimeout(
          Promise.resolve(
            capacitorAdMob.initialize({
              initializeForTesting: this.isUsingTestAds(),
            })
          ),
          this.timeouts.sdkInitMs,
          "AdMob.initialize"
        );
      }
      this.sdkInitializedAppId = appId;
      return true;
    })().finally(() => {
      this.initPromise = null;
    });

    this.initPromise = task;
    return task;
  }

  /**
   * Preloads a fullscreen rewarded video ad ahead of user interaction.
   * Skips cleanly when offline, in web/PWA mode, in cooldown, or if UMP forbids ad requests.
   */
  async preloadRewardedAd(
    placement: AdPlacementId = AD_CONFIG.defaultPlacement
  ): Promise<boolean> {
    if (this.getCooldownRemainingMs() > 0) return false;
    if (!isDeviceOnline()) return false;

    const adUnitId = this.getActiveAdUnitId();
    if (this.preloadPromise) return this.preloadPromise;
    if (this.preloadedAdUnitId === adUnitId) return true;
    if (this.activeSession !== null) {
      // Active session already manages loading/showing; never launch a competing prepare call
      return false;
    }

    const bridge = getNativeBridge();
    const capacitorAdMob = !bridge ? getCapacitorAdMobPlugin() : null;
    if (!bridge && !capacitorAdMob) return false;

    const task = (async () => {
      try {
        const canInitialize = await this.ensureInitialized();
        if (!canInitialize) {
          this.preloadedAdUnitId = null;
          this.preparedNativeAdId = null;
          return false;
        }

        if (bridge) {
          if (bridge.preloadRewardedAd) {
            await withTimeout(
              Promise.resolve(
                bridge.preloadRewardedAd({
                  adUnitId,
                  adType: AD_CONFIG.adType,
                  placement,
                })
              ),
              this.timeouts.prepareAdMs,
              "bridge.preloadRewardedAd"
            );
          }
          this.preloadedAdUnitId = adUnitId;
          this.preparedNativeAdId = adUnitId;
          return true;
        }

        if (capacitorAdMob?.prepareRewardVideoAd) {
          const loadInfo = await withTimeout(
            Promise.resolve(
              capacitorAdMob.prepareRewardVideoAd({
                adId: adUnitId,
                isTesting: this.isUsingTestAds(),
                npa: this.shouldRequestNonPersonalizedAds(),
                immersiveMode: true,
              })
            ),
            this.timeouts.prepareAdMs,
            "prepareRewardVideoAd"
          );
          const loadedAdUnitId =
            loadInfo &&
            typeof loadInfo === "object" &&
            typeof (loadInfo as { adUnitId?: unknown }).adUnitId === "string" &&
            (loadInfo as { adUnitId: string }).adUnitId.trim()
              ? (loadInfo as { adUnitId: string }).adUnitId.trim()
              : adUnitId;
          this.preloadedAdUnitId = adUnitId;
          this.preparedNativeAdId = loadedAdUnitId;
          return true;
        }
        return false;
      } catch {
        this.preloadedAdUnitId = null;
        this.preparedNativeAdId = null;
        return false;
      } finally {
        this.preloadPromise = null;
      }
    })();

    this.preloadPromise = task;
    return task;
  }

  /**
   * Initializes Google Mobile Ads SDK (and UMP consent) on app startup and preloads the rewarded ad unit.
   */
  async initializeAndPreload(
    placement: AdPlacementId = AD_CONFIG.defaultPlacement
  ): Promise<void> {
    try {
      const ready = await this.ensureInitialized();
      if (ready) {
        await this.preloadRewardedAd(placement);
      }
    } catch {
      // Non-blocking startup initialization; interactive flows handle retry/no_fill cleanly
    }
  }

  /**
   * Starts a voluntary rewarded video ad session.
   * Rejects overlapping sessions (double-tap guard) or requests during no_fill cooldown.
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
      this.setStatus("cooldown");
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
    this.setStatus("loading");
    return { ok: true, session };
  }

  markShowing(sessionId: string): void {
    if (this.activeSession?.sessionId === sessionId) {
      this.setStatus("showing");
    }
  }

  private mapAdErrorToResult(err: unknown): NativeRewardedAdResult {
    if (isCancelledAdError(err)) {
      return {
        outcome: "dismissed_early",
        rewardConfirmed: false,
        reasonCode: "dismissed_early",
        errorMessage: extractErrorDetails(err).message || "Ad closed before completion",
      };
    }

    const { code, message } = extractErrorDetails(err);
    if (code === "REWARDED_AD_ALREADY_SHOWING") {
      return {
        outcome: "error",
        rewardConfirmed: false,
        reasonCode: "already_showing",
        errorMessage: message || "An ad is already showing",
      };
    }

    if (!isDeviceOnline() || isNetworkAdError(err)) {
      return {
        outcome: "no_fill",
        rewardConfirmed: false,
        reasonCode: "offline",
        errorMessage: message || "Network error",
      };
    }

    if (isNoFillAdError(err)) {
      return {
        outcome: "no_fill",
        rewardConfirmed: false,
        reasonCode: "no_fill",
        errorMessage: message || "No rewarded ad fill available",
      };
    }

    return {
      outcome: "error",
      rewardConfirmed: false,
      reasonCode: "load_error",
      errorMessage: message || "Capacitor rewarded ad failed",
    };
  }

  private async showViaCapacitorAdMob(
    plugin: CapacitorAdMobPlugin,
    session: RewardedAdSession
  ): Promise<NativeRewardedAdResult> {
    const handles: CapacitorAdMobListenerHandle[] = [];
    let rewardEventFired = false;
    let adShowed = false;
    let terminalSettled = false;

    let presentTimer: ReturnType<typeof setTimeout> | null = null;
    let postShowMaxTimer: ReturnType<typeof setTimeout> | null = null;
    let postShowGraceTimer: ReturnType<typeof setTimeout> | null = null;
    let detachDomRecovery: (() => void) | null = null;

    const clearAllTimers = () => {
      if (presentTimer !== null) {
        clearTimeout(presentTimer);
        presentTimer = null;
      }
      if (postShowMaxTimer !== null) {
        clearTimeout(postShowMaxTimer);
        postShowMaxTimer = null;
      }
      if (postShowGraceTimer !== null) {
        clearTimeout(postShowGraceTimer);
        postShowGraceTimer = null;
      }
      if (detachDomRecovery) {
        detachDomRecovery();
        detachDomRecovery = null;
      }
    };

    const cleanupListeners = async () => {
      for (const h of handles) {
        try {
          await h.remove();
        } catch {
          // ignore cleanup failure
        }
      }
    };

    try {
      if (!isDeviceOnline()) {
        return {
          outcome: "no_fill",
          rewardConfirmed: false,
          reasonCode: "offline",
          errorMessage: "Device is offline",
        };
      }

      // Re-verify UMP consent if previously withheld or pending
      if (
        plugin.requestConsentInfo &&
        this.lastConsentInfo &&
        this.lastConsentInfo.canRequestAds !== true
      ) {
        const refreshed = await this.ensureConsentGathered({ forceRefresh: true });
        if (!refreshed || refreshed.canRequestAds !== true) {
          return {
            outcome: "error",
            rewardConfirmed: false,
            reasonCode: "consent_required",
            errorMessage: this.lastConsentError || "Ad consent not obtained",
          };
        }
      }

      const canRequest = await this.ensureInitialized();
      if (!canRequest) {
        return {
          outcome: "error",
          rewardConfirmed: false,
          reasonCode: "consent_required",
          errorMessage: this.lastConsentError || "Ad consent not obtained",
        };
      }

      // Join an in-flight preload instead of firing duplicate concurrent RewardedAd.load() calls
      if (this.preloadedAdUnitId !== session.adUnitId && this.preloadPromise) {
        const maxPreloadWaitMs =
          this.timeouts.consentRequestMs +
          this.timeouts.consentFormMs +
          this.timeouts.sdkInitMs +
          this.timeouts.prepareAdMs +
          500;
        await withTimeout(
          this.preloadPromise.catch(() => false),
          maxPreloadWaitMs,
          "preloadWait"
        ).catch(() => false);
      }

      let resolveTerminal: ((result: NativeRewardedAdResult) => void) | null = null;
      const terminalPromise = new Promise<NativeRewardedAdResult>((resolve) => {
        resolveTerminal = resolve;
      });

      const resolveOnce = (result: NativeRewardedAdResult) => {
        if (terminalSettled) return;
        terminalSettled = true;
        if (result.outcome === "no_fill" || result.outcome === "error") {
          this.preloadedAdUnitId = null;
        }
        clearAllTimers();
        const fn = resolveTerminal;
        resolveTerminal = null;
        fn?.(result);
      };

      // Attach all AdMob lifecycle listeners BEFORE loading/showing the ad
      if (plugin.addListener) {
        const [onReward, onShowed, onDismissed, onFailedToLoad, onFailedToShow] = await Promise.all([
          Promise.resolve(
            plugin.addListener(
              RewardAdPluginEvents.Rewarded ?? "onRewardedVideoAdReward",
              (info) => {
                const amount = info?.amount;
                // Strictly require official Google reward payload with positive finite numeric amount
                if (typeof amount === "number" && Number.isFinite(amount) && amount > 0) {
                  rewardEventFired = true;
                }
              }
            )
          ),
          Promise.resolve(
            plugin.addListener(
              RewardAdPluginEvents.Showed ?? "onRewardedVideoAdShowed",
              () => {
                adShowed = true;
                if (presentTimer !== null) {
                  clearTimeout(presentTimer);
                  presentTimer = null;
                }
              }
            )
          ),
          Promise.resolve(
            plugin.addListener(
              RewardAdPluginEvents.Dismissed ?? "onRewardedVideoAdDismissed",
              () => {
                resolveOnce({
                  outcome: rewardEventFired ? "earned_reward" : "dismissed_early",
                  rewardConfirmed: rewardEventFired,
                  reasonCode: rewardEventFired ? "earned_reward" : "dismissed_early",
                  claimId: rewardEventFired ? `cap_${session.sessionId}` : undefined,
                });
              }
            )
          ),
          Promise.resolve(
            plugin.addListener(
              RewardAdPluginEvents.FailedToLoad ?? "onRewardedVideoAdFailedToLoad",
              (info) => {
                resolveOnce({
                  outcome: "no_fill",
                  rewardConfirmed: false,
                  reasonCode: "no_fill",
                  errorMessage:
                    typeof info?.message === "string" ? info.message : "No rewarded ad fill available",
                });
              }
            )
          ),
          Promise.resolve(
            plugin.addListener(
              RewardAdPluginEvents.FailedToShow ?? "onRewardedVideoAdFailedToShow",
              (info) => {
                resolveOnce({
                  outcome: "error",
                  rewardConfirmed: false,
                  reasonCode: "load_error",
                  errorMessage:
                    typeof info?.message === "string" ? info.message : "Failed to show rewarded ad",
                });
              }
            )
          ),
        ]);
        handles.push(onReward, onShowed, onDismissed, onFailedToLoad, onFailedToShow);
      }

      if (this.preloadedAdUnitId !== session.adUnitId) {
        const loadInfo = await withTimeout(
          Promise.resolve(
            plugin.prepareRewardVideoAd?.({
              adId: session.adUnitId,
              isTesting: this.isUsingTestAds(),
              npa: this.shouldRequestNonPersonalizedAds(),
              immersiveMode: true,
            })
          ),
          this.timeouts.prepareAdMs,
          "prepareRewardVideoAd"
        );
        if (!terminalSettled) {
          const loadedAdUnitId =
            loadInfo &&
            typeof loadInfo === "object" &&
            typeof (loadInfo as { adUnitId?: unknown }).adUnitId === "string" &&
            (loadInfo as { adUnitId: string }).adUnitId.trim()
              ? (loadInfo as { adUnitId: string }).adUnitId.trim()
              : session.adUnitId;
          this.preloadedAdUnitId = session.adUnitId;
          this.preparedNativeAdId = loadedAdUnitId;
        } else {
          this.preloadedAdUnitId = null;
          this.preparedNativeAdId = null;
        }
      }

      if (terminalSettled) {
        return await terminalPromise;
      }

      this.markShowing(session.sessionId);

      // Arm presentation timeout until Showed fires or showRewardVideoAd settles
      if (Number.isFinite(this.timeouts.presentAdMs) && this.timeouts.presentAdMs > 0) {
        presentTimer = setTimeout(() => {
          resolveOnce({
            outcome: "error",
            rewardConfirmed: false,
            reasonCode: "load_error",
            errorMessage: "Rewarded ad presentation timed out",
          });
        }, this.timeouts.presentAdMs);
      }

      // Consume the prepared ad and launch fullscreen Activity without blocking terminalPromise
      const showAdId = this.preparedNativeAdId ?? session.adUnitId;
      this.preloadedAdUnitId = null;
      this.preparedNativeAdId = null;
      const showPromise = Promise.resolve(plugin.showRewardVideoAd?.({ adId: showAdId }));

      showPromise.then(
        (showRes) => {
          if (presentTimer !== null) {
            clearTimeout(presentTimer);
            presentTimer = null;
          }

          if (
            showRes &&
            typeof showRes === "object" &&
            typeof showRes.amount === "number" &&
            Number.isFinite(showRes.amount) &&
            showRes.amount > 0
          ) {
            rewardEventFired = true;
          }

          // Fallback when plugin environment doesn't expose addListener at all
          if (!plugin.addListener) {
            resolveOnce({
              outcome: rewardEventFired ? "earned_reward" : "dismissed_early",
              rewardConfirmed: rewardEventFired,
              reasonCode: rewardEventFired ? "earned_reward" : "dismissed_early",
              claimId: rewardEventFired ? `cap_${session.sessionId}` : undefined,
            });
            return;
          }

          if (terminalSettled) return;

          const finalizeAfterShow = () => {
            resolveOnce({
              outcome: rewardEventFired ? "earned_reward" : "dismissed_early",
              rewardConfirmed: rewardEventFired,
              reasonCode: rewardEventFired ? "earned_reward" : "dismissed_early",
              claimId: rewardEventFired ? `cap_${session.sessionId}` : undefined,
            });
          };

          // Absolute ceiling in case Dismissed event was dropped over the Capacitor bridge
          if (Number.isFinite(this.timeouts.postShowMaxWaitMs) && this.timeouts.postShowMaxWaitMs > 0) {
            postShowMaxTimer = setTimeout(finalizeAfterShow, this.timeouts.postShowMaxWaitMs);
          }

          // If the user already returned from fullscreen AdActivity to OILOAK WebView and Dismissed
          // did not arrive within a brief grace window, settle cleanly instead of hanging forever.
          const schedulePostShowGrace = () => {
            if (terminalSettled || postShowGraceTimer !== null) return;
            postShowGraceTimer = setTimeout(
              finalizeAfterShow,
              Math.max(0, this.timeouts.postShowDismissGraceMs)
            );
          };

          if (typeof document !== "undefined") {
            const onReturnToApp = () => {
              if (document.visibilityState === "visible") {
                schedulePostShowGrace();
              }
            };
            document.addEventListener("visibilitychange", onReturnToApp);
            if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
              window.addEventListener("focus", schedulePostShowGrace);
            }
            detachDomRecovery = () => {
              document.removeEventListener("visibilitychange", onReturnToApp);
              if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
                window.removeEventListener("focus", schedulePostShowGrace);
              }
            };

            if (!adShowed && document.visibilityState === "visible") {
              schedulePostShowGrace();
            }
          }
        },
        (err) => {
          if (presentTimer !== null) {
            clearTimeout(presentTimer);
            presentTimer = null;
          }
          resolveOnce(this.mapAdErrorToResult(err));
        }
      );

      return await terminalPromise;
    } catch (err) {
      this.preloadedAdUnitId = null;
      return this.mapAdErrorToResult(err);
    } finally {
      clearAllTimers();
      await cleanupListeners();
    }
  }

  /**
   * Executes native Android AdMob Rewarded Video flow (Capacitor AdMob or FlockNativeAdMob).
   * Credits are granted ONLY via confirmed official reward callback.
   */
  async executeNativeSession(session: RewardedAdSession): Promise<RewardedAdCompletionResult> {
    if (
      !this.activeSession ||
      this.activeSession.sessionId !== session.sessionId ||
      this.executingSessionId === session.sessionId
    ) {
      const balance = await this.creditsRepo.getBalance();
      return {
        outcome: "error",
        creditsGranted: 0,
        newBalance: balance,
        mode: session.mode,
        adUnitId: session.adUnitId,
        adType: session.adType,
        placement: session.placement,
        reasonCode: "duplicate",
        errorMessage: "Duplicate or inactive ad session",
      };
    }

    const bridge = getNativeBridge();
    const capacitorAdMob = !bridge ? getCapacitorAdMobPlugin() : null;

    if (!bridge && !capacitorAdMob) {
      return this.completeSession(
        session.sessionId,
        "error",
        "Rewarded ads are only available in the Android app",
        undefined,
        "pwa_unsupported"
      );
    }

    this.executingSessionId = session.sessionId;
    try {
      let nativeResult: NativeRewardedAdResult;

      if (bridge) {
        if (!isDeviceOnline()) {
          return this.completeSession(
            session.sessionId,
            "no_fill",
            "Device is offline",
            undefined,
            "offline"
          );
        }
        await this.ensureInitialized();
        if (this.preloadedAdUnitId !== session.adUnitId && this.preloadPromise) {
          await this.preloadPromise.catch(() => false);
        }
        if (bridge.preloadRewardedAd && this.preloadedAdUnitId !== session.adUnitId) {
          await bridge.preloadRewardedAd({
            adUnitId: session.adUnitId,
            adType: session.adType,
            placement: session.placement,
          });
          this.preloadedAdUnitId = session.adUnitId;
        }
        this.markShowing(session.sessionId);
        // Mark consumed before showing so a single ad instance can never be reused
        this.preloadedAdUnitId = null;
        nativeResult = await bridge.showRewardedAd({
          adUnitId: session.adUnitId,
          appId: session.appId,
          adType: session.adType,
          placement: session.placement,
          sessionId: session.sessionId,
        });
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
        nativeResult.claimId,
        nativeResult.reasonCode
      );

      if (bridge && (normalizedOutcome === "earned_reward" || normalizedOutcome === "dismissed_early")) {
        void this.preloadRewardedAd(session.placement);
      }

      return completion;
    } catch (err) {
      this.preloadedAdUnitId = null;
      const msg = err instanceof Error ? err.message : "Native rewarded ad failed";
      const offline = !isDeviceOnline() || isNetworkAdError(err);
      const isNoFill = offline || isNoFillAdError(err);
      return this.completeSession(
        session.sessionId,
        isNoFill ? "no_fill" : "error",
        msg,
        undefined,
        offline ? "offline" : isNoFill ? "no_fill" : "load_error"
      );
    } finally {
      if (this.executingSessionId === session.sessionId) {
        this.executingSessionId = null;
      }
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
    externalClaimId?: string,
    reasonCode?: RewardedAdReasonCode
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
        reasonCode: "duplicate",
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
      this.setStatus("earned_reward");
      return {
        outcome: "earned_reward",
        creditsGranted: res.granted ? session.rewardAmount : 0,
        newBalance: res.state.balance,
        mode,
        adUnitId,
        adType,
        placement,
        reasonCode: "earned_reward",
      };
    }

    if (outcome === "no_fill") {
      // Avoid unnecessary retry wait when the failure was simply temporary offline state
      if (reasonCode !== "offline") {
        this.cooldownUntilMs = Date.now() + AD_CONFIG.noFillCooldownMs;
      }
      this.setStatus("no_fill");
    } else if (outcome === "dismissed_early") {
      this.setStatus("dismissed_early");
    } else {
      this.setStatus("error");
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
      reasonCode: reasonCode ?? (outcome === "error" ? "load_error" : outcome),
      errorMessage,
    };
  }

  resetForTests(): void {
    this.activeSession = null;
    this.setStatus("idle");
    this.claimedSessions.clear();
    this.claimedExternalIds.clear();
    this.cooldownUntilMs = 0;
    this.sdkInitializedAppId = null;
    this.initPromise = null;
    this.preloadedAdUnitId = null;
    this.preparedNativeAdId = null;
    this.preloadPromise = null;
    this.executingSessionId = null;
    this.lastConsentInfo = null;
    this.lastConsentError = null;
    this.consentPromise = null;
    this.consentListeners.clear();
    this.statusListeners.clear();
  }
}

export const rewardedAdService = new RewardedAdService();
