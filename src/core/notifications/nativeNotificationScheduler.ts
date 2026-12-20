import { LocalNotifications, type LocalNotificationSchema } from "@capacitor/local-notifications";
import type { CollectionState } from "../collection/collectionRepository";
import {
  evaluateWeeklyChallenge,
  getLocalWeekBounds,
  weekdayToCollectionReminderSlot,
  type CollectionReminderSlot,
} from "../collection/weeklyChallenge";
import { localIsoDateOffset } from "../database/eggRepository";
import type {
  CollectionReminderConfig,
  DailyEggReminderConfig,
  Reminder,
} from "../models";
import { isNativePlatformRuntime } from "../platform/webStorage";

const FLOCK_CHANNEL_ID = "flock_reminders";
const DAILY_IDS = [1001, 1002, 1003, 1004, 1005, 1006, 1007];
const COLLECTION_IDS = [
  2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011, 2012,
];

let channelCreated = false;

function parseTimeHHMM(raw: string | undefined, fallbackHour: number, fallbackMin: number): {
  hour: number;
  minute: number;
} {
  const m = (raw ?? "").trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!m) return { hour: fallbackHour, minute: fallbackMin };
  return {
    hour: Number.parseInt(m[1], 10),
    minute: Number.parseInt(m[2], 10),
  };
}

export function deterministicReminderNotificationId(reminderId: string): number {
  let hash = 0;
  for (let i = 0; i < reminderId.length; i++) {
    hash = (hash * 31 + reminderId.charCodeAt(i)) | 0;
  }
  return 3000 + (Math.abs(hash) % 900_000);
}

async function ensureNotificationChannel(): Promise<void> {
  if (channelCreated || !isNativePlatformRuntime()) return;
  try {
    await LocalNotifications.createChannel({
      id: FLOCK_CHANNEL_ID,
      name: "OILOAK Recordatorios",
      description: "Recordatorios de recogida de huevos, salud y colección",
      importance: 4,
      visibility: 1,
      vibration: true,
    });
    channelCreated = true;
  } catch {
    // Web or older Android (< 8.0) does not need notification channels
  }
}

export async function checkNativeNotificationPermission(): Promise<
  "granted" | "denied" | "default" | "unavailable"
> {
  if (!isNativePlatformRuntime()) return "unavailable";
  try {
    const res = await LocalNotifications.checkPermissions();
    if (res.display === "granted") return "granted";
    if (res.display === "denied") return "denied";
    return "default";
  } catch {
    return "unavailable";
  }
}

export async function requestNativeNotificationPermission(): Promise<
  "granted" | "denied" | "unavailable"
> {
  if (!isNativePlatformRuntime()) return "unavailable";
  try {
    const current = await LocalNotifications.checkPermissions();
    if (current.display === "granted") return "granted";
    const res = await LocalNotifications.requestPermissions();
    return res.display === "granted" ? "granted" : "denied";
  } catch {
    return "unavailable";
  }
}

/**
 * Pure planner computing upcoming daily egg collection trigger Dates over the next 7 days.
 * Exported for deterministic unit testing.
 */
export function buildDailyEggNotificationDates(
  config: DailyEggReminderConfig,
  todayHandled: boolean,
  now = new Date()
): Date[] {
  if (!config.enabled) return [];
  const { hour, minute } = parseTimeHHMM(config.time, 20, 0);
  const weekdays = config.weekdays?.length ? config.weekdays : [0, 1, 2, 3, 4, 5, 6];
  const todayIso = localIsoDateOffset(0, now);
  const snoozedUntilMs =
    config.snoozedDate === todayIso && config.snoozedUntilIso
      ? Date.parse(config.snoozedUntilIso)
      : 0;

  const dates: Date[] = [];
  for (let offset = 0; offset < 7; offset++) {
    const candidate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + offset,
      hour,
      minute,
      0,
      0
    );
    if (!weekdays.includes(candidate.getDay())) continue;
    if (offset === 0) {
      if (todayHandled || config.lastDismissedDate === todayIso) continue;
      if (snoozedUntilMs && snoozedUntilMs > candidate.getTime()) {
        const snoozed = new Date(snoozedUntilMs);
        if (snoozed.getTime() > now.getTime()) {
          dates.push(snoozed);
        }
        continue;
      }
    }
    if (candidate.getTime() <= now.getTime()) continue;
    dates.push(candidate);
  }
  return dates;
}

/**
 * Pure planner computing upcoming Mon/Wed/Fri/Sun collection challenge notification dates.
 * - Immediately omits remaining dates in the current week when the weekly challenge is completed.
 * - Pre-schedules next week's reminders cleanly so notifications still fire if app stays closed.
 */
