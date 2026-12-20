import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { mapRewardedCompletionToFeedback } from "../../../components/collection/EarnCreditsModal";
import { COLLECTION_COPY } from "../../../i18n/collectionCopy";
import { COLLECTION_CONFIG } from "../../collection/collectionConfig";
import { CollectionRepository } from "../../collection/collectionRepository";
import { CreditsRepository } from "../../credits/creditsRepository";
import type { KeyValueStore } from "../../database/flockRepository";
import {
  AD_CONFIG,
  FLOCK_ADMOB_APP_ID,
  FLOCK_ADMOB_REWARDED_UNIT_ID,
  resolveAdTestEnvironment,
} from "../adConfig";
import {
  RewardedAdService,
  type CapacitorConsentInfo,
  type RewardedAdStatus,
} from "../rewardedAdService";

function createMemoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    async getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    async setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

interface MockPluginControls {
  emit: (eventName: string, payload?: Record<string, unknown>) => void;
  initCalls: Array<Record<string, unknown>>;
  prepareCalls: Array<Record<string, unknown>>;
  showCalls: Array<Record<string, unknown> | undefined>;
  consentRequests: number;
  consentFormsShown: number;
  privacyFormsShown: number;
  activeListenerCount: () => number;
}

function setupCapacitorAdMobWindow(options: {
  consentInfo?: CapacitorConsentInfo;
  afterFormConsentInfo?: CapacitorConsentInfo;
  consentError?: Error;
  prepareImpl?: (opts: Record<string, unknown>) => Promise<unknown>;
  showImpl?: (
    opts: Record<string, unknown> | undefined,
    emit: (eventName: string, payload?: Record<string, unknown>) => void
  ) => Promise<unknown>;
}): { controls: MockPluginControls; restore: () => void } {
  const listeners = new Map<string, Set<(info: Record<string, unknown>) => void>>();
  const emit = (eventName: string, payload: Record<string, unknown> = {}) => {
    for (const fn of listeners.get(eventName) ?? []) {
      fn(payload);
    }
  };

  const controls: MockPluginControls = {
    emit,
    initCalls: [],
    prepareCalls: [],
    showCalls: [],
    consentRequests: 0,
    consentFormsShown: 0,
    privacyFormsShown: 0,
    activeListenerCount: () => {
      let total = 0;
      for (const set of listeners.values()) total += set.size;
      return total;
    },
  };

  const globalAny = globalThis as unknown as {
    window?: {
      Capacitor?: { Plugins?: { AdMob?: unknown } };
    };
  };
  const prevWindow = globalAny.window;

  globalAny.window = {
    Capacitor: {
      Plugins: {
        AdMob: {
          async initialize(opts: Record<string, unknown> = {}) {
            controls.initCalls.push(opts);
          },
          async requestConsentInfo() {
            controls.consentRequests += 1;
            if (options.consentError) throw options.consentError;
            return (
              options.consentInfo ?? {
                status: "NOT_REQUIRED",
                isConsentFormAvailable: false,
                canRequestAds: true,
                privacyOptionsRequirementStatus: "NOT_REQUIRED",
              }
            );
          },
          async showConsentForm() {
            controls.consentFormsShown += 1;
            return (
              options.afterFormConsentInfo ?? {
                status: "OBTAINED",
                isConsentFormAvailable: true,
                canRequestAds: true,
                privacyOptionsRequirementStatus: "REQUIRED",
              }
            );
          },
          async showPrivacyOptionsForm() {
            controls.privacyFormsShown += 1;
          },
          async prepareRewardVideoAd(opts: Record<string, unknown>) {
            controls.prepareCalls.push(opts);
            if (options.prepareImpl) {
              return options.prepareImpl(opts);
            }
            emit("onRewardedVideoAdLoaded", { adUnitId: opts.adId });
            return { adUnitId: opts.adId };
          },
          async showRewardVideoAd(opts?: Record<string, unknown>) {
            controls.showCalls.push(opts);
            if (options.showImpl) {
              return options.showImpl(opts, emit);
            }
            setTimeout(() => {
              emit("onRewardedVideoAdReward", { type: "credit", amount: 1 });
              emit("onRewardedVideoAdDismissed", {});
            }, 5);
            return { type: "credit", amount: 1 };
          },
          async addListener(eventName: string, fn: (info: Record<string, unknown>) => void) {
            const set = listeners.get(eventName) ?? new Set();
            set.add(fn);
            listeners.set(eventName, set);
            return {
              remove: async () => {
                set.delete(fn);
              },
            };
          },
        },
      },
    },
  };

  return {
    controls,
    restore: () => {
      if (prevWindow === undefined) {
        delete globalAny.window;
      } else {
        globalAny.window = prevWindow;
      }
    },
  };
}

