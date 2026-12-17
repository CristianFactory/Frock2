import { localIsoDateOffset, localTimeHHMM } from "../database/eggRepository";
import {
  COLLECTION_REMINDER_WEEKDAYS,
  DEFAULT_COLLECTION_REMINDER,
  type CollectionReminderConfig,
  type CollectionReminderWeekday,
} from "../models/settings";
import { isNativePlatformRuntime } from "../platform/webStorage";
import { CHICKEN_BREEDS_CATALOG } from "./breedsCatalog";
import { COLLECTION_CONFIG } from "./collectionConfig";
import type { CollectionState } from "./collectionRepository";

export type CollectionReminderSlot = "monday" | "wednesday" | "friday" | "sunday";

export interface LocalWeekBounds {
  weekKey: string; // YYYY-MM-DD of Monday in local device calendar
  weekStartIso: string; // Monday YYYY-MM-DD
  weekEndIso: string; // Sunday YYYY-MM-DD
  weekStartMs: number; // Monday 00:00:00.000 local
  weekEndMs: number; // Sunday 23:59:59.999 local
  remainingMs: number;
  remainingDays: number;
  remainingHours: number;
  remainingMinutes: number;
  isLastDay: boolean;
}

export interface WeeklyChallengeProgress {
  week: LocalWeekBounds;
  unlockedThisWeekBreedIds: string[];
  unlockedThisWeekCount: number;
  targetCount: number;
  isCompleted: boolean;
  allBreedsUnlocked: boolean;
  creditBalance: number;
  unlockCostCredits: number;
  creditsTowardsNext: number;
  creditsMissing: number;
  canUnlockNow: boolean;
}

export type CollectionReminderStopReason =
  | "disabled"
  | "challenge_completed"
  | "all_breeds_unlocked"
  | "not_scheduled_day"
  | "before_scheduled_time"
  | "already_dismissed"
  | "due";

export interface CollectionReminderEvaluation {
  challenge: WeeklyChallengeProgress;
  slot: CollectionReminderSlot | null;
  todayIso: string;
  shouldShowInApp: boolean;
  shouldFireBrowserNotification: boolean;
  reason: CollectionReminderStopReason;
}

export interface NotificationCapabilityStatus {
  permission: "granted" | "denied" | "default" | "unavailable";
  supportsBrowserNotifications: boolean;
  supportsServiceWorker: boolean;
  supportsBackgroundScheduledPush: boolean;
}

const VALID_WEEKDAYS_SET = new Set<number>(COLLECTION_REMINDER_WEEKDAYS);

export function weekdayToCollectionReminderSlot(
  weekday: number
): CollectionReminderSlot | null {
  if (weekday === 1) return "monday";
  if (weekday === 3) return "wednesday";
  if (weekday === 5) return "friday";
  if (weekday === 0) return "sunday";
  return null;
}

export function normalizeCollectionReminderConfig(
  raw?: Partial<CollectionReminderConfig> | null
): CollectionReminderConfig {
  const enabled =
    typeof raw?.enabled === "boolean" ? raw.enabled : DEFAULT_COLLECTION_REMINDER.enabled;

  const rawTime = typeof raw?.time === "string" ? raw.time.trim() : "";
  const validTime = /^([01]\d|2[0-3]):([0-5]\d)$/.test(rawTime)
    ? rawTime
    : DEFAULT_COLLECTION_REMINDER.time;

  let weekdays: CollectionReminderWeekday[] = [...DEFAULT_COLLECTION_REMINDER.weekdays];
  if (Array.isArray(raw?.weekdays)) {
    const seen = new Set<CollectionReminderWeekday>();
    for (const day of raw.weekdays) {
      if (typeof day === "number" && VALID_WEEKDAYS_SET.has(day)) {
        seen.add(day as CollectionReminderWeekday);
      }
    }
    weekdays = COLLECTION_REMINDER_WEEKDAYS.filter((d) => seen.has(d));
  }

  return {
    enabled,
    time: validTime,
    weekdays,
    lastNotifiedWeekKey:
      typeof raw?.lastNotifiedWeekKey === "string" ? raw.lastNotifiedWeekKey : null,
    lastNotifiedDate:
      typeof raw?.lastNotifiedDate === "string" ? raw.lastNotifiedDate : null,
    lastDismissedDate:
      typeof raw?.lastDismissedDate === "string" ? raw.lastDismissedDate : null,
  };
}

function formatLocalIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Computes Monday 00:00:00.000 -> Sunday 23:59:59.999 in device local time.
 */