export function buildWeeklyCollectionNotificationSpecs(
  config: CollectionReminderConfig,
  collectionState: CollectionState,
  creditBalance: number,
  now = new Date()
): { fireAt: Date; slot: CollectionReminderSlot }[] {
  if (!config.enabled || !config.weekdays?.length) return [];

  const challenge = evaluateWeeklyChallenge(collectionState, creditBalance, now);
  if (challenge.allBreedsUnlocked) return [];

  const { hour, minute } = parseTimeHHMM(config.time, 18, 0);
  const currentWeek = getLocalWeekBounds(now);
  const todayIso = localIsoDateOffset(0, now);

  const specs: { fireAt: Date; slot: CollectionReminderSlot }[] = [];
  // Look ahead 14 days (covers remainder of current week + full next week)
  for (let offset = 0; offset < 14; offset++) {
    const candidate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + offset,
      hour,
      minute,
      0,
      0
    );
    if (candidate.getTime() <= now.getTime()) continue;

    const weekday = candidate.getDay();
    const slot = weekdayToCollectionReminderSlot(weekday);
    if (!slot) continue;
    if (!config.weekdays.includes(weekday as CollectionReminderConfig["weekdays"][number])) {
      continue;
    }

    const inCurrentWeek = candidate.getTime() <= currentWeek.weekEndMs;
    if (inCurrentWeek && challenge.isCompleted) {
      // Stop reminders for the rest of the current week once completed
      continue;
    }

    const candidateIso = localIsoDateOffset(offset, now);
    if (candidateIso === todayIso && config.lastDismissedDate === todayIso) {
      continue;
    }

    specs.push({ fireAt: candidate, slot });
  }
  return specs.slice(0, COLLECTION_IDS.length);
}

export async function syncNativeDailyEggNotifications(input: {
  config: DailyEggReminderConfig;
  todayHandled: boolean;
  title: string;
  body: string;
}): Promise<void> {
  if (!isNativePlatformRuntime()) return;
  try {
    await LocalNotifications.cancel({
      notifications: DAILY_IDS.map((id) => ({ id })),
    });
  } catch {
    // ignore if none pending
  }

  if (!input.config.enabled) return;
  const perm = await checkNativeNotificationPermission();
  if (perm !== "granted") return;

  await ensureNotificationChannel();
  const dates = buildDailyEggNotificationDates(input.config, input.todayHandled);
  if (dates.length === 0) return;

  const notifications: LocalNotificationSchema[] = dates.map((fireAt, idx) => ({
    id: DAILY_IDS[idx],
    title: input.title,
    body: input.body,
    channelId: FLOCK_CHANNEL_ID,
    schedule: {
      at: fireAt,
      allowWhileIdle: true,
    },
    extra: { route: "/eggs" },
  }));

  try {
    await LocalNotifications.schedule({ notifications });
  } catch {
    // Graceful fallback if OS refuses exact alarm
  }
}

export async function syncNativeWeeklyCollectionNotifications(input: {
  config: CollectionReminderConfig;
  collectionState: CollectionState;
  creditBalance: number;
  title: string;
  messages: Record<CollectionReminderSlot, string>;
}): Promise<void> {
  if (!isNativePlatformRuntime()) return;
  try {
    await LocalNotifications.cancel({
      notifications: COLLECTION_IDS.map((id) => ({ id })),
    });
  } catch {
    // ignore
  }

  if (!input.config.enabled) return;
  const perm = await checkNativeNotificationPermission();
  if (perm !== "granted") return;

  await ensureNotificationChannel();
  const specs = buildWeeklyCollectionNotificationSpecs(
    input.config,
    input.collectionState,
    input.creditBalance
  );
  if (specs.length === 0) return;

  const notifications: LocalNotificationSchema[] = specs.map((spec, idx) => ({
    id: COLLECTION_IDS[idx],
    title: input.title,
    body: input.messages[spec.slot],
    channelId: FLOCK_CHANNEL_ID,
    schedule: {
      at: spec.fireAt,
      allowWhileIdle: true,
    },
    extra: { route: "/collection" },
  }));

  try {
    await LocalNotifications.schedule({ notifications });
  } catch {
    // ignore
  }
}

export async function scheduleNativeManualReminder(reminder: Reminder): Promise<string | null> {
  if (!isNativePlatformRuntime()) return null;
  if (reminder.isCompleted || reminder.isCancelled) return null;

  const perm = await checkNativeNotificationPermission();
  if (perm !== "granted") return null;

  const [y, m, d] = (reminder.dueAt ?? "").split("-").map((v) => Number.parseInt(v, 10));
  if (!y || !m || !d) return null;

  const { hour, minute } = parseTimeHHMM(reminder.dueTime ?? undefined, 9, 0);
  const fireAt = new Date(y, m - 1, d, hour, minute, 0, 0);
  if (Number.isNaN(fireAt.getTime()) || fireAt.getTime() <= Date.now()) {
    return null;
  }

  await ensureNotificationChannel();
  const numericId = deterministicReminderNotificationId(reminder.id);
  try {
    await LocalNotifications.cancel({ notifications: [{ id: numericId }] });
  } catch {
    // ignore
  }

  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: numericId,
          title: "OILOAK",
          body: reminder.title,
          channelId: FLOCK_CHANNEL_ID,
          schedule: {
            at: fireAt,
            allowWhileIdle: true,
          },
          extra: { route: "/reminders", reminderId: reminder.id },
        },
      ],
    });
    return String(numericId);
  } catch {
    return null;
  }
}

export async function cancelNativeManualReminder(notificationId?: string | null): Promise<void> {
  if (!isNativePlatformRuntime() || !notificationId) return;
  const numericId = Number.parseInt(notificationId, 10);
  if (!Number.isFinite(numericId)) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: numericId }] });
  } catch {
    // ignore
  }
}
