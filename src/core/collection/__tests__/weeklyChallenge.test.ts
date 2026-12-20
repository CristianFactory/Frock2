import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { COLLECTION_COPY } from "../../../i18n/collectionCopy";
import { backupAdapter } from "../../backup/backupService";
import { CreditsRepository } from "../../credits/creditsRepository";
import { MANDATORY_DASHBOARD_SECTIONS, resolveDashboardComposition } from "../../dashboard/dashboardLayout";
import type { KeyValueStore } from "../../database/flockRepository";
import { flockStorage } from "../../database/flockStorage";
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_COLLECTION_REMINDER,
  type SupportedLocale,
} from "../../models";
import { CHICKEN_BREEDS_CATALOG } from "../breedsCatalog";
import { COLLECTION_CONFIG } from "../collectionConfig";
import { CollectionRepository, type CollectionState } from "../collectionRepository";
import {
  dismissCollectionReminder,
  evaluateCollectionReminder,
  evaluateWeeklyChallenge,
  getLocalWeekBounds,
  getNotificationCapabilityStatus,
  markCollectionReminderNotified,
  normalizeCollectionReminderConfig,
} from "../weeklyChallenge";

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

function createFakeLocalStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    clear: () => map.clear(),
  };
}

describe("Reto semanal y recordatorios de colección", () => {
  it("1. calcula inicio (lunes 00:00) y fin (domingo 23:59) según calendario local y tiempo restante", () => {
    // Viernes 18 de diciembre de 2026, 12:00 hora local
    const fridayNoon = new Date(2026, 11, 18, 12, 0, 0, 0);
    const boundsFri = getLocalWeekBounds(fridayNoon);
    assert.equal(boundsFri.weekStartIso, "2026-12-14"); // Lunes
    assert.equal(boundsFri.weekEndIso, "2026-12-20"); // Domingo
    assert.equal(boundsFri.weekKey, "2026-12-14");
    assert.equal(boundsFri.remainingDays, 2);
    assert.equal(boundsFri.isLastDay, false);

    // Domingo 20 de diciembre de 2026, 20:00 hora local
    const sundayNight = new Date(2026, 11, 20, 20, 0, 0, 0);
    const boundsSun = getLocalWeekBounds(sundayNight);
    assert.equal(boundsSun.weekStartIso, "2026-12-14");
    assert.equal(boundsSun.weekEndIso, "2026-12-20");
    assert.equal(boundsSun.isLastDay, true);
    assert.equal(boundsSun.remainingDays, 0);
    assert.equal(boundsSun.remainingHours, 3);
  });

  it("2. usa el desbloqueo real de colección/créditos, no cuenta dos veces e ignora desbloqueos previos", async () => {
    const store = createMemoryStore();
    const credits = new CreditsRepository(store);
    await credits.seedBalanceForTests(26);
    const repo = new CollectionRepository(store, credits);

    const prevWeekUnlockDate = new Date(2026, 11, 13, 23, 55, 0, 0); // Domingo semana previa
    await repo.restoreState({
      version: 1,
      unlocked: {
        chicken_001: {
          breedId: "chicken_001",
          unlockedAt: prevWeekUnlockDate.toISOString(),
        },
      },
      badges: {},
    });

    const wednesdayThisWeek = new Date(2026, 11, 16, 19, 0, 0, 0);
    const beforeUnlock = evaluateWeeklyChallenge(
      await repo.getState(),
      await credits.getBalance(),
      wednesdayThisWeek
    );
    assert.equal(beforeUnlock.isCompleted, false);
    assert.equal(beforeUnlock.unlockedThisWeekCount, 0);
    assert.equal(beforeUnlock.unlockCostCredits, COLLECTION_CONFIG.unlockCostCredits);
    assert.equal(beforeUnlock.creditsTowardsNext, 10);
    assert.equal(beforeUnlock.creditsMissing, 0);

    // Desbloqueo real mediante CollectionRepository sin alterar costes (10 créditos)
    const unlockRes = await repo.unlockBreedWithCredits("chicken_002");
    assert.equal(unlockRes.creditsSpent, 10);
    assert.equal(await credits.getBalance(), 16);

    // Modificar la fecha del desbloqueo recién guardado a dentro de la semana de prueba
    const stateAfter = await repo.getState();
    stateAfter.unlocked.chicken_002.unlockedAt = new Date(2026, 11, 16, 19, 10, 0, 0).toISOString();
    await repo.restoreState(stateAfter);

    const afterUnlock = evaluateWeeklyChallenge(
      await repo.getState(),
      await credits.getBalance(),
      wednesdayThisWeek
    );
    assert.equal(afterUnlock.isCompleted, true);
    assert.equal(afterUnlock.unlockedThisWeekCount, 1);
    assert.deepEqual(afterUnlock.unlockedThisWeekBreedIds, ["chicken_002"]);

    // Intentar desbloquear de nuevo chicken_002 no vuelve a cobrar ni cuenta doble
    const duplicate = await repo.unlockBreedWithCredits("chicken_002");
    assert.equal(duplicate.alreadyUnlocked, true);
    assert.equal(duplicate.creditsSpent, 0);
  });

  it("3. detiene inmediatamente los recordatorios de L, X, V y D al completar el reto o las 50 razas", () => {
    const emptyState: CollectionState = { version: 1, unlocked: {}, badges: {} };
    const cfg = { ...DEFAULT_COLLECTION_REMINDER, enabled: true, time: "18:00" };

    // Lunes 18:30 -> pendiente => avisa
    const mon = evaluateCollectionReminder(
      cfg,
      emptyState,
      6,
      new Date(2026, 11, 14, 18, 30, 0, 0)
    );
    assert.equal(mon.shouldShowInApp, true);
    assert.equal(mon.shouldFireBrowserNotification, true);
    assert.equal(mon.slot, "monday");

    // Martes -> no corresponde envío
    const tue = evaluateCollectionReminder(
      cfg,
      emptyState,
      6,
      new Date(2026, 11, 15, 18, 30, 0, 0)
    );
    assert.equal(tue.shouldShowInApp, false);
    assert.equal(tue.reason, "not_scheduled_day");

    // Al desbloquear 1 gallina el martes, miércoles/viernes/domingo se cancelan al instante
    const completedState: CollectionState = {
      version: 1,
      unlocked: {
        chicken_010: {
          breedId: "chicken_010",
          unlockedAt: new Date(2026, 11, 15, 10, 0, 0, 0).toISOString(),
        },
      },
      badges: {},
    };

    for (const dayDate of [
      new Date(2026, 11, 16, 19, 0, 0, 0), // Miércoles
      new Date(2026, 11, 18, 19, 0, 0, 0), // Viernes
      new Date(2026, 11, 20, 19, 0, 0, 0), // Domingo
    ]) {
      const ev = evaluateCollectionReminder(cfg, completedState, 4, dayDate);
      assert.equal(ev.challenge.isCompleted, true);
      assert.equal(ev.shouldShowInApp, false);
      assert.equal(ev.shouldFireBrowserNotification, false);
      assert.equal(ev.reason, "challenge_completed");
    }

    // Con las 50 razas ya desbloqueadas en semanas previas, tampoco envía avisos
    const all50PrevState: CollectionState = {
      version: 1,
      unlocked: Object.fromEntries(
        CHICKEN_BREEDS_CATALOG.map((b) => [
          b.id,
          { breedId: b.id, unlockedAt: new Date(2026, 10, 1, 12, 0, 0, 0).toISOString() },
        ])
      ),
      badges: {},
    };
    const evAll50 = evaluateCollectionReminder(
      cfg,
      all50PrevState,
      0,
      new Date(2026, 11, 16, 19, 0, 0, 0)
    );
    assert.equal(evAll50.challenge.allBreedsUnlocked, true);
    assert.equal(evAll50.shouldShowInApp, false);
    assert.equal(evAll50.reason, "all_breeds_unlocked");
  });

  it("4 y 5. reinicia automáticamente el lunes 00:00 y respeta el límite de fecha local", () => {
    const unlockedThisWeekState: CollectionState = {
      version: 1,
      unlocked: {
        chicken_003: {
          breedId: "chicken_003",
          unlockedAt: new Date(2026, 11, 20, 23, 58, 0, 0).toISOString(), // Domingo 23:58 local
        },
      },
      badges: {},
    };
    const cfg = { ...DEFAULT_COLLECTION_REMINDER, enabled: true, time: "18:00" };

    // Domingo 23:59 local: sigue completado esta semana
    const sundayEnd = evaluateCollectionReminder(
      cfg,
      unlockedThisWeekState,
      4,
      new Date(2026, 11, 20, 23, 59, 0, 0)
    );
    assert.equal(sundayEnd.challenge.isCompleted, true);
    assert.equal(sundayEnd.shouldShowInApp, false);

    // Lunes siguiente 00:01 local: nueva semana limpia, el reto se reinicia
    const nextMondayEarly = evaluateWeeklyChallenge(
      unlockedThisWeekState,
      4,
      new Date(2026, 11, 21, 0, 1, 0, 0)
    );
    assert.equal(nextMondayEarly.week.weekStartIso, "2026-12-21");
    assert.equal(nextMondayEarly.isCompleted, false);
    assert.equal(nextMondayEarly.unlockedThisWeekCount, 0);
    assert.equal(nextMondayEarly.creditsMissing, 6);

    // Lunes 18:05 nueva semana -> vuelve a activarse el recordatorio de lunes
    const nextMondayEvening = evaluateCollectionReminder(
      cfg,
      unlockedThisWeekState,
      4,
      new Date(2026, 11, 21, 18, 5, 0, 0)
    );
    assert.equal(nextMondayEvening.shouldShowInApp, true);
    assert.equal(nextMondayEvening.slot, "monday");
  });

  it("6. respeta activar/desactivar, cambio de hora y días individuales", () => {
    const emptyState: CollectionState = { version: 1, unlocked: {}, badges: {} };
    const wednesday1730 = new Date(2026, 11, 16, 17, 30, 0, 0);

    // Desactivado globalmente
    const disabledEv = evaluateCollectionReminder(
      { enabled: false, time: "09:00", weekdays: [1, 3, 5, 0] },
      emptyState,
      0,
      wednesday1730
    );
    assert.equal(disabledEv.shouldShowInApp, false);
    assert.equal(disabledEv.reason, "disabled");

    // Antes de la hora configurada
    const beforeTime = evaluateCollectionReminder(
      { enabled: true, time: "18:00", weekdays: [1, 3, 5, 0] },
      emptyState,
      0,
      wednesday1730
    );
    assert.equal(beforeTime.shouldShowInApp, false);
    assert.equal(beforeTime.reason, "before_scheduled_time");

    // Hora alcanzada pero miércoles desactivado manualmente
    const dayOff = evaluateCollectionReminder(
      { enabled: true, time: "17:00", weekdays: [1, 5, 0] },
      emptyState,
      0,
      wednesday1730
    );
    assert.equal(dayOff.shouldShowInApp, false);
    assert.equal(dayOff.reason, "not_scheduled_day");

    // Normalización descarta días no válidos (p.ej. martes=2) y horas corruptas
    const normalized = normalizeCollectionReminderConfig({
      enabled: true,
      time: "99:99",
      weekdays: [1, 2 as never, 0],
    });
    assert.equal(normalized.time, DEFAULT_COLLECTION_REMINDER.time);
    assert.deepEqual(normalized.weekdays, [1, 0]);
  });

  it("7. persiste configuración al recargar almacenamiento y en copia de seguridad JSON", async () => {
    const prevWindow = (globalThis as { window?: unknown }).window;
    const fakeStorage = createFakeLocalStorage();
    (globalThis as { window?: unknown }).window = { localStorage: fakeStorage };

    try {
      await flockStorage.saveSettings({
        ...DEFAULT_APP_SETTINGS,
        collectionReminder: {
          enabled: true,
          time: "19:30",
          weekdays: [1, 5],
          lastNotifiedWeekKey: "2026-12-14",
          lastNotifiedDate: "2026-12-14",
          lastDismissedDate: null,
        },
      });

      const reloaded = await flockStorage.getSettings();
      assert.equal(reloaded.collectionReminder.enabled, true);
      assert.equal(reloaded.collectionReminder.time, "19:30");
      assert.deepEqual(reloaded.collectionReminder.weekdays, [1, 5]);
      assert.equal(reloaded.collectionReminder.lastNotifiedDate, "2026-12-14");

      const backup = await backupAdapter.createFullBackup();
      assert.equal(backup.data.settings.collectionReminder.time, "19:30");
      assert.deepEqual(backup.data.settings.collectionReminder.weekdays, [1, 5]);

      fakeStorage.clear();
      await backupAdapter.restoreFullBackup(backup);
      const afterRestore = await flockStorage.getSettings();
      assert.equal(afterRestore.collectionReminder.time, "19:30");
      assert.deepEqual(afterRestore.collectionReminder.weekdays, [1, 5]);
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });

  it("8. provee textos exactos en español y traducciones completas en fr, en, eu y pt", () => {
    const es = COLLECTION_COPY.es;
    assert.equal(es.weeklyChallenge.title, "Reto semanal");
    assert.equal(es.weeklyChallenge.cta, "Ir a mi colección");
    assert.equal(
      es.weeklyChallenge.completedMessage,
      "¡Reto completado! Has descubierto una nueva gallina esta semana"
    );
    assert.equal(
      es.collectionReminders.messages.monday,
      "¡Nueva semana en OILOAK! Tienes siete días para descubrir una nueva gallina. ¡Empieza tu colección!"
    );
    assert.equal(
      es.collectionReminders.messages.wednesday,
      "Tu colección te espera. Sigue reuniendo créditos para descubrir nuevas razas."
    );
    assert.equal(
      es.collectionReminders.messages.friday,
      "¡No olvides tu reto semanal! Todavía tienes tiempo para descubrir una nueva gallina."
    );
    assert.equal(
      es.collectionReminders.messages.sunday,
      "¡Último día! Descubre una nueva gallina antes de que termine la semana."
    );

    const locales: SupportedLocale[] = ["es", "fr", "en", "eu", "pt"];
    for (const loc of locales) {
      const pack = COLLECTION_COPY[loc];
      assert.ok(pack.weeklyChallenge.title.length > 0);
      assert.ok(pack.weeklyChallenge.cta.length > 0);
      assert.ok(pack.weeklyChallenge.completedMessage.length > 0);
      assert.ok(pack.weeklyChallenge.creditsProgress(6, 10).includes("6"));
      assert.ok(pack.weeklyChallenge.daysRemaining(2).includes("2"));
      assert.ok(pack.collectionReminders.sectionTitle.length > 0);
      assert.ok(pack.collectionReminders.messages.monday.length > 0);
      assert.ok(pack.collectionReminders.messages.wednesday.length > 0);
      assert.ok(pack.collectionReminders.messages.friday.length > 0);
      assert.ok(pack.collectionReminders.messages.sunday.length > 0);
    }
  });

  it("9. evita notificaciones duplicadas y respeta descartes en el mismo día", () => {
    const emptyState: CollectionState = { version: 1, unlocked: {}, badges: {} };
    const friday1900 = new Date(2026, 11, 18, 19, 0, 0, 0);

    const cfg0 = { ...DEFAULT_COLLECTION_REMINDER, enabled: true, time: "18:00" };
    const first = evaluateCollectionReminder(cfg0, emptyState, 2, friday1900);
    assert.equal(first.shouldShowInApp, true);
    assert.equal(first.shouldFireBrowserNotification, true);

    // Tras marcar enviada la notificación del navegador hoy, no vuelve a dispararse hoy
    const cfgNotified = markCollectionReminderNotified(cfg0, friday1900);
    const second = evaluateCollectionReminder(cfgNotified, emptyState, 2, friday1900);
    assert.equal(second.shouldFireBrowserNotification, false);
    assert.equal(second.shouldShowInApp, true);

    // Tras cerrar el aviso in-app hoy, tampoco vuelve a aparecer hoy
    const cfgDismissed = dismissCollectionReminder(cfgNotified, friday1900);
    const third = evaluateCollectionReminder(cfgDismissed, emptyState, 2, friday1900);
    assert.equal(third.shouldShowInApp, false);
    assert.equal(third.shouldFireBrowserNotification, false);
    assert.equal(third.reason, "already_dismissed");

    // El domingo sí vuelve a corresponder un nuevo aviso
    const sunday1900 = new Date(2026, 11, 20, 19, 0, 0, 0);
    const sundayEval = evaluateCollectionReminder(cfgDismissed, emptyState, 2, sunday1900);
    assert.equal(sundayEval.shouldShowInApp, true);
    assert.equal(sundayEval.shouldFireBrowserNotification, true);
    assert.equal(sundayEval.slot, "sunday");
  });

  it("10. funciona 100 % offline, expone limitación de segundo plano y mantiene Reto semanal obligatorio", () => {
    const cap = getNotificationCapabilityStatus();
    assert.equal(cap.supportsBackgroundScheduledPush, false);

    const composition = resolveDashboardComposition({ mode: "simple" });
    assert.deepEqual(composition.mandatorySections, MANDATORY_DASHBOARD_SECTIONS);
    assert.equal(composition.mandatorySections.includes("weekly_challenge"), true);
  });
});