export function getLocalWeekBounds(now = new Date()): LocalWeekBounds {
  const dayOfWeek = now.getDay(); // 0 (Sun) .. 6 (Sat)
  const diffFromMonday = (dayOfWeek + 6) % 7;

  const weekStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - diffFromMonday,
    0,
    0,
    0,
    0
  );
  const weekEnd = new Date(
    weekStart.getFullYear(),
    weekStart.getMonth(),
    weekStart.getDate() + 6,
    23,
    59,
    59,
    999
  );

  const weekStartIso = formatLocalIso(weekStart);
  const weekEndIso = formatLocalIso(weekEnd);
  const remainingMs = Math.max(0, weekEnd.getTime() - now.getTime());
  const remainingDays = Math.floor(remainingMs / 86_400_000);
  const remainingHours = Math.floor((remainingMs % 86_400_000) / 3_600_000);
  const remainingMinutes = Math.floor((remainingMs % 3_600_000) / 60_000);

  return {
    weekKey: weekStartIso,
    weekStartIso,
    weekEndIso,
    weekStartMs: weekStart.getTime(),
    weekEndMs: weekEnd.getTime(),
    remainingMs,
    remainingDays,
    remainingHours,
    remainingMinutes,
    isLastDay: dayOfWeek === 0,
  };
}

/**
 * Evaluates weekly challenge progress strictly from real collection unlocks + credit balance:
 * - Only breeds unlocked between Monday 00:00 and Sunday 23:59:59.999 local time count.
 * - Previously unlocked breeds do NOT count toward the current week.
 * - Each breed is keyed uniquely so the same hen can never be counted twice.
 */
export function evaluateWeeklyChallenge(
  collectionState: CollectionState,
  creditBalance: number,
  now = new Date()
): WeeklyChallengeProgress {
  const week = getLocalWeekBounds(now);
  const validBreedIds = new Set(CHICKEN_BREEDS_CATALOG.map((b) => b.id));

  const seenThisWeek = new Set<string>();
  const unlockedThisWeekBreedIds: string[] = [];
  let totalUnlockedValid = 0;

  for (const record of Object.values(collectionState.unlocked ?? {})) {
    if (!record || !validBreedIds.has(record.breedId)) continue;
    totalUnlockedValid += 1;

    const unlockedAtMs = Date.parse(record.unlockedAt);
    if (
      Number.isFinite(unlockedAtMs) &&
      unlockedAtMs >= week.weekStartMs &&
      unlockedAtMs <= week.weekEndMs &&
      !seenThisWeek.has(record.breedId)
    ) {
      seenThisWeek.add(record.breedId);
      unlockedThisWeekBreedIds.push(record.breedId);
    }
  }

  const totalCatalog = CHICKEN_BREEDS_CATALOG.length || COLLECTION_CONFIG.totalBreeds;
  const allBreedsUnlocked = totalUnlockedValid >= totalCatalog;
  const unlockedThisWeekCount = unlockedThisWeekBreedIds.length;
  const targetCount = 1;
  const isCompleted = unlockedThisWeekCount >= targetCount;

  const safeBalance = Math.max(
    0,
    Math.floor(Number.isFinite(creditBalance) ? creditBalance : 0)
  );
  const unlockCostCredits = COLLECTION_CONFIG.unlockCostCredits;
  const creditsTowardsNext = Math.min(unlockCostCredits, safeBalance);
  const creditsMissing = Math.max(0, unlockCostCredits - safeBalance);

  return {
    week,
    unlockedThisWeekBreedIds,
    unlockedThisWeekCount,
    targetCount,
    isCompleted,
    allBreedsUnlocked,
    creditBalance: safeBalance,
    unlockCostCredits,
    creditsTowardsNext,
    creditsMissing,
    canUnlockNow: !allBreedsUnlocked && safeBalance >= unlockCostCredits,
  };
}

/**
 * Evaluates whether a weekly collection reminder is due right now (Monday, Wednesday, Friday, Sunday).
 * Immediately stops once the user completes the weekly challenge or disables reminders.
 */