describe("OILOAK — AdMob Rewarded Video Ads (13 pruebas obligatorias)", () => {
  it("verifica configuración definitiva, AndroidManifest.xml, copia exacta y ausencia del ID 0216", () => {
    assert.equal(FLOCK_ADMOB_APP_ID, "ca-app-pub-5760333663325751~9784636343");
    assert.equal(FLOCK_ADMOB_REWARDED_UNIT_ID, "ca-app-pub-5760333663325751/7482585256");
    assert.equal(AD_CONFIG.productionAppId, "ca-app-pub-5760333663325751~9784636343");
    assert.equal(AD_CONFIG.productionRewardedUnitId, "ca-app-pub-5760333663325751/7482585256");
    assert.equal(AD_CONFIG.adType, "rewarded_video");
    assert.equal(AD_CONFIG.rewardCreditsAmount, 1);
    assert.equal(COLLECTION_CONFIG.unlockCostCredits, 10);

    // AndroidManifest.xml must carry the single canonical OILOAK App ID without duplicates
    const manifestPath = path.resolve(
      process.cwd(),
      "android",
      "app",
      "src",
      "main",
      "AndroidManifest.xml"
    );
    const manifest = fs.readFileSync(manifestPath, "utf8");
    const appIdMatches = manifest.match(/com\.google\.android\.gms\.ads\.APPLICATION_ID/g) ?? [];
    assert.equal(appIdMatches.length, 1);
    assert.ok(manifest.includes("ca-app-pub-5760333663325751~9784636343"));

    // Exact Spanish UX strings required by OILOAK spec
    const es = COLLECTION_COPY.es.creditsModal;
    assert.equal(es.title, "Consigue créditos gratis");
    assert.equal(es.watchRewardedCta(1), "Ver anuncio y conseguir 1 crédito");
    assert.equal(es.rewardSuccessToast(1), "¡Has conseguido 1 crédito!");
    assert.equal(es.noFillMsg, "Ahora mismo no hay anuncios disponibles. Inténtalo más tarde");
  });

  it("1, 2, 3, 4 y 5. inicializa, precarga, muestra en pantalla completa y concede 1 solo crédito únicamente en Rewarded", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(0);
    const adService = new RewardedAdService(credits, { isTestModeOverride: true });

    const { controls, restore } = setupCapacitorAdMobWindow({});
    try {
      await adService.initializeAndPreload();
      assert.equal(controls.initCalls.length, 1);
      assert.equal(controls.initCalls[0]?.initializeForTesting, true);
      assert.equal(controls.prepareCalls.length, 1);
      assert.equal(controls.prepareCalls[0]?.adId, AD_CONFIG.androidTestRewardedUnitId);
      assert.equal(controls.prepareCalls[0]?.isTesting, true);
      assert.equal(adService.isAdPreloaded(), true);

      const sessionStart = adService.beginSession(100_000);
      assert.equal(sessionStart.ok, true);
      if (!sessionStart.ok) throw new Error("Expected session");

      const result = await adService.executeNativeSession(sessionStart.session);
      assert.equal(result.outcome, "earned_reward");
      assert.equal(result.creditsGranted, 1);
      assert.equal(result.newBalance, 1);
      assert.equal(controls.showCalls.length, 1);
      assert.equal(controls.activeListenerCount(), 0); // listeners properly released

      // Duplicate session completion attempt must yield 0 credits
      const replay = await adService.completeSession(sessionStart.session.sessionId, "earned_reward");
      assert.equal(replay.creditsGranted, 0);
      assert.equal(await credits.getBalance(), 1);
    } finally {
      restore();
    }
  });

  it("6. cierre anticipado antes de recompensa (REWARDED_AD_CANCELLED / Dismissed) concede 0 créditos", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(3);
    const adService = new RewardedAdService(credits, { isTestModeOverride: true });

    const { controls, restore } = setupCapacitorAdMobWindow({
      showImpl: async (_opts, emit) => {
        // Real @capacitor-community/admob behavior on early close: emits Dismissed & rejects REWARDED_AD_CANCELLED
        emit("onRewardedVideoAdDismissed", {});
        const err = new Error("Rewarded ad dismissed before earning a reward.") as Error & {
          code?: string;
        };
        err.code = "REWARDED_AD_CANCELLED";
        throw err;
      },
    });

    try {
      const s = adService.beginSession(200_000);
      assert.equal(s.ok, true);
      if (!s.ok) throw new Error("Expected session");

      const res = await adService.executeNativeSession(s.session);
      assert.equal(res.outcome, "dismissed_early");
      assert.equal(res.creditsGranted, 0);
      assert.equal(res.newBalance, 3);
      assert.equal(controls.activeListenerCount(), 0);
    } finally {
      restore();
    }
  });

  it("7 y 8. error de carga y ausencia de anuncios (NO_FILL) no bloquean ni conceden créditos", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(2);
    const adService = new RewardedAdService(credits, { isTestModeOverride: true });

    // Scenario A: NO_FILL (code "3")
    const noFillMock = setupCapacitorAdMobWindow({
      prepareImpl: async () => {
        const err = new Error("No fill.") as Error & { code?: string };
        err.code = "3";
        throw err;
      },
    });
    try {
      const s1 = adService.beginSession(300_000);
      assert.equal(s1.ok, true);
      if (!s1.ok) throw new Error("Expected session");
      const r1 = await adService.executeNativeSession(s1.session);
      assert.equal(r1.outcome, "no_fill");
      assert.equal(r1.reasonCode, "no_fill");
      assert.equal(r1.creditsGranted, 0);
      assert.equal(await credits.getBalance(), 2);
      assert.equal(noFillMock.controls.activeListenerCount(), 0);
    } finally {
      noFillMock.restore();
    }

    // Scenario B: generic load error
    const adServiceErr = new RewardedAdService(credits, { isTestModeOverride: true });
    const loadErrMock = setupCapacitorAdMobWindow({
      prepareImpl: async () => {
        throw new Error("Internal error loading creative");
      },
    });
    try {
      const s2 = adServiceErr.beginSession(350_000);
      assert.equal(s2.ok, true);
      if (!s2.ok) throw new Error("Expected session");
      const r2 = await adServiceErr.executeNativeSession(s2.session);
      assert.equal(r2.outcome, "error");
      assert.equal(r2.creditsGranted, 0);
      assert.equal(await credits.getBalance(), 2);
      assert.equal(loadErrMock.controls.activeListenerCount(), 0);
    } finally {
      loadErrMock.restore();
    }
  });

  it("9. bloquea dobles pulsaciones y aperturas simultáneas mientras hay un anuncio en curso", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(0);
    const adService = new RewardedAdService(credits, { isTestModeOverride: true });

    const { restore } = setupCapacitorAdMobWindow({});
    try {
      const first = adService.beginSession(400_000);
      assert.equal(first.ok, true);
      assert.equal(adService.isBusy(), true);

      const secondTap = adService.beginSession(400_050);
      assert.equal(secondTap.ok, false);
      if (!secondTap.ok) {
        assert.equal(secondTap.reason, "busy");
      }

      if (!first.ok) throw new Error("Expected first session");
      const done = await adService.executeNativeSession(first.session);
      assert.equal(done.creditsGranted, 1);
      assert.equal(adService.isBusy(), false);
    } finally {
      restore();
    }
  });

  it("10. persiste créditos ganados y desbloqueos tras reiniciar repositorios", async () => {
    const store = createMemoryStore();
    const credits1 = new CreditsRepository(store);
    await credits1.seedBalanceForTests(9);
    const adService1 = new RewardedAdService(credits1, { isTestModeOverride: true });

    const { restore } = setupCapacitorAdMobWindow({});
    try {
      const s = adService1.beginSession(500_000);
      if (!s.ok) throw new Error("Expected session");
      const res = await adService1.executeNativeSession(s.session);
      assert.equal(res.newBalance, 10);
    } finally {
      restore();
    }

    // Simulate app restart with fresh repository instances backed by persistent store
    const credits2 = new CreditsRepository(store);
    const collection2 = new CollectionRepository(store, credits2);
    assert.equal(await credits2.getBalance(), 10);

    const unlocked = await collection2.unlockBreedWithCredits("chicken_001");
    assert.equal(unlocked.creditsSpent, 10);
    assert.equal(unlocked.creditBalanceAfter, 0);
    assert.equal((await credits2.getTransactions())[0]?.reason, "breed_unlock");
  });

  it("11. funcionamiento sin conexión: omite precarga y devuelve offline sin bloquear ni dar créditos", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(4);
    const adService = new RewardedAdService(credits, { isTestModeOverride: true });

    const { controls, restore } = setupCapacitorAdMobWindow({});
    const navDesc = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: { onLine: false },
    });

    try {
      const preloaded = await adService.preloadRewardedAd();
      assert.equal(preloaded, false);
      assert.equal(controls.prepareCalls.length, 0);

      const s = adService.beginSession(600_000);
      if (!s.ok) throw new Error("Expected session");
      const r = await adService.executeNativeSession(s.session);
      assert.equal(r.outcome, "no_fill");
      assert.equal(r.reasonCode, "offline");
      assert.equal(r.creditsGranted, 0);
      assert.equal(await credits.getBalance(), 4);
    } finally {
      if (navDesc) {
        Object.defineProperty(globalThis, "navigator", navDesc);
      } else {
        delete (globalThis as { navigator?: unknown }).navigator;
      }
      restore();
    }
  });

  it("12. compatibilidad PWA: funciona sin SDK nativo, no falla ni concede recompensas falsas", async () => {
    const prevWindow = (globalThis as { window?: unknown }).window;
    delete (globalThis as { window?: unknown }).window;

    try {
      const store = createMemoryStore();
      const credits = new CreditsRepository(store);
      await credits.seedBalanceForTests(5);
      const adService = new RewardedAdService(credits);

      assert.equal(adService.getMode(), "web_preview");
      await adService.initializeAndPreload(); // must not throw
      assert.equal(await adService.preloadRewardedAd(), false);

      const s = adService.beginSession(700_000);
      if (!s.ok) throw new Error("Expected session");
      const r = await adService.executeNativeSession(s.session);
      assert.equal(r.outcome, "error");
      assert.equal(r.reasonCode, "pwa_unsupported");
      assert.equal(r.creditsGranted, 0);
      assert.equal(await credits.getBalance(), 5);

      // Copy clearly explains rewarded ads are in Android app
      assert.ok(COLLECTION_COPY.es.creditsModal.previewBannerBody.toLowerCase().includes("android"));
    } finally {
      if (prevWindow !== undefined) {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });

  it("13a. consentimiento UMP (EEE/UK): solicita formulario, bloquea si canRequestAds=false y bloquea anuncios ante error UMP", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    const adServiceDenied = new RewardedAdService(credits, { isTestModeOverride: true });

    // Case A: User consent not yet valid / denied (canRequestAds === false)
    const deniedMock = setupCapacitorAdMobWindow({
      consentInfo: {
        status: "REQUIRED",
        isConsentFormAvailable: true,
        canRequestAds: false,
        privacyOptionsRequirementStatus: "REQUIRED",
      },
      afterFormConsentInfo: {
        status: "REQUIRED",
        isConsentFormAvailable: true,
        canRequestAds: false,
        privacyOptionsRequirementStatus: "REQUIRED",
      },
    });
    try {
      const canInit = await adServiceDenied.ensureInitialized();
      assert.equal(canInit, false);
      assert.equal(deniedMock.controls.consentRequests, 1);
      assert.equal(deniedMock.controls.consentFormsShown, 1);
      assert.equal(deniedMock.controls.initCalls.length, 0); // SDK NOT initialized when ads cannot be requested
      assert.equal(adServiceDenied.shouldRequestNonPersonalizedAds(), true);
      assert.equal(adServiceDenied.isPrivacyOptionsRequired(), true);
    } finally {
      deniedMock.restore();
    }

    // Case B: UMP error / unavailable -> no invented consent state, blocks SDK init & ad requests
    const adServiceUnknown = new RewardedAdService(credits, { isTestModeOverride: true });
    const failedUmpMock = setupCapacitorAdMobWindow({
      consentError: new Error("UMP network timeout"),
    });
    try {
      const preloaded = await adServiceUnknown.preloadRewardedAd();
      assert.equal(preloaded, false);
      assert.equal(adServiceUnknown.getConsentSummary(), null); // never invented!
      assert.equal(adServiceUnknown.shouldRequestNonPersonalizedAds(), true);
      assert.equal(failedUmpMock.controls.initCalls.length, 0);
      assert.equal(failedUmpMock.controls.prepareCalls.length, 0);

      const session = adServiceUnknown.beginSession(750_000);
      assert.equal(session.ok, true);
      if (!session.ok) throw new Error("Expected session");
      const result = await adServiceUnknown.executeNativeSession(session.session);
      assert.equal(result.outcome, "error");
      assert.equal(result.reasonCode, "consent_required");
      assert.equal(result.creditsGranted, 0);
      assert.equal(failedUmpMock.controls.showCalls.length, 0);
    } finally {
      failedUmpMock.restore();
    }

    // Case C: Consent obtained -> npa=false and privacy options opener delegates to UMP
    const adServiceObtained = new RewardedAdService(credits, { isTestModeOverride: true });
    const obtainedMock = setupCapacitorAdMobWindow({
      consentInfo: {
        status: "REQUIRED",
        isConsentFormAvailable: true,
        canRequestAds: false,
        privacyOptionsRequirementStatus: "REQUIRED",
      },
      afterFormConsentInfo: {
        status: "OBTAINED",
        isConsentFormAvailable: true,
        canRequestAds: true,
        privacyOptionsRequirementStatus: "REQUIRED",
      },
    });
    try {
      await adServiceObtained.preloadRewardedAd();
      assert.equal(adServiceObtained.shouldRequestNonPersonalizedAds(), false);
      assert.equal(obtainedMock.controls.prepareCalls[0]?.npa, false);
      assert.equal(await adServiceObtained.openPrivacyOptionsForm(), true);
      assert.equal(obtainedMock.controls.privacyFormsShown, 1);
    } finally {
      obtainedMock.restore();
    }
  });

  it("13b. separación desarrollo vs producción: Capacitor https://localhost en PROD usa IDs oficiales reales y isTesting=false", async () => {
    // CRITICAL CHECK: Android Capacitor production WebView runs on https://localhost!
    assert.equal(
      resolveAdTestEnvironment({
        metaEnv: { PROD: true, DEV: false, MODE: "production" },
        nodeEnv: "production",
        hostname: "localhost",
      }),
      false
    );

    assert.equal(
      resolveAdTestEnvironment({
        metaEnv: { PROD: false, DEV: true, MODE: "development" },
        nodeEnv: "development",
        hostname: "localhost",
      }),
      true
    );

    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    const prodService = new RewardedAdService(credits, { isTestModeOverride: false });

    assert.equal(prodService.isUsingTestAds(), false);
    assert.equal(prodService.getActiveAppId(), "ca-app-pub-5760333663325751~9784636343");
    assert.equal(prodService.getActiveAdUnitId(), "ca-app-pub-5760333663325751/7482585256");

    const { controls, restore } = setupCapacitorAdMobWindow({});
    try {
      await prodService.initializeAndPreload();
      assert.equal(controls.initCalls[0]?.initializeForTesting, false);
      assert.equal(controls.prepareCalls[0]?.adId, "ca-app-pub-5760333663325751/7482585256");
      assert.equal(controls.prepareCalls[0]?.isTesting, false);
    } finally {
      restore();
    }
  });

  it("14. web/PWA con proxy Capacitor.Plugins.AdMob no se bloquea ni se identifica como Android nativo", async () => {
    const prevWindow = (globalThis as { window?: unknown }).window;
    let webShowCalled = false;

    (globalThis as { window?: unknown }).window = {
      Capacitor: {
        isNativePlatform: () => false,
        Plugins: {
          AdMob: {
            async initialize() {},
            async prepareRewardVideoAd() {
              return { adUnitId: "web-proxy" };
            },
            async showRewardVideoAd() {
              webShowCalled = true;
              return { type: "", amount: 0 };
            },
            async addListener() {
              return { remove: async () => {} };
            },
          },
        },
      },
    };

    try {
      const store = createMemoryStore();
      const credits = new CreditsRepository(store);
      await credits.seedBalanceForTests(2);
      const service = new RewardedAdService(credits);

      assert.equal(service.getMode(), "web_preview");
      assert.equal(await service.ensureInitialized(), false);
      assert.equal(await service.preloadRewardedAd(), false);

      const s = service.beginSession(800_000);
      assert.equal(s.ok, true);
      if (!s.ok) throw new Error("Expected session");

      const res = await service.executeNativeSession(s.session);
      assert.equal(res.outcome, "error");
      assert.equal(res.reasonCode, "pwa_unsupported");
      assert.equal(res.creditsGranted, 0);
      assert.equal(webShowCalled, false);
      assert.equal(service.isBusy(), false);
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });

  it("15. timeouts en prepare/show/init evitan que el botón quede cargando indefinidamente", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(1);

    const service = new RewardedAdService(credits, {
      isTestModeOverride: true,
      timeouts: {
        consentRequestMs: 25,
        consentFormMs: 25,
        sdkInitMs: 25,
        prepareAdMs: 30,
        presentAdMs: 30,
        postShowDismissGraceMs: 25,
        postShowMaxWaitMs: 60,
      },
    });

    // Hanging prepareRewardVideoAd must time out cleanly and release busy lock
    const hangPrepareMock = setupCapacitorAdMobWindow({
      prepareImpl: () => new Promise(() => {}),
    });
    try {
      const s = service.beginSession(900_000);
      if (!s.ok) throw new Error("Expected session");
      const r = await service.executeNativeSession(s.session);
      assert.equal(r.outcome, "error");
      assert.equal(r.creditsGranted, 0);
      assert.equal(service.isBusy(), false);
      assert.equal(hangPrepareMock.controls.activeListenerCount(), 0);
    } finally {
      hangPrepareMock.restore();
    }

    // Hanging showRewardVideoAd must also time out cleanly if Showed never fires
    const service2 = new RewardedAdService(credits, {
      isTestModeOverride: true,
      timeouts: {
        prepareAdMs: 30,
        presentAdMs: 30,
      },
    });
    const hangShowMock = setupCapacitorAdMobWindow({
      showImpl: () => new Promise(() => {}),
    });
    try {
      const s2 = service2.beginSession(910_000);
      if (!s2.ok) throw new Error("Expected session");
      const r2 = await service2.executeNativeSession(s2.session);
      assert.equal(r2.outcome, "error");
      assert.equal(r2.creditsGranted, 0);
      assert.equal(service2.isBusy(), false);
      assert.equal(hangShowMock.controls.activeListenerCount(), 0);
    } finally {
      hangShowMock.restore();
    }
  });

  it("16. si preloadRewardedAd está en curso al pulsar, reutiliza la precarga y no duplica prepareRewardVideoAd", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    const service = new RewardedAdService(credits, { isTestModeOverride: true });

    const { controls, restore } = setupCapacitorAdMobWindow({
      prepareImpl: async (opts) => {
        await new Promise((r) => setTimeout(r, 25));
        return { adUnitId: opts.adId };
      },
    });

    try {
      const preloadPromise = service.preloadRewardedAd();
      await new Promise((r) => setTimeout(r, 5));

      const s = service.beginSession(950_000);
      if (!s.ok) throw new Error("Expected session");
      const res = await service.executeNativeSession(s.session);
      await preloadPromise;

      assert.equal(controls.prepareCalls.length, 1);
      assert.equal(res.outcome, "earned_reward");
      assert.equal(res.creditsGranted, 1);
    } finally {
      restore();
    }
  });

  it("17. si se pierde el evento Dismissed tras showRewardVideoAd con recompensa, resuelve sin colgarse y acredita +1", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(0);
    const service = new RewardedAdService(credits, {
      isTestModeOverride: true,
      timeouts: {
        postShowDismissGraceMs: 25,
        postShowMaxWaitMs: 50,
      },
    });

    const { controls, restore } = setupCapacitorAdMobWindow({
      showImpl: async (_opts, emit) => {
        emit("onRewardedVideoAdShowed", {});
        emit("onRewardedVideoAdReward", { type: "credit", amount: 1 });
        // Intentionally omit onRewardedVideoAdDismissed to simulate dropped native bridge event
        return { type: "credit", amount: 1 };
      },
    });

    try {
      const s = service.beginSession(980_000);
      if (!s.ok) throw new Error("Expected session");
      const res = await service.executeNativeSession(s.session);
      assert.equal(res.outcome, "earned_reward");
      assert.equal(res.creditsGranted, 1);
      assert.equal(res.newBalance, 1);
      assert.equal(service.isBusy(), false);
      assert.equal(controls.activeListenerCount(), 0);
    } finally {
      restore();
    }
  });

  it("18. múltiples llamadas simultáneas a preloadRewardedAd comparten una única precarga e inicialización", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    const service = new RewardedAdService(credits, { isTestModeOverride: true });

    const { controls, restore } = setupCapacitorAdMobWindow({
      prepareImpl: async (opts) => {
        await new Promise((r) => setTimeout(r, 20));
        return { adUnitId: opts.adId };
      },
    });

    try {
      const [p1, p2, p3] = await Promise.all([
        service.preloadRewardedAd(),
        service.preloadRewardedAd(),
        service.preloadRewardedAd(),
      ]);

      assert.equal(p1, true);
      assert.equal(p2, true);
      assert.equal(p3, true);
      assert.equal(controls.initCalls.length, 1);
      assert.equal(controls.prepareCalls.length, 1);
      assert.equal(service.isAdPreloaded(), true);
    } finally {
      restore();
    }
  });

  it("19. un anuncio consumido no se reutiliza y las ejecuciones duplicadas de la misma sesión no crean otra instancia", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(0);
    const service = new RewardedAdService(credits, { isTestModeOverride: true });

    const { controls, restore } = setupCapacitorAdMobWindow({});
    try {
      assert.equal(await service.preloadRewardedAd(), true);
      assert.equal(service.isAdPreloaded(), true);
      assert.equal(controls.prepareCalls.length, 1);

      const s1 = service.beginSession(990_000);
      if (!s1.ok) throw new Error("Expected first session");

      const [r1, r1Dup] = await Promise.all([
        service.executeNativeSession(s1.session),
        service.executeNativeSession(s1.session),
      ]);

      assert.equal(r1.outcome, "earned_reward");
      assert.equal(r1.creditsGranted, 1);
      assert.equal(r1Dup.creditsGranted, 0);
      assert.equal(r1Dup.reasonCode, "duplicate");
      assert.equal(controls.showCalls.length, 1);
      assert.equal(service.isAdPreloaded(), false);

      // Next session must prepare a fresh ad instead of reusing the consumed one
      const s2 = service.beginSession(995_000);
      if (!s2.ok) throw new Error("Expected second session");
      const r2 = await service.executeNativeSession(s2.session);
      assert.equal(r2.outcome, "earned_reward");
      assert.equal(r2.creditsGranted, 1);
      assert.equal(controls.prepareCalls.length, 2);
      assert.equal(controls.showCalls.length, 2);
      assert.equal(await credits.getBalance(), 2);
    } finally {
      restore();
    }
  });

  it("20. si falla la precarga, limpia el estado y permite reintentar limpiamente sin conceder créditos", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(0);
    const service = new RewardedAdService(credits, { isTestModeOverride: true });

    let shouldFailPrepare = true;
    const { controls, restore } = setupCapacitorAdMobWindow({
      prepareImpl: async (opts) => {
        if (shouldFailPrepare) {
          throw new Error("Simulated load failure");
        }
        return { adUnitId: opts.adId };
      },
    });

    try {
      const failed = await service.preloadRewardedAd();
      assert.equal(failed, false);
      assert.equal(service.isAdPreloaded(), false);
      assert.equal(controls.prepareCalls.length, 1);

      shouldFailPrepare = false;
      const retried = await service.preloadRewardedAd();
      assert.equal(retried, true);
      assert.equal(service.isAdPreloaded(), true);
      assert.equal(controls.prepareCalls.length, 2);

      const s = service.beginSession(999_000);
      if (!s.ok) throw new Error("Expected session");
      const res = await service.executeNativeSession(s.session);
      assert.equal(res.outcome, "earned_reward");
      assert.equal(res.creditsGranted, 1);
      assert.equal(controls.initCalls.length, 1);
      assert.equal(await credits.getBalance(), 1);
    } finally {
      restore();
    }
  });

  it("21. integra estados UI (loading->showing->earned_reward), actualiza saldo inmediato y registra exactamente 1 transacción", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(0);
    const service = new RewardedAdService(credits, { isTestModeOverride: true });

    const observedStatuses: RewardedAdStatus[] = [];
    const observedBalances: number[] = [];
    const unsubStatus = service.subscribeStatus((status) => observedStatuses.push(status));
    const unsubCred = credits.subscribe((state) => observedBalances.push(state.balance));

    const { restore } = setupCapacitorAdMobWindow({});
    try {
      assert.equal(await service.preloadRewardedAd(), true);
      assert.equal(service.isAdPreloaded(), true);

      const s = service.beginSession(1_100_000, "collection_earn_credits");
      assert.equal(s.ok, true);
      if (!s.ok) throw new Error("Expected session");

      const res = await service.executeNativeSession(s.session);
      assert.equal(res.outcome, "earned_reward");
      assert.equal(res.creditsGranted, 1);
      assert.equal(res.newBalance, 1);
      assert.deepEqual(observedStatuses, ["loading", "showing", "earned_reward"]);
      assert.deepEqual(observedBalances, [1]);

      const txs = await credits.getTransactions();
      assert.equal(txs.length, 1);
      assert.equal(txs[0]?.reason, "rewarded_ad");
      assert.equal(txs[0]?.creditsAdded, 1);
      assert.equal(txs[0]?.balanceAfter, 1);

      const uiSuccess = mapRewardedCompletionToFeedback(res, COLLECTION_COPY.es);
      assert.equal(uiSuccess.kind, "success");
      assert.equal(uiSuccess.title, "Recompensa recibida");
      assert.equal(uiSuccess.text, "¡Has conseguido 1 crédito!");
    } finally {
      unsubStatus();
      unsubCred();
      restore();
    }
  });

  it("22. doble evento oficial de recompensa en la misma sesión concede solo +1 crédito y 1 sola transacción", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(2);
    const service = new RewardedAdService(credits, { isTestModeOverride: true });

    const { controls, restore } = setupCapacitorAdMobWindow({
      showImpl: async (_opts, emit) => {
        emit("onRewardedVideoAdShowed", {});
        emit("onRewardedVideoAdReward", { type: "credit", amount: 1 });
        emit("onRewardedVideoAdReward", { type: "credit", amount: 1 });
        emit("onRewardedVideoAdDismissed", {});
        return { type: "credit", amount: 1 };
      },
    });

    try {
      const s = service.beginSession(1_200_000);
      if (!s.ok) throw new Error("Expected session");
      const res = await service.executeNativeSession(s.session);

      assert.equal(res.outcome, "earned_reward");
      assert.equal(res.creditsGranted, 1);
      assert.equal(res.newBalance, 3);
      assert.equal(controls.showCalls.length, 1);

      const rewardTxs = (await credits.getTransactions()).filter((tx) => tx.reason === "rewarded_ad");
      assert.equal(rewardTxs.length, 1);
      assert.equal(rewardTxs[0]?.creditsAdded, 1);
    } finally {
      restore();
    }
  });

  it("23. cierre anticipado, apertura simple y error conceden 0 créditos y 0 transacciones mientras doble pulsación abre 1 sola sesión", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(5);

    // Case A: Ad opened (Showed) then dismissed without reward + double tap attempt while active
    const service = new RewardedAdService(credits, { isTestModeOverride: true });
    let resolveShow: (() => void) | null = null;
    const earlyMock = setupCapacitorAdMobWindow({
      showImpl: (_opts, emit) =>
        new Promise((resolve) => {
          emit("onRewardedVideoAdShowed", {});
          resolveShow = () => {
            emit("onRewardedVideoAdDismissed", {});
            resolve(undefined);
          };
        }),
    });

    try {
      const s1 = service.beginSession(1_300_000);
      assert.equal(s1.ok, true);
      if (!s1.ok) throw new Error("Expected session");

      const execPromise = service.executeNativeSession(s1.session);
      // Double tap while ad is loading/showing must be rejected immediately
      const secondTap = service.beginSession(1_300_010);
      assert.equal(secondTap.ok, false);
      if (!secondTap.ok) {
        assert.equal(secondTap.reason, "busy");
      }

      // Wait until showImpl registers resolveShow
      for (let i = 0; i < 20 && !resolveShow; i += 1) {
        await new Promise((r) => setTimeout(r, 5));
      }
      assert.ok(resolveShow, "Expected ad presentation to start");
      (resolveShow as () => void)();

      const res = await execPromise;
      assert.equal(res.outcome, "dismissed_early");
      assert.equal(res.creditsGranted, 0);
      assert.equal(earlyMock.controls.showCalls.length, 1);
      assert.equal(await credits.getBalance(), 5);
      assert.equal(
        (await credits.getTransactions()).filter((tx) => tx.reason === "rewarded_ad").length,
        0
      );
    } finally {
      earlyMock.restore();
    }

    // Case B: Load/show error yields 0 credits and maps to distinct loadErrorMsg in UI
    const serviceErr = new RewardedAdService(credits, { isTestModeOverride: true });
    const errMock = setupCapacitorAdMobWindow({
      prepareImpl: async () => {
        throw new Error("Creative decode failure");
      },
    });
    try {
      const sErr = serviceErr.beginSession(1_350_000);
      if (!sErr.ok) throw new Error("Expected error session");
      const errRes = await serviceErr.executeNativeSession(sErr.session);
      assert.equal(errRes.outcome, "error");
      assert.equal(errRes.creditsGranted, 0);
      assert.equal(await credits.getBalance(), 5);

      const errFeedback = mapRewardedCompletionToFeedback(errRes, COLLECTION_COPY.es);
      assert.equal(errFeedback.kind, "error");
      assert.equal(errFeedback.text, COLLECTION_COPY.es.creditsModal.loadErrorMsg);
      assert.equal(errFeedback.canRetry, true);
    } finally {
      errMock.restore();
    }
  });

  it("24. mapea todos los estados UI requeridos en los 5 idiomas y mantiene PWA segura sin SDK nativo", async () => {
    for (const locale of ["es", "en", "fr", "eu", "pt"] as const) {
      const pack = COLLECTION_COPY[locale].creditsModal;
      assert.ok(pack.watchRewardedCta(1).length > 0);
      assert.ok(pack.preparingAdStatus.length > 0);
      assert.ok(pack.adAvailableStatus.length > 0);
      assert.ok(pack.showingAdStatus.length > 0);
      assert.ok(pack.rewardReceivedTitle.length > 0);
      assert.ok(pack.noFillMsg.length > 0);
      assert.ok(pack.loadErrorMsg.length > 0);
      assert.ok(pack.retryAdCta.length > 0);
    }

    const noFillFeedback = mapRewardedCompletionToFeedback(
      {
        outcome: "no_fill",
        creditsGranted: 0,
        newBalance: 0,
        mode: "native_android",
        adUnitId: AD_CONFIG.androidTestRewardedUnitId,
        adType: "rewarded_video",
        placement: "collection_earn_credits",
        reasonCode: "no_fill",
      },
      COLLECTION_COPY.es
    );
    assert.equal(noFillFeedback.kind, "error");
    assert.equal(noFillFeedback.text, "Ahora mismo no hay anuncios disponibles. Inténtalo más tarde");
    assert.equal(noFillFeedback.canRetry, true);

    const pwaFeedback = mapRewardedCompletionToFeedback(
      {
        outcome: "error",
        creditsGranted: 0,
        newBalance: 0,
        mode: "web_preview",
        adUnitId: AD_CONFIG.androidTestRewardedUnitId,
        adType: "rewarded_video",
        placement: "collection_earn_credits",
        reasonCode: "pwa_unsupported",
      },
      COLLECTION_COPY.es
    );
    assert.equal(pwaFeedback.kind, "info");
    assert.ok(pwaFeedback.text.toLowerCase().includes("android"));
    assert.equal(pwaFeedback.canRetry, false);
  });

  it("25. UMP aceptado permite anuncios sin repetir solicitudes innecesarias; consentimiento rechazado o limitado bloquea anuncios", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(0);

    // Scenario A: Consent accepted (OBTAINED, canRequestAds=true)
    const serviceAccepted = new RewardedAdService(credits, { isTestModeOverride: true });
    const acceptedMock = setupCapacitorAdMobWindow({
      consentInfo: {
        status: "OBTAINED",
        isConsentFormAvailable: true,
        canRequestAds: true,
        privacyOptionsRequirementStatus: "REQUIRED",
      },
    });
    try {
      assert.equal(await serviceAccepted.preloadRewardedAd(), true);
      assert.equal(await serviceAccepted.ensureInitialized(), true);
      // Subsequent consent check reuses already-resolved valid consent without re-prompting UMP
      await serviceAccepted.ensureConsentGathered();
      assert.equal(acceptedMock.controls.consentRequests, 1);
      assert.equal(acceptedMock.controls.consentFormsShown, 0);
      assert.equal(acceptedMock.controls.prepareCalls[0]?.npa, false);

      const s = serviceAccepted.beginSession(1_400_000);
      if (!s.ok) throw new Error("Expected session");
      const res = await serviceAccepted.executeNativeSession(s.session);
      assert.equal(res.outcome, "earned_reward");
      assert.equal(res.creditsGranted, 1);
      assert.equal(acceptedMock.controls.consentRequests, 1);
    } finally {
      acceptedMock.restore();
    }

    // Scenario B: Consent denied or limited (canRequestAds=false) blocks initialization & ad requests
    const serviceLimited = new RewardedAdService(credits, { isTestModeOverride: true });
    const limitedMock = setupCapacitorAdMobWindow({
      consentInfo: {
        status: "OBTAINED",
        isConsentFormAvailable: true,
        canRequestAds: false,
        privacyOptionsRequirementStatus: "REQUIRED",
      },
    });
    try {
      assert.equal(await serviceLimited.ensureInitialized(), false);
      assert.equal(await serviceLimited.preloadRewardedAd(), false);
      assert.equal(limitedMock.controls.initCalls.length, 0);
      assert.equal(limitedMock.controls.prepareCalls.length, 0);

      const s = serviceLimited.beginSession(1_410_000);
      if (!s.ok) throw new Error("Expected session");
      const res = await serviceLimited.executeNativeSession(s.session);
      assert.equal(res.outcome, "error");
      assert.equal(res.reasonCode, "consent_required");
      assert.equal(res.creditsGranted, 0);
      assert.equal(limitedMock.controls.showCalls.length, 0);
      assert.equal(await credits.getBalance(), 1);
    } finally {
      limitedMock.restore();
    }
  });

  it("26. formulario UMP no disponible o error de actualización de consentimiento bloquean solicitudes de anuncios de forma segura", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(2);

    // Scenario A: Consent REQUIRED, form unavailable (isConsentFormAvailable=false, canRequestAds=false)
    const serviceNoForm = new RewardedAdService(credits, { isTestModeOverride: true });
    const noFormMock = setupCapacitorAdMobWindow({
      consentInfo: {
        status: "REQUIRED",
        isConsentFormAvailable: false,
        canRequestAds: false,
        privacyOptionsRequirementStatus: "NOT_REQUIRED",
      },
    });
    try {
      assert.equal(await serviceNoForm.preloadRewardedAd(), false);
      assert.equal(noFormMock.controls.consentFormsShown, 0);
      assert.equal(noFormMock.controls.initCalls.length, 0);
      assert.equal(noFormMock.controls.prepareCalls.length, 0);

      const s = serviceNoForm.beginSession(1_500_000);
      if (!s.ok) throw new Error("Expected session");
      const res = await serviceNoForm.executeNativeSession(s.session);
      assert.equal(res.outcome, "error");
      assert.equal(res.reasonCode, "consent_required");
      assert.equal(res.creditsGranted, 0);
      assert.equal(noFormMock.controls.showCalls.length, 0);
    } finally {
      noFormMock.restore();
    }

    // Scenario B: Error updating consent after prior denied state still blocks ad execution
    let failConsentRefresh = false;
    const serviceUpdateErr = new RewardedAdService(credits, { isTestModeOverride: true });
    const prevWindow = (globalThis as { window?: unknown }).window;
    let initCalls = 0;
    let prepareCalls = 0;
    let showCalls = 0;

    (globalThis as { window?: unknown }).window = {
      Capacitor: {
        Plugins: {
          AdMob: {
            async initialize() {
              initCalls += 1;
            },
            async requestConsentInfo(): Promise<CapacitorConsentInfo> {
              if (failConsentRefresh) {
                throw new Error("Consent update network error");
              }
              return {
                status: "REQUIRED",
                isConsentFormAvailable: false,
                canRequestAds: false,
                privacyOptionsRequirementStatus: "NOT_REQUIRED",
              };
            },
            async prepareRewardVideoAd() {
              prepareCalls += 1;
              return {};
            },
            async showRewardVideoAd() {
              showCalls += 1;
              return { type: "credit", amount: 1 };
            },
          },
        },
      },
    };

    try {
      assert.equal(await serviceUpdateErr.ensureInitialized(), false);
      failConsentRefresh = true;
      const s = serviceUpdateErr.beginSession(1_510_000);
      if (!s.ok) throw new Error("Expected session");
      const res = await serviceUpdateErr.executeNativeSession(s.session);
      assert.equal(res.outcome, "error");
      assert.equal(res.reasonCode, "consent_required");
      assert.equal(res.creditsGranted, 0);
      assert.equal(initCalls, 0);
      assert.equal(prepareCalls, 0);
      assert.equal(showCalls, 0);
      assert.equal(await credits.getBalance(), 2);
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });

  it("27. reabrir opciones de privacidad invalida anuncio precargado y bloquea anuncios si el usuario revoca el consentimiento", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(0);
    const service = new RewardedAdService(credits, { isTestModeOverride: true });

    let currentConsent: CapacitorConsentInfo = {
      status: "OBTAINED",
      isConsentFormAvailable: true,
      canRequestAds: true,
      privacyOptionsRequirementStatus: "REQUIRED",
    };

    const listeners = new Map<string, Set<(info: Record<string, unknown>) => void>>();
    let privacyFormsShown = 0;
    let prepareCalls = 0;
    let showCalls = 0;
    const consentEvents: Array<CapacitorConsentInfo | null> = [];
    const unsubConsent = service.subscribeConsent((info) => consentEvents.push(info));

    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      Capacitor: {
        Plugins: {
          AdMob: {
            async initialize() {},
            async requestConsentInfo() {
              return currentConsent;
            },
            async showPrivacyOptionsForm() {
              privacyFormsShown += 1;
              // Simulate user revoking consent inside UMP Privacy Options sheet
              currentConsent = {
                status: "REQUIRED",
                isConsentFormAvailable: true,
                canRequestAds: false,
                privacyOptionsRequirementStatus: "REQUIRED",
              };
            },
            async showConsentForm() {
              return currentConsent;
            },
            async prepareRewardVideoAd(opts: Record<string, unknown>) {
              prepareCalls += 1;
              for (const fn of listeners.get("onRewardedVideoAdLoaded") ?? []) {
                fn({ adUnitId: opts.adId });
              }
              return { adUnitId: opts.adId };
            },
            async showRewardVideoAd() {
              showCalls += 1;
              return { type: "credit", amount: 1 };
            },
            async addListener(eventName: string, fn: (info: Record<string, unknown>) => void) {
              const set = listeners.get(eventName) ?? new Set();
              set.add(fn);
              listeners.set(eventName, set);
              return { remove: async () => void set.delete(fn) };
            },
          },
        },
      },
    };

    try {
      assert.equal(await service.preloadRewardedAd(), true);
      assert.equal(service.isAdPreloaded(), true);
      assert.equal(prepareCalls, 1);
      assert.equal(service.isPrivacyOptionsRequired(), true);

      const opened = await service.openPrivacyOptionsForm();
      assert.equal(opened, true);
      assert.equal(privacyFormsShown, 1);
      assert.equal(service.isAdPreloaded(), false);
      assert.equal(service.getConsentSummary()?.canRequestAds, false);
      assert.equal(service.shouldRequestNonPersonalizedAds(), true);
      assert.equal(consentEvents[consentEvents.length - 1]?.canRequestAds, false);

      // Once consent is revoked, preloading and showing must remain blocked
      assert.equal(await service.preloadRewardedAd(), false);
      assert.equal(prepareCalls, 1);

      const s = service.beginSession(1_600_000);
      if (!s.ok) throw new Error("Expected session");
      const res = await service.executeNativeSession(s.session);
      assert.equal(res.outcome, "error");
      assert.equal(res.reasonCode, "consent_required");
      assert.equal(res.creditsGranted, 0);
      assert.equal(showCalls, 0);
    } finally {
      unsubConsent();
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });

  it("28. compatibilidad PWA bajo UMP y privacidad: nunca invoca requestConsentInfo, formularios ni AdMob nativo en navegador", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(3);

    const prevWindow = (globalThis as { window?: unknown }).window;
    let nativeCalls = 0;

    (globalThis as { window?: unknown }).window = {
      Capacitor: {
        isNativePlatform: () => false,
        Plugins: {
          AdMob: {
            async initialize() {
              nativeCalls += 1;
            },
            async requestConsentInfo() {
              nativeCalls += 1;
              return {
                status: "REQUIRED",
                isConsentFormAvailable: true,
                canRequestAds: false,
                privacyOptionsRequirementStatus: "REQUIRED",
              };
            },
            async showConsentForm() {
              nativeCalls += 1;
              return {};
            },
            async showPrivacyOptionsForm() {
              nativeCalls += 1;
            },
            async prepareRewardVideoAd() {
              nativeCalls += 1;
              return {};
            },
            async showRewardVideoAd() {
              nativeCalls += 1;
              return {};
            },
          },
        },
      },
    };

    try {
      const pwaService = new RewardedAdService(credits);
      assert.equal(pwaService.getMode(), "web_preview");
      assert.equal(await pwaService.ensureConsentGathered(), null);
      assert.equal(await pwaService.openPrivacyOptionsForm(), false);
      assert.equal(await pwaService.ensureInitialized(), false);
      assert.equal(await pwaService.preloadRewardedAd(), false);

      const s = pwaService.beginSession(1_700_000);
      if (!s.ok) throw new Error("Expected session");
      const res = await pwaService.executeNativeSession(s.session);
      assert.equal(res.outcome, "error");
      assert.equal(res.reasonCode, "pwa_unsupported");
      assert.equal(res.creditsGranted, 0);
      assert.equal(nativeCalls, 0);
      assert.equal(await credits.getBalance(), 3);
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });

  it("29. valida estrictamente payload de recompensa v8.5.1, REWARDED_AD_ALREADY_SHOWING y adUnitId real devuelto por prepareRewardVideoAd", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(4);

    // Case A: empty/zero/invalid amount in Rewarded event must NEVER grant credits
    const invalidRewardService = new RewardedAdService(credits, { isTestModeOverride: true });
    const invalidMock = setupCapacitorAdMobWindow({
      showImpl: async (_opts, emit) => {
        emit("onRewardedVideoAdShowed", {});
        emit("onRewardedVideoAdReward", {});
        emit("onRewardedVideoAdReward", { type: "credit", amount: 0 });
        emit("onRewardedVideoAdReward", { type: "credit", amount: Number.NaN });
        emit("onRewardedVideoAdDismissed", {});
        return { type: "credit", amount: 0 };
      },
    });
    try {
      const s = invalidRewardService.beginSession(1_800_000);
      if (!s.ok) throw new Error("Expected session");
      const res = await invalidRewardService.executeNativeSession(s.session);
      assert.equal(res.outcome, "dismissed_early");
      assert.equal(res.creditsGranted, 0);
      assert.equal(await credits.getBalance(), 4);
    } finally {
      invalidMock.restore();
    }

    // Case B: REWARDED_AD_ALREADY_SHOWING error code maps to already_showing and grants 0 credits
    const alreadyShowingService = new RewardedAdService(credits, { isTestModeOverride: true });
    const alreadyMock = setupCapacitorAdMobWindow({
      showImpl: async () => {
        const err = new Error("An ad is already showing") as Error & { code?: string };
        err.code = "REWARDED_AD_ALREADY_SHOWING";
        throw err;
      },
    });
    try {
      const s = alreadyShowingService.beginSession(1_810_000);
      if (!s.ok) throw new Error("Expected session");
      const res = await alreadyShowingService.executeNativeSession(s.session);
      assert.equal(res.outcome, "error");
      assert.equal(res.reasonCode, "already_showing");
      assert.equal(res.creditsGranted, 0);
      assert.equal(await credits.getBalance(), 4);
    } finally {
      alreadyMock.restore();
    }

    // Case C: prepareRewardVideoAd returns loaded AdLoadInfo.adUnitId -> showRewardVideoAd uses that exact key
    const adIdMatchService = new RewardedAdService(credits, { isTestModeOverride: false });
    const loadedUnitId = "ca-app-pub-5760333663325751/7482585256";
    const matchMock = setupCapacitorAdMobWindow({
      prepareImpl: async () => ({ adUnitId: loadedUnitId }),
    });
    try {
      assert.equal(await adIdMatchService.preloadRewardedAd(), true);
      const s = adIdMatchService.beginSession(1_820_000);
      if (!s.ok) throw new Error("Expected session");
      const res = await adIdMatchService.executeNativeSession(s.session);
      assert.equal(res.outcome, "earned_reward");
      assert.equal(res.creditsGranted, 1);
      assert.equal(matchMock.controls.showCalls[0]?.adId, loadedUnitId);
      assert.equal(await credits.getBalance(), 5);
    } finally {
      matchMock.restore();
    }
  });
});
