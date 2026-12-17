import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CollectionState } from "../../collection/collectionRepository";
import { CHICKEN_BREEDS_CATALOG } from "../../collection/breedsCatalog";
import { CreditsRepository } from "../../credits/creditsRepository";
import { RewardedAdService } from "../../ads/rewardedAdService";
import { DEFAULT_COLLECTION_REMINDER, DEFAULT_DAILY_EGG_REMINDER } from "../../models";
import {
  buildDailyEggNotificationDates,
  buildWeeklyCollectionNotificationSpecs,
} from "../../notifications/nativeNotificationScheduler";
import {
  createAdaptiveAsyncStorage,
  migrateLocalStorageToPreferences,
  NATIVE_PREFS_MIGRATION_KEY,
  type PreferencesLike,
  type SyncStorageLike,
} from "../webStorage";

function createFakePrefs(initial: Record<string, string> = {}, failOnKey?: string): PreferencesLike & { map: Map<string, string> } {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    map,
    async get({ key }) {
      return { value: map.has(key) ? map.get(key)! : null };
    },
    async set({ key, value }) {
      if (failOnKey && key === failOnKey) {
        throw new Error(`Simulated native write failure on ${key}`);
      }
      map.set(key, value);
    },
    async remove({ key }) {
      map.delete(key);
    },
    async keys() {
      return { keys: Array.from(map.keys()) };
    },
  };
}

