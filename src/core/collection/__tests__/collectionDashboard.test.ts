import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { AD_CONFIG } from "../../ads/adConfig";
import { CreditsRepository } from "../../credits/creditsRepository";
import {
  MANDATORY_DASHBOARD_SECTIONS,
  resolveDashboardComposition,
  toggleDashboardModule,
} from "../../dashboard/dashboardLayout";
import type { KeyValueStore } from "../../database/flockRepository";
import {
  ALL_DASHBOARD_MODULES,
  type DashboardLayoutConfig,
  type SupportedLocale,
} from "../../models";
import { COLLECTION_COPY, getCollectionCopy } from "../../../i18n/collectionCopy";
import { CHICKEN_BREEDS_CATALOG } from "../breedsCatalog";
import { COLLECTION_CONFIG } from "../collectionConfig";
import {
  CollectionRepository,
  computeCollectionMotivation,
  type CollectionState,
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

describe("Colección protagonista y personalización del Dashboard", () => {
  it("mantiene Mi colección siempre visible y no ocultable en los 3 modos sin duplicación", () => {
    const simple = resolveDashboardComposition({ mode: "simple" });
    const full = resolveDashboardComposition({ mode: "full" });
    const customSingle = resolveDashboardComposition({
      mode: "custom",
      enabledModules: ["egg_collection"],
    });

    assert.deepEqual(simple.mandatorySections, MANDATORY_DASHBOARD_SECTIONS);
    assert.deepEqual(full.mandatorySections, MANDATORY_DASHBOARD_SECTIONS);
    assert.deepEqual(customSingle.mandatorySections, MANDATORY_DASHBOARD_SECTIONS);

    // La colección y el reto semanal NO forman parte de los módulos ocultables/desactivables
    assert.equal(ALL_DASHBOARD_MODULES.includes("chicken_collection" as never), false);
    assert.equal(ALL_DASHBOARD_MODULES.includes("weekly_challenge" as never), false);
    assert.equal(simple.customizableModules.includes("chicken_collection" as never), false);
    assert.equal(simple.customizableModules.includes("weekly_challenge" as never), false);
    assert.equal(full.customizableModules.includes("chicken_collection" as never), false);
    assert.equal(full.customizableModules.includes("weekly_challenge" as never), false);
    assert.equal(customSingle.customizableModules.includes("chicken_collection" as never), false);
    assert.equal(customSingle.customizableModules.includes("weekly_challenge" as never), false);

    // Incluso con un payload corrupto heredado que intente meterlas en order/enabledModules, no se duplican
    const malformed = resolveDashboardComposition({
      mode: "custom",
      order: ["chicken_collection" as never, "weekly_challenge" as never, "egg_collection"],
      enabledModules: ["chicken_collection" as never, "weekly_challenge" as never],
    } as Partial<DashboardLayoutConfig>);
    assert.deepEqual(malformed.mandatorySections, ["weekly_challenge", "chicken_collection"]);
    assert.equal(malformed.customizableModules.includes("chicken_collection" as never), false);
    assert.equal(malformed.customizableModules.includes("weekly_challenge" as never), false);

    // Alternar cualquier módulo personalizable nunca afecta a mandatorySections
    const toggled = toggleDashboardModule({ mode: "simple" }, "my_hens");
    const afterToggle = resolveDashboardComposition(toggled.config);
    assert.deepEqual(afterToggle.mandatorySections, ["weekly_challenge", "chicken_collection"]);
  });

  it("calcula progreso real, insignias próximas y disponibilidad de créditos sin alterar costes", async () => {
    const emptyState: CollectionState = { version: 1, unlocked: {}, badges: {} };
    const m0 = computeCollectionMotivation(emptyState, 20);
    assert.equal(m0.progress.unlockedCount, 0);
    assert.equal(m0.progress.totalCount, 50);
    assert.equal(m0.progress.percent, 0);
    assert.equal(m0.unlockCostCredits, 10);
    assert.equal(m0.rewardedAdCredits, 1);
    assert.equal(AD_CONFIG.rewardCreditsAmount, 1);
    assert.equal(COLLECTION_CONFIG.unlockCostCredits, 10);
    assert.equal(m0.canUnlockCount, 2);
    assert.equal(m0.nextBadge?.badgeId, "explorer");
    assert.equal(m0.nextBadge?.remaining, 10);

    // Simular 9 gallinas desbloqueadas para comprobar cercanía real a Explorador (10)
    const nineState: CollectionState = {
      version: 1,
      unlocked: Object.fromEntries(
        CHICKEN_BREEDS_CATALOG.slice(0, 9).map((b, idx) => [
          b.id,
          { breedId: b.id, unlockedAt: `2026-12-0${idx + 1}T10:00:00.000Z` },
        ])
      ),
      badges: {},
    };
    const m9 = computeCollectionMotivation(nineState, 4);
    assert.equal(m9.progress.unlockedCount, 9);
    assert.equal(m9.progress.percent, 18);
    assert.equal(m9.latestUnlockedBreedId, "chicken_009");
    assert.equal(m9.highlightKind, "near_badge");
    assert.equal(m9.nextBadge?.badgeId, "explorer");
    assert.equal(m9.nextBadge?.remaining, 1);
    assert.equal(m9.canUnlockCount, 0);
    assert.equal(m9.creditsNeededForNextUnlock, 6);

    // Desbloqueo real mediante repositorio descuenta 10 créditos exactos y concede Explorador en 10
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(100);
    const repo = new CollectionRepository(store, credits);

    for (let i = 0; i < 10; i++) {
      const res = await repo.unlockBreedWithCredits(CHICKEN_BREEDS_CATALOG[i].id);
      assert.equal(res.creditsSpent, 10);
    }

    assert.equal(await credits.getBalance(), 0);
    const after10State = await repo.getState();
    const after10 = computeCollectionMotivation(after10State, await credits.getBalance());
    assert.equal(after10.progress.unlockedCount, 10);
    assert.equal(after10.progress.percent, 20);
    assert.equal(after10.earnedBadgesCount, 1);
    assert.equal(after10.nextBadge?.badgeId, "expert");
    assert.equal(after10.nextBadge?.remaining, 15);
    assert.equal(COLLECTION_CONFIG.badgeMilestones.every((m) => m.bonusCredits === 0), true);
  });

  it("dispone de los 3 archivos PNG reales de las insignias en public/flock-collection/badges", () => {
    for (const milestone of COLLECTION_CONFIG.badgeMilestones) {
      const badgePath = path.resolve(
        process.cwd(),
        "public",
        "flock-collection",
        "badges",
        `${milestone.id}.png`
      );
      assert.ok(fs.existsSync(badgePath), `Missing badge PNG: ${badgePath}`);
      assert.ok(fs.statSync(badgePath).size > 100_000, `Unexpected tiny badge PNG: ${badgePath}`);
    }
  });

  it("provee traducciones completas en es, fr, en, eu y pt para navegación, tarjeta destacada e insignias", () => {
    const locales: SupportedLocale[] = ["es", "fr", "en", "eu", "pt"];
    for (const loc of locales) {
      const copy = COLLECTION_COPY[loc];
      assert.ok(copy);
      assert.ok(getCollectionCopy(loc).navShortTitle.length > 0);
      assert.ok(copy.dashboardHero.title.length > 0);
      assert.ok(copy.dashboardHero.viewCollectionCta.length > 0);
      assert.ok(copy.dashboardHero.discoveredCount(12, 50).includes("12"));
      assert.ok(copy.dashboardHero.percentCompleted(24).includes("24"));
      assert.ok(copy.collectionPricingHint(10, 1).includes("10"));
      assert.ok(copy.collectionPricingHint(10, 1).includes("1"));
      assert.ok(copy.badges.explorer.name.length > 0);
      assert.ok(copy.badges.expert.name.length > 0);
      assert.ok(copy.badges.poultry_master.name.length > 0);
    }
  });
});