export function evaluateCollectionReminder(
  rawConfig: Partial<CollectionReminderConfig> | null | undefined,
  collectionState: CollectionState,
  creditBalance: number,
  now = new Date()
): CollectionReminderEvaluation {
  const config = normalizeCollectionReminderConfig(rawConfig);
  const challenge = evaluateWeeklyChallenge(collectionState, creditBalance, now);
  const todayIso = localIsoDateOffset(0, now);
  const slot = weekdayToCollectionReminderSlot(now.getDay());

  if (!config.enabled) {
    return {
      challenge,
      slot,
      todayIso,
      shouldShowInApp: false,
      shouldFireBrowserNotification: false,
      reason: "disabled",
    };
  }

  if (challenge.isCompleted) {
    return {
      challenge,
      slot,
      todayIso,
      shouldShowInApp: false,
      shouldFireBrowserNotification: false,
      reason: "challenge_completed",
    };
  }

  if (challenge.allBreedsUnlocked) {
    return {
      challenge,
      slot,
      todayIso,
      shouldShowInApp: false,
      shouldFireBrowserNotification: false,
      reason: "all_breeds_unlocked",
    };
  }

  const weekday = now.getDay() as CollectionReminderWeekday;
  if (!slot || !config.weekdays.includes(weekday)) {
    return {
      challenge,
      slot: null,
      todayIso,
      shouldShowInApp: false,
      shouldFireBrowserNotification: false,
      reason: "not_scheduled_day",
    };
  }

  const nowHHMM = localTimeHHMM(now);
  const targetTime = config.time || DEFAULT_COLLECTION_REMINDER.time;
  if (nowHHMM < targetTime) {
    return {
      challenge,
      slot,
      todayIso,
      shouldShowInApp: false,
      shouldFireBrowserNotification: false,
      reason: "before_scheduled_time",
    };
  }

  const dismissedToday = config.lastDismissedDate === todayIso;
  const alreadyNotifiedToday = config.lastNotifiedDate === todayIso;

  return {
    challenge,
    slot,
    todayIso,
    shouldShowInApp: !dismissedToday,
    shouldFireBrowserNotification: !alreadyNotifiedToday,
    reason: dismissedToday ? "already_dismissed" : "due",
  };
}

export function dismissCollectionReminder(
  config: Partial<CollectionReminderConfig> | null | undefined,
  now = new Date()
): CollectionReminderConfig {
  const normalized = normalizeCollectionReminderConfig(config);
  return {
    ...normalized,
    lastDismissedDate: localIsoDateOffset(0, now),
  };
}

export function markCollectionReminderNotified(
  config: Partial<CollectionReminderConfig> | null | undefined,
  now = new Date()
): CollectionReminderConfig {
  const normalized = normalizeCollectionReminderConfig(config);
  const week = getLocalWeekBounds(now);
  return {
    ...normalized,
    lastNotifiedWeekKey: week.weekKey,
    lastNotifiedDate: localIsoDateOffset(0, now),
  };
}

export function getNotificationCapabilityStatus(): NotificationCapabilityStatus {
  const isNative = isNativePlatformRuntime();
  if (isNative) {
    return {
      permission: "default",
      supportsBrowserNotifications: true,
      supportsServiceWorker: false,
      supportsBackgroundScheduledPush: true,
    };
  }
  const supportsServiceWorker =
    typeof navigator !== "undefined" && "serviceWorker" in navigator;
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return {
      permission: "unavailable",
      supportsBrowserNotifications: false,
      supportsServiceWorker,
      supportsBackgroundScheduledPush: false,
    };
  }
  const perm = Notification.permission;
  return {
    permission:
      perm === "granted" || perm === "denied" || perm === "default"
        ? perm
        : "unavailable",
    supportsBrowserNotifications: true,
    supportsServiceWorker,
    supportsBackgroundScheduledPush: false,
  };
}

export async function resolveNotificationCapabilityStatus(): Promise<NotificationCapabilityStatus> {
  if (isNativePlatformRuntime()) {
    try {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      const res = await LocalNotifications.checkPermissions();
      const permission =
        res.display === "granted"
          ? "granted"
          : res.display === "denied"
            ? "denied"
            : "default";
      return {
        permission,
        supportsBrowserNotifications: true,
        supportsServiceWorker: false,
        supportsBackgroundScheduledPush: true,
      };
    } catch {
      return {
        permission: "unavailable",
        supportsBrowserNotifications: false,
        supportsServiceWorker: false,
        supportsBackgroundScheduledPush: false,
      };
    }
  }
  return getNotificationCapabilityStatus();
}

export async function dispatchLocalCollectionNotification(
  title: string,
  body: string,
  tag: string
): Promise<boolean> {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return false;
  }
  if (Notification.permission !== "granted") {
    return false;
  }
  try {
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(title, {
          body,
          tag,
          icon: "/pwa-192x192.png",
          badge: "/pwa-192x192.png",
        });
        return true;
      }
    }
    new Notification(title, { body, tag });
    return true;
  } catch {
    return false;
  }
}