function createFakeLocal(initial: Record<string, string> = {}): SyncStorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    map,
    get length() {
      return map.size;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

describe("Capacitor Android — Almacenamiento nativo, notificaciones y AdMob", () => {
  it("migra claves existentes de localStorage a Preferences una sola vez sin sobrescribir ni borrar datos", async () => {
    const local = createFakeLocal({
      "flock:app_settings:v1": '{"locale":"es"}',
      "flock:credits:v1": '{"balance":12,"transactions":[]}',
      "flock:chicken_collection:v1": '{"version":1,"unlocked":{"chicken_001":{"breedId":"chicken_001","unlockedAt":"2026-12-10T10:00:00Z"}},"badges":{}}',
    });
    const prefs = createFakePrefs({
      // Simular una clave ya guardada en Preferences que no debe sobrescribirse
      "flock:credits:v1": '{"balance":25,"transactions":[]}',
    });

    const firstRun = await migrateLocalStorageToPreferences(prefs, local);
    assert.equal(firstRun.skippedAlreadyDone, false);
    assert.equal(firstRun.migratedCount, 2);
    assert.equal(prefs.map.get(NATIVE_PREFS_MIGRATION_KEY), "1");
    assert.equal(prefs.map.get("flock:app_settings:v1"), '{"locale":"es"}');
    assert.equal(prefs.map.get("flock:credits:v1"), '{"balance":25,"transactions":[]}');
    // Fallback web conservado intacto
    assert.equal(local.getItem("flock:app_settings:v1"), '{"locale":"es"}');

    // Segunda ejecución: idempotente, salta inmediatamente
    local.setItem("flock:entities:v2", '{"coops":[]}');
    const secondRun = await migrateLocalStorageToPreferences(prefs, local);
    assert.equal(secondRun.skippedAlreadyDone, true);
    assert.equal(secondRun.migratedCount, 0);
  });

  it("aborta marcar migración completada si falla la escritura o verificación", async () => {
    const local = createFakeLocal({
      "flock:app_settings:v1": '{"locale":"en"}',
    });
    const flakyPrefs = createFakePrefs({}, "flock:app_settings:v1");

    const res = await migrateLocalStorageToPreferences(flakyPrefs, local);
    assert.equal(res.skippedAlreadyDone, false);
    assert.equal(res.migratedCount, 0);
    assert.equal(flakyPrefs.map.get(NATIVE_PREFS_MIGRATION_KEY), undefined);
    assert.equal(local.getItem("flock:app_settings:v1"), '{"locale":"en"}');
  });

  it("usa Preferences nativo con respaldo local en Android y localStorage puro en Web/PWA", async () => {
    const local = createFakeLocal({ "flock:eggs:v3": '{"collections":[1]}' });
    const prefs = createFakePrefs();

    const nativeStorage = createAdaptiveAsyncStorage({
      isNative: () => true,
      prefs,
      local,
    });

    // Lee y migra en primer acceso
    assert.equal(await nativeStorage.getItem("flock:eggs:v3"), '{"collections":[1]}');
    assert.equal(prefs.map.get("flock:eggs:v3"), '{"collections":[1]}');

    // Escribe en ambos medios offline
    await nativeStorage.setItem("flock:credits:v1", '{"balance":7}');
    assert.equal(prefs.map.get("flock:credits:v1"), '{"balance":7}');
    assert.equal(local.getItem("flock:credits:v1"), '{"balance":7}');

    // Web/PWA no toca Preferences nativo
    const webOnlyPrefs = createFakePrefs();
    const webStorage = createAdaptiveAsyncStorage({
      isNative: () => false,
      prefs: webOnlyPrefs,
      local,
    });
    await webStorage.setItem("flock:web_key", "ok");
    assert.equal(local.getItem("flock:web_key"), "ok");
    assert.equal(webOnlyPrefs.map.has("flock:web_key"), false);
  });

  it("planifica recordatorios diarios de huevos omitiendo hoy si ya se registró puesta", () => {
    const fridayMorning = new Date(2026, 11, 18, 9, 0, 0, 0); // Viernes 09:00
    const cfg = {
      ...DEFAULT_DAILY_EGG_REMINDER,
      enabled: true,
      time: "20:00",
      weekdays: [1, 3, 5, 0],
    };

    const notHandled = buildDailyEggNotificationDates(cfg, false, fridayMorning);
    // Viernes 20:00, Domingo 20:00, Lunes 20:00, Miércoles 20:00
    assert.equal(notHandled.length, 4);
    assert.equal(notHandled[0].getDay(), 5);
    assert.equal(notHandled[0].getHours(), 20);

    const handledToday = buildDailyEggNotificationDates(cfg, true, fridayMorning);
    // Omite viernes hoy y deja Domingo, Lunes, Miércoles
    assert.equal(handledToday.length, 3);
    assert.equal(handledToday[0].getDay(), 0);
  });

  it("detiene avisos semanales de la semana en curso al desbloquear gallina y programa la semana siguiente", () => {
    const wednesdayMorning = new Date(2026, 11, 16, 10, 0, 0, 0); // Miércoles 10:00
    const cfg = {
      ...DEFAULT_COLLECTION_REMINDER,
      enabled: true,
      time: "18:00",
      weekdays: [1, 3, 5, 0] as (1 | 3 | 5 | 0)[],
    };

    const emptyCollection: CollectionState = { version: 1, unlocked: {}, badges: {} };
    const pendingSpecs = buildWeeklyCollectionNotificationSpecs(
      cfg,
      emptyCollection,
      4,
      wednesdayMorning
    );
    // En 14 días (Mié 16 .. Mar 29) entran: Mié 16, Vie 18, Dom 20, Lun 21, Mié 23, Vie 25, Dom 27, Lun 28 (8)
    assert.equal(pendingSpecs.length, 8);
    assert.equal(pendingSpecs[0].slot, "wednesday");
    assert.equal(pendingSpecs[0].fireAt.getDate(), 16);

    // Desbloquea 1 gallina esta semana -> omite Mié 16, Vie 18, Dom 20; mantiene Lun 21 .. Lun 28 (5)
    const unlockedThisWeek: CollectionState = {
      version: 1,
      unlocked: {
        chicken_001: {
          breedId: "chicken_001",
          unlockedAt: new Date(2026, 11, 16, 9, 30, 0, 0).toISOString(),
        },
      },
      badges: {},
    };
    const afterUnlockSpecs = buildWeeklyCollectionNotificationSpecs(
      cfg,
      unlockedThisWeek,
      4,
      wednesdayMorning
    );
    assert.equal(afterUnlockSpecs.length, 5);
    assert.equal(afterUnlockSpecs[0].slot, "monday");
    assert.equal(afterUnlockSpecs[0].fireAt.getDate(), 21);

    // Con las 50 razas completadas -> 0 recordatorios programados
    const all50: CollectionState = {
      version: 1,
      unlocked: Object.fromEntries(
        CHICKEN_BREEDS_CATALOG.map((b) => [
          b.id,
          { breedId: b.id, unlockedAt: new Date(2026, 10, 1, 12, 0, 0, 0).toISOString() },
        ])
      ),
      badges: {},
    };
    assert.equal(
      buildWeeklyCollectionNotificationSpecs(cfg, all50, 0, wednesdayMorning).length,
      0
    );
  });

  it("ejecuta el ciclo nativo de eventos @capacitor-community/admob concediendo +1 solo al recompensar", async () => {
    const map = new Map<string, string>();
    const credits = new CreditsRepository({
      async getItem(k) {
        return map.get(k) ?? null;
      },
      async setItem(k, v) {
        map.set(k, v);
      },
    });
    await credits.seedBalanceForTests(0);
    const adService = new RewardedAdService(credits);

    const listeners = new Map<string, ((info: Record<string, unknown>) => void)[]>();
    let emitReward = true;

    const globalAny = globalThis as unknown as {
      window?: {
        Capacitor?: {
          Plugins?: {
            AdMob?: unknown;
          };
        };
      };
    };
    const prevWindow = globalAny.window;
    globalAny.window = {
      Capacitor: {
        Plugins: {
          AdMob: {
            async initialize() {},
            async prepareRewardVideoAd() {},
            async addListener(eventName: string, cb: (info: Record<string, unknown>) => void) {
              const list = listeners.get(eventName) ?? [];
              list.push(cb);
              listeners.set(eventName, list);
              return {
                remove: () => {
                  listeners.set(
                    eventName,
                    (listeners.get(eventName) ?? []).filter((f) => f !== cb)
                  );
                },
              };
            },
            async showRewardVideoAd() {
              setTimeout(() => {
                if (emitReward) {
                  for (const fn of listeners.get("onRewardedVideoAdReward") ?? []) {
                    fn({ type: "coins", amount: 1 });
                  }
                }
                for (const fn of listeners.get("onRewardedVideoAdDismissed") ?? []) {
                  fn({});
                }
              }, 10);
            },
          },
        },
      },
    };

    try {
      assert.equal(adService.getMode(), "native_android");
      const s1 = adService.beginSession(10_000_000);
      assert.equal(s1.ok, true);
      if (!s1.ok) throw new Error("Expected session");
      const r1 = await adService.executeNativeSession(s1.session);
      assert.equal(r1.outcome, "earned_reward");
      assert.equal(r1.creditsGranted, 1);
      assert.equal(r1.newBalance, 1);

      // Cierre anticipado sin onRewardedVideoAdReward -> 0 créditos
      emitReward = false;
      const s2 = adService.beginSession(10_010_000);
      assert.equal(s2.ok, true);
      if (!s2.ok) throw new Error("Expected session");
      const r2 = await adService.executeNativeSession(s2.session);
      assert.equal(r2.outcome, "dismissed_early");
      assert.equal(r2.creditsGranted, 0);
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
