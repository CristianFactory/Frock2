import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  AD_CONFIG,
  AD_PLACEMENTS,
  FLOCK_ADMOB_APP_ID,
  FLOCK_ADMOB_REWARDED_UNIT_ID,
  normalizeAdMobId,
} from "../../ads/adConfig";
import { RewardedAdService } from "../../ads/rewardedAdService";
import { KeyValueBackupAdapter, validateBackupPayload } from "../../backup/backupService";
import {
  CreditsRepository,
  InsufficientCreditsError,
} from "../../credits/creditsRepository";
import type { KeyValueStore } from "../../database/flockRepository";
import type { SupportedLocale } from "../../models";
import { COLLECTION_COPY } from "../../../i18n/collectionCopy";
import { SUPPORTED_LANGUAGES } from "../../../i18n/I18nProvider";
import { FLOCK_UI_COPY } from "../../../i18n/uiCopy";
import {
  CHICKEN_BREEDS_CATALOG,
  getBreedIllustrationUrl,
  getBreedsCatalogUi,
  getLocalizedBreed,
} from "../breedsCatalog";
import { COLLECTION_CONFIG } from "../collectionConfig";
import {
  CollectionRepository,
  computeCollectionProgress,
} from "../collectionRepository";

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

describe("Mi colección — 50 Chicken Breeds, Credits, Ads & Badges", () => {
  it("loads exactly 50 unique breeds with 1:1 existing PNG illustrations", () => {
    assert.equal(CHICKEN_BREEDS_CATALOG.length, 50);

    const ids = new Set<string>();
    const imageFiles = new Set<string>();
    const names = new Set<string>();

    for (const breed of CHICKEN_BREEDS_CATALOG) {
      assert.ok(!ids.has(breed.id), `Duplicate breed id: ${breed.id}`);
      assert.ok(!imageFiles.has(breed.imageFile), `Duplicate imageFile: ${breed.imageFile}`);
      assert.ok(!names.has(breed.name.toLowerCase()), `Duplicate name: ${breed.name}`);

      ids.add(breed.id);
      imageFiles.add(breed.imageFile);
      names.add(breed.name.toLowerCase());

      // Verify actual transparent PNG illustration exists on disk in public/flock-collection/
      assert.ok(breed.imageFile.endsWith(".png"), `Expected PNG illustration for ${breed.id}`);
      const pngDiskPath = path.resolve(
        process.cwd(),
        "public",
        "flock-collection",
        breed.imageFile
      );
      assert.ok(fs.existsSync(pngDiskPath), `Missing PNG asset: ${pngDiskPath}`);
      const url = getBreedIllustrationUrl(breed);
      assert.ok(url.startsWith("/flock-collection/illustrations/chicken_"));
      assert.ok(url.endsWith(".png"));
    }

    // Verify key sheet 4 & 5 ID alignments
    assert.equal(CHICKEN_BREEDS_CATALOG[30].name, "Ayam Cemani");
    assert.equal(CHICKEN_BREEDS_CATALOG[33].name, "Chabo");
    assert.equal(CHICKEN_BREEDS_CATALOG[35].name, "Dorking");
    assert.equal(CHICKEN_BREEDS_CATALOG[40].name, "Vorwerk");
    assert.equal(CHICKEN_BREEDS_CATALOG[48].name, "Jersey Giant");
    assert.equal(CHICKEN_BREEDS_CATALOG[49].name, "Norwegian Jaerhon");
  });

  it("supports all 5 languages (ES, FR, EN, EU, PT) across breeds, collection UI, and app UI", () => {
    const locales: SupportedLocale[] = ["es", "fr", "en", "eu", "pt"];
    assert.deepEqual(
      SUPPORTED_LANGUAGES.map((l) => l.code),
      locales
    );

    for (const locale of locales) {
      assert.ok(FLOCK_UI_COPY[locale]);
      assert.ok(COLLECTION_COPY[locale]);
      const catalogUi = getBreedsCatalogUi(locale);
      assert.ok(catalogUi.collectionTitle.length > 0);
      assert.ok(catalogUi.fields.curiosity.length > 0);

      for (const breed of CHICKEN_BREEDS_CATALOG) {
        const localized = getLocalizedBreed(breed, locale);
        assert.ok(localized.name.length > 0);
        assert.ok(localized.description.length > 0);
        assert.ok(localized.appearance.length > 0);
        assert.ok(localized.plumage.length > 0);
        assert.ok(localized.weightKg.length > 0);
        assert.ok(localized.temperament.length > 0);
        assert.ok(localized.annualEggs.length > 0);
        assert.ok(localized.eggColor.length > 0);
        assert.ok(localized.curiosity.length > 0);
      }
    }
  });

  it("deducts exact unlock cost (10 credits), persists unlock date, blocks negative balance and double-charging", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(15);
    const collection = new CollectionRepository(store, credits);

    const first = await collection.unlockBreedWithCredits("chicken_001");
    assert.equal(first.alreadyUnlocked, false);
    assert.equal(first.creditsSpent, COLLECTION_CONFIG.unlockCostCredits);
    assert.equal(first.creditBalanceAfter, 5);
    assert.equal(first.progress.unlockedCount, 1);
    assert.equal(first.progress.pendingCount, 49);
    assert.ok(first.unlockedAt.length > 0);

    // Re-unlocking same breed must NEVER charge again
    const retrySame = await collection.unlockBreedWithCredits("chicken_001");
    assert.equal(retrySame.alreadyUnlocked, true);
    assert.equal(retrySame.creditsSpent, 0);
    assert.equal(retrySame.creditBalanceAfter, 5);

    // Insufficient credits (< 10) must reject and keep balance non-negative
    await assert.rejects(
      () => collection.unlockBreedWithCredits("chicken_002"),
      (err: unknown) => err instanceof InsufficientCreditsError
    );
    assert.equal(await credits.getBalance(), 5);

    // Simultaneous double-tap protection on the same breed
    await credits.seedBalanceForTests(30);
    const [tapA, tapB] = await Promise.all([
      collection.unlockBreedWithCredits("chicken_003"),
      collection.unlockBreedWithCredits("chicken_003"),
    ]);
    assert.equal(tapA.breedId, "chicken_003");
    assert.equal(tapB.breedId, "chicken_003");
    // Only 10 credits charged across both concurrent taps
    assert.equal(await credits.getBalance(), 20);

    // Persistence across fresh repository instance
    const reloadedCollection = new CollectionRepository(store, credits);
    const reloadedState = await reloadedCollection.getState();
    assert.ok(reloadedState.unlocked["chicken_001"]);
    assert.ok(reloadedState.unlocked["chicken_003"]);
    assert.equal(computeCollectionProgress(reloadedState).unlockedCount, 2);
  });

  it("awards permanent milestone badges at 10, 25, and 50 unlocked breeds with 0 bonus credits", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(500); // exact cost for 50 unlocks = 50 * 10 = 500
    const collection = new CollectionRepository(store, credits);

    // Unlock 1..9 -> 0 badges
    for (let i = 0; i < 9; i++) {
      const res = await collection.unlockBreedWithCredits(CHICKEN_BREEDS_CATALOG[i].id);
      assert.equal(res.newlyEarnedBadges.length, 0);
    }

    // Unlock #10 -> Explorer badge, 0 extra credits
    const at10 = await collection.unlockBreedWithCredits(CHICKEN_BREEDS_CATALOG[9].id);
    assert.deepEqual(
      at10.newlyEarnedBadges.map((b) => b.badgeId),
      ["explorer"]
    );
    assert.equal(await credits.getBalance(), 400);

    // Unlock 11..24
    for (let i = 10; i < 24; i++) {
      const res = await collection.unlockBreedWithCredits(CHICKEN_BREEDS_CATALOG[i].id);
      assert.equal(res.newlyEarnedBadges.length, 0);
    }

    // Unlock #25 -> Expert badge, 0 extra credits
    const at25 = await collection.unlockBreedWithCredits(CHICKEN_BREEDS_CATALOG[24].id);
    assert.deepEqual(
      at25.newlyEarnedBadges.map((b) => b.badgeId),
      ["expert"]
    );
    assert.equal(await credits.getBalance(), 250);

    // Unlock 26..49
    for (let i = 25; i < 49; i++) {
      const res = await collection.unlockBreedWithCredits(CHICKEN_BREEDS_CATALOG[i].id);
      assert.equal(res.newlyEarnedBadges.length, 0);
    }

    // Unlock #50 -> Poultry Master badge, 0 extra credits (balance reaches 0)
    const at50 = await collection.unlockBreedWithCredits(CHICKEN_BREEDS_CATALOG[49].id);
    assert.deepEqual(
      at50.newlyEarnedBadges.map((b) => b.badgeId),
      ["poultry_master"]
    );
    assert.equal(at50.progress.unlockedCount, 50);
    assert.equal(at50.progress.pendingCount, 0);
    assert.equal(await credits.getBalance(), 0);

    const finalState = await collection.getState();
    assert.ok(finalState.badges.explorer?.earnedAt);
    assert.ok(finalState.badges.expert?.earnedAt);
    assert.ok(finalState.badges.poultry_master?.earnedAt);
  });

  it("enforces all 13 mandatory credit, AdMob rewarded ad, history, offline persistence, and rollback rules", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    const collection = new CollectionRepository(store, credits);
    const adService = new RewardedAdService(credits);

    // Always uses official Google AdMob test IDs in test/dev environments
    assert.equal(adService.isUsingTestAds(), true);
    assert.equal(adService.getActiveAppId(), AD_CONFIG.androidTestAppId);
    assert.equal(adService.getActiveAdUnitId(), AD_CONFIG.androidTestRewardedUnitId);
    assert.equal(COLLECTION_CONFIG.rewardedAdCredits, 1);
    assert.equal(COLLECTION_CONFIG.unlockCostCredits, 10);

    // 1. Initial balance 0 credits
    await credits.seedBalanceForTests(0);
    assert.equal(await credits.getBalance(), 0);
    assert.equal((await credits.getTransactions()).length, 0);

    // 8. Closing ad early grants 0 credits and writes 0 history entries
    const earlySession = adService.beginSession(1_000_000);
    assert.equal(earlySession.ok, true);
    if (!earlySession.ok) throw new Error("Expected session");
    const earlyRes = await adService.completeSession(
      earlySession.session.sessionId,
      "dismissed_early"
    );
    assert.equal(earlyRes.creditsGranted, 0);
    assert.equal(earlyRes.newBalance, 0);
    assert.equal((await credits.getTransactions()).length, 0);

    // 2. Completing 1 rewarded ad grants exactly +1 credit
    const firstAd = adService.beginSession(1_001_000);
    assert.equal(firstAd.ok, true);
    if (!firstAd.ok) throw new Error("Expected session");
    const firstAdRes = await adService.completeSession(
      firstAd.session.sessionId,
      "earned_reward",
      undefined,
      "admob_cb_001"
    );
    assert.equal(firstAdRes.outcome, "earned_reward");
    assert.equal(firstAdRes.creditsGranted, 1);
    assert.equal(firstAdRes.newBalance, 1);

    // 10. Duplicate callback / replay (same sessionId or same external claimId) grants 0 extra credits
    const dupSameSession = await adService.completeSession(
      firstAd.session.sessionId,
      "earned_reward",
      undefined,
      "admob_cb_001"
    );
    assert.equal(dupSameSession.creditsGranted, 0);
    assert.equal(await credits.getBalance(), 1);

    const nextAdWithDupClaim = adService.beginSession(1_002_000);
    assert.equal(nextAdWithDupClaim.ok, true);
    if (!nextAdWithDupClaim.ok) throw new Error("Expected session");
    const dupClaimRes = await adService.completeSession(
      nextAdWithDupClaim.session.sessionId,
      "earned_reward",
      undefined,
      "admob_cb_001"
    );
    assert.equal(dupClaimRes.creditsGranted, 0);
    assert.equal(await credits.getBalance(), 1);

    // 3. Completing 10 more consecutive ads (no artificial daily cap) -> +10 credits (total 11)
    for (let i = 1; i <= 10; i++) {
      const s = adService.beginSession(1_010_000 + i * 100);
      assert.equal(s.ok, true);
      if (!s.ok) throw new Error(`Expected ad session #${i}`);
      const r = await adService.completeSession(s.session.sessionId, "earned_reward");
      assert.equal(r.creditsGranted, 1);
      assert.equal(r.newBalance, 1 + i);
    }
    assert.equal(await credits.getBalance(), 11);

    // 4. Unlock 1 breed (chicken_001 Sussex) -> deducts exactly 10 credits (balance 11 -> 1)
    const unlockSussex = await collection.unlockBreedWithCredits("chicken_001");
    assert.equal(unlockSussex.creditsSpent, 10);
    assert.equal(unlockSussex.creditBalanceAfter, 1);
    assert.equal(await credits.getBalance(), 1);

    // 5. Attempting to unlock without enough credits (balance = 1 < 10) fails & stays non-negative
    await assert.rejects(
      () => collection.unlockBreedWithCredits("chicken_002"),
      (err: unknown) => err instanceof InsufficientCreditsError
    );
    assert.equal(await credits.getBalance(), 1);

    // 6. Attempting to unlock an already unlocked breed (chicken_001) charges 0
    const retrySussex = await collection.unlockBreedWithCredits("chicken_001");
    assert.equal(retrySussex.alreadyUnlocked, true);
    assert.equal(retrySussex.creditsSpent, 0);
    assert.equal(await credits.getBalance(), 1);

    // 7. Rapid multi-taps on unlock button charge only once
    await credits.grantCredits(9, "adjustment", "topup_for_tap_test"); // balance = 10
    const [t1, t2, t3] = await Promise.all([
      collection.unlockBreedWithCredits("chicken_002"),
      collection.unlockBreedWithCredits("chicken_002"),
      collection.unlockBreedWithCredits("chicken_002"),
    ]);
    assert.equal(t1.breedId, "chicken_002");
    assert.equal(t2.breedId, "chicken_002");
    assert.equal(t3.breedId, "chicken_002");
    assert.equal(await credits.getBalance(), 0);

    // 9. Simulate no_fill -> 0 credits, no ledger entry, cooldown blocks repetitive requests
    const noFillSess = adService.beginSession(2_000_000);
    assert.equal(noFillSess.ok, true);
    if (!noFillSess.ok) throw new Error("Expected session");
    const noFillRes = await adService.completeSession(noFillSess.session.sessionId, "no_fill");
    assert.equal(noFillRes.outcome, "no_fill");
    assert.equal(noFillRes.creditsGranted, 0);
    assert.equal(await credits.getBalance(), 0);

    const immediateRetry = adService.beginSession(Date.now());
    assert.equal(immediateRetry.ok, false);
    if (!immediateRetry.ok) {
      assert.equal(immediateRetry.reason, "cooldown");
    }

    // 11, 12 & 13. Reopen OILOAK (fresh repository instances, offline local store) -> balance, unlocks & history persist
    const reopenedCredits = new CreditsRepository(store);
    const reopenedCollection = new CollectionRepository(store, reopenedCredits);
    assert.equal(await reopenedCredits.getBalance(), 0);
    const reopenedState = await reopenedCollection.getState();
    assert.ok(reopenedState.unlocked["chicken_001"]);
    assert.ok(reopenedState.unlocked["chicken_002"]);
    assert.equal(computeCollectionProgress(reopenedState).unlockedCount, 2);

    const txs = await reopenedCredits.getTransactions();
    // 11 rewarded ads (+1), 2 breed unlocks (-10), 1 adjustment (+9) = 14 ledger entries
    assert.equal(txs.length, 14);
    const sussexTx = txs.find((t) => t.reason === "breed_unlock" && t.referenceId === "chicken_001");
    assert.ok(sussexTx);
    assert.equal(sussexTx.creditsDeducted, 10);
    assert.equal(sussexTx.creditsAdded, 0);
    assert.equal(sussexTx.balanceAfter, 1);
    assert.ok(sussexTx.createdAt.length > 0);
  });

  it("rolls back credit spend if persisting breed unlock fails so no credits are lost", async () => {
    const map = new Map<string, string>();
    const flakyStore: KeyValueStore = {
      async getItem(key) {
        return map.has(key) ? map.get(key)! : null;
      },
      async setItem(key, value) {
        if (key === "flock:chicken_collection:v1") {
          throw new Error("Simulated storage write error");
        }
        map.set(key, value);
      },
    };
    const credits = new CreditsRepository(flakyStore);
    await credits.seedBalanceForTests(15);
    const collection = new CollectionRepository(flakyStore, credits);

    await assert.rejects(() => collection.unlockBreedWithCredits("chicken_005"));
    assert.equal(await credits.getBalance(), 15);
  });

  it("includes collection unlocks, badges, and credits in JSON backup export/restore/merge", async () => {
    const storeA = createMemoryStore();
    const creditsA = new CreditsRepository(storeA);
    await creditsA.seedBalanceForTests(30);
    const collectionA = new CollectionRepository(storeA, creditsA);
    await collectionA.unlockBreedWithCredits("chicken_001");
    await collectionA.unlockBreedWithCredits("chicken_004");

    const backupA = new KeyValueBackupAdapter(storeA);
    const payload = await backupA.createFullBackup();
    const validated = validateBackupPayload(JSON.stringify(payload));
    assert.ok(validated.data.chickenCollection?.unlocked["chicken_001"]);
    assert.ok(validated.data.chickenCollection?.unlocked["chicken_004"]);
    assert.equal(validated.data.creditsState?.balance, 10);

    // Restore into clean storeB
    const storeB = createMemoryStore();
    const backupB = new KeyValueBackupAdapter(storeB);
    await backupB.restoreFullBackup(validated);

    const creditsB = new CreditsRepository(storeB);
    const collectionB = new CollectionRepository(storeB, creditsB);
    const restoredState = await collectionB.getState();
    assert.equal(await creditsB.getBalance(), 10);
    assert.ok(restoredState.unlocked["chicken_001"]);
    assert.ok(restoredState.unlocked["chicken_004"]);
    assert.equal(computeCollectionProgress(restoredState).unlockedCount, 2);

    // Non-duplicate merge preserves existing and adds missing breeds only once
    await collectionB.unlockBreedWithCredits("chicken_002"); // spend 10 -> 0 left
    const mergeResult = await backupA.importNonDuplicateData(
      await backupB.createFullBackup()
    );
    assert.equal(mergeResult.addedRecords, 1); // only chicken_002 added to storeA
    const mergedAState = await collectionA.getState();
    assert.equal(computeCollectionProgress(mergedAState).unlockedCount, 3);
  });

  it("configura los IDs oficiales de AdMob para OILOAK, normaliza prefijos y declara tipo y emplazamiento", () => {
    assert.equal(FLOCK_ADMOB_APP_ID, "ca-app-pub-5760333663325751~9784636343");
    assert.equal(FLOCK_ADMOB_REWARDED_UNIT_ID, "ca-app-pub-5760333663325751/7482585256");
    assert.equal(AD_CONFIG.productionAppId, "ca-app-pub-5760333663325751~9784636343");
    assert.equal(AD_CONFIG.productionRewardedUnitId, "ca-app-pub-5760333663325751/7482585256");

    assert.equal(
      normalizeAdMobId("Flockca-app-pub-5760333663325751~9784636343"),
      "ca-app-pub-5760333663325751~9784636343"
    );
    assert.equal(
      normalizeAdMobId("Flockca-app-pub-5760333663325751/7482585256"),
      "ca-app-pub-5760333663325751/7482585256"
    );

    assert.equal(AD_CONFIG.adType, "rewarded_video");
    assert.equal(AD_CONFIG.defaultPlacement, "collection_earn_credits");
    assert.equal(AD_PLACEMENTS.collection_earn_credits.adType, "rewarded_video");
    assert.equal(AD_PLACEMENTS.collection_earn_credits.rewardCredits, 1);

    const appAdsPath = path.resolve(process.cwd(), "public", "app-ads.txt");
    assert.ok(fs.existsSync(appAdsPath));
    const appAdsContent = fs.readFileSync(appAdsPath, "utf8");
    assert.ok(appAdsContent.includes("pub-5760333663325751"));
  });

  it("ejecuta inicialización, precarga, reproducción y recarga automática del vídeo bonificado en el puente nativo", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(0);
    const adService = new RewardedAdService(credits);

    let initCalls = 0;
    let preloadCalls = 0;
    let lastShownOptions: Record<string, unknown> | null = null;
    let nextOutcome: "earned_reward" | "dismissed_early" = "earned_reward";

    const globalAny = globalThis as unknown as {
      window?: { FlockNativeAdMob?: unknown };
    };
    const prevWindow = globalAny.window;
    globalAny.window = {
      FlockNativeAdMob: {
        async initialize() {
          initCalls += 1;
        },
        async preloadRewardedAd() {
          preloadCalls += 1;
        },
        async showRewardedAd(opts: Record<string, unknown>) {
          lastShownOptions = opts;
          return {
            outcome: nextOutcome,
            rewardConfirmed: nextOutcome === "earned_reward",
            claimId: nextOutcome === "earned_reward" ? "native_claim_1" : undefined,
          };
        },
      },
    };

    try {
      assert.equal(adService.getMode(), "native_android");
      await adService.initializeAndPreload();
      assert.equal(initCalls, 1);
      assert.equal(preloadCalls, 1);

      const summary = adService.getIntegrationSummary();
      assert.equal(summary.adType, "rewarded_video");
      assert.equal(summary.placement, "collection_earn_credits");
      assert.equal(summary.sdkInitialized, true);
      assert.equal(summary.isAdPreloaded, true);

      const started = adService.beginSession(5_000_000, "collection_earn_credits");
      assert.equal(started.ok, true);
      if (!started.ok) throw new Error("Expected session");
      assert.equal(started.session.adType, "rewarded_video");
      assert.equal(started.session.placement, "collection_earn_credits");

      const res = await adService.executeNativeSession(started.session);
      assert.equal(res.outcome, "earned_reward");
      assert.equal(res.creditsGranted, 1);
      assert.equal(res.newBalance, 1);
      assert.equal(res.adType, "rewarded_video");
      assert.equal(res.placement, "collection_earn_credits");
      assert.equal(lastShownOptions?.["adType"], "rewarded_video");
      assert.equal(lastShownOptions?.["placement"], "collection_earn_credits");

      // Wait one microtask tick for post-ad preload
      await new Promise((r) => setTimeout(r, 10));
      assert.equal(initCalls, 1); // SDK initialized only once
      assert.equal(preloadCalls, 2); // Automatic preload triggered after completion

      // Early dismissal grants 0 credits
      nextOutcome = "dismissed_early";
      const startedEarly = adService.beginSession(5_010_000, "collection_earn_credits");
      if (!startedEarly.ok) throw new Error("Expected early session");
      const earlyRes = await adService.executeNativeSession(startedEarly.session);
      assert.equal(earlyRes.outcome, "dismissed_early");
      assert.equal(earlyRes.creditsGranted, 0);
      assert.equal(await credits.getBalance(), 1);
    } finally {
      if (prevWindow === undefined) {
        delete globalAny.window;
      } else {
        globalAny.window = prevWindow;
      }
    }
  });
});
