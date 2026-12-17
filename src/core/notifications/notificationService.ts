import { localIsoDateOffset, localTimeHHMM } from "../database/eggRepository";
import { isLowFeedStock } from "../database/feedRepository";
import { getKitItemAlert } from "../database/healthRepository";
import type {
  AutomaticAlertItem,
  Buyer,
  DailyEggReminderConfig,
  EggCollection,
  FeedSupply,
  HealthRecord,
  MedicineKitItem,
  NotificationCategoryPrefs,
  Order,
  Reminder,
  Sale,
} from "../models";
import { getBuyerUsualEggCount } from "../database/economyRepository";
import { isNativePlatformRuntime } from "../platform/webStorage";
import {
  cancelNativeManualReminder,
  requestNativeNotificationPermission,
  scheduleNativeManualReminder,
} from "./nativeNotificationScheduler";

export async function requestLocalNotificationPermissions(): Promise<
  "granted" | "denied" | "unavailable"
> {
  if (isNativePlatformRuntime()) {
    return requestNativeNotificationPermission();
  }
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return "unavailable";
  }
  try {
    if (Notification.permission === "granted") return "granted";
    if (Notification.permission === "denied") return "denied";
    const result = await Notification.requestPermission();
    return result === "granted" ? "granted" : "denied";
  } catch {
    return "unavailable";
  }
}

export async function cancelScheduledNotification(
  notificationId?: string | null
): Promise<void> {
  if (isNativePlatformRuntime()) {
    await cancelNativeManualReminder(notificationId);
  }
}

export async function scheduleReminderNotification(
  reminder: Reminder
): Promise<string | null> {
  if (reminder.isCompleted || reminder.isCancelled) {
    return null;
  }
  if (isNativePlatformRuntime()) {
    return scheduleNativeManualReminder(reminder);
  }
  return null;
}

export function computeNextDueDate(
  dueAt: string,
  frequency: Reminder["frequency"],
  customIntervalDays?: number | null
): string | null {
  if (frequency === "once") return null;
  const d = new Date(`${dueAt}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  if (frequency === "daily") {
    d.setUTCDate(d.getUTCDate() + 1);
  } else if (frequency === "weekly") {
    d.setUTCDate(d.getUTCDate() + 7);
  } else if (frequency === "monthly") {
    d.setUTCMonth(d.getUTCMonth() + 1);
  } else if (frequency === "custom") {
    const days = Math.max(1, customIntervalDays ?? 1);
    d.setUTCDate(d.getUTCDate() + days);
  }
  return d.toISOString().slice(0, 10);
}

export function computeAutomaticAlerts(input: {
  healthRecords: HealthRecord[];
  kitItems: MedicineKitItem[];
  feedSupplies: FeedSupply[];
  orders: Order[];
  sales: Sale[];
  buyers?: Buyer[];
  prefs: NotificationCategoryPrefs;
  referenceDate?: Date;
}): AutomaticAlertItem[] {
  const ref = input.referenceDate ?? new Date();
  const today = ref.toISOString().slice(0, 10);
  const alerts: AutomaticAlertItem[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (item: AutomaticAlertItem) => {
    if (seenKeys.has(item.sourceKey)) return;
    seenKeys.add(item.sourceKey);
    alerts.push(item);
  };

  if (input.prefs.health) {
    for (const r of input.healthRecords) {
      if (r.deletedAt || r.status === "resolved") continue;
      if (r.nextDueAt) {
        pushUnique({
          id: `auto-hlth-due-${r.id}`,
          sourceKey: `health:due:${r.id}`,
          category: "health",
          title: r.title,
          dueAt: r.nextDueAt,
          isOverdue: r.nextDueAt < today,
          route: "/(tabs)/health",
        });
      } else if (r.type === "treatment" || r.type === "illness") {
        pushUnique({
          id: `auto-hlth-act-${r.id}`,
          sourceKey: `health:active:${r.id}`,
          category: "health",
          title: r.title,
          dueAt: r.endDate ?? r.recordedAt,
          isOverdue: Boolean(r.endDate && r.endDate < today),
          route: "/(tabs)/health",
        });
      }
    }
  }

  if (input.prefs.inventory) {
    for (const k of input.kitItems) {
      if (k.deletedAt) continue;
      const kitAlert = getKitItemAlert(k, ref);
      if (kitAlert) {
        pushUnique({
          id: `auto-kit-${k.id}`,
          sourceKey: `kit:${k.id}`,
          category: "inventory",
          title: k.name,
          dueAt: k.expiresAt ?? today,
          isOverdue: kitAlert === "expired" || kitAlert === "out_of_stock",
          route: "/(tabs)/health",
        });
      }
    }
    for (const f of input.feedSupplies) {
      if (f.deletedAt) continue;
      if (isLowFeedStock(f)) {
        pushUnique({
          id: `auto-feed-${f.id}`,
          sourceKey: `feed:${f.id}`,
          category: "inventory",
          title: f.name,
          dueAt: today,
          isOverdue: f.quantity <= 0,
          route: "/(tabs)/feed",
        });
      }
    }
  }

  if (input.prefs.orders) {
    for (const o of input.orders) {
      if (o.deletedAt || (o.status !== "pending" && o.status !== "prepared")) continue;
      const due = o.dueDate ?? o.orderDate;
      pushUnique({
        id: `auto-ord-${o.id}`,
        sourceKey: `order:${o.id}`,
        category: "orders",
        title: `${o.eggQuantity} eggs`,
        dueAt: due,
        isOverdue: due < today,
        route: "/(tabs)/economy",
      });
    }
    const twoDaysAhead = new Date(ref);
    twoDaysAhead.setUTCDate(twoDaysAhead.getUTCDate() + 2);
    const soonIso = twoDaysAhead.toISOString().slice(0, 10);
    for (const b of input.buyers ?? []) {
      if (
        b.deletedAt ||
        !b.isRegular ||
        b.customerStatus === "inactive" ||
        b.needState !== "needs" ||
        !b.nextDeliveryDate
      ) {
        continue;
      }
      if (b.nextDeliveryDate <= soonIso) {
        const qty = getBuyerUsualEggCount(b);
        pushUnique({
          id: `auto-reg-${b.id}`,
          sourceKey: `regular:${b.id}:${b.nextDeliveryDate}`,
          category: "orders",
          title: `${b.name}${qty > 0 ? ` (${qty})` : ""}`,
          dueAt: b.nextDeliveryDate,
          isOverdue: b.nextDeliveryDate < today,
          route: `/buyers/${b.id}`,
        });
      }
    }
  }

  if (input.prefs.payments) {
    for (const s of input.sales) {
      if (s.deletedAt || s.isCancelled || s.paymentStatus === "paid") continue;
      pushUnique({
        id: `auto-pay-${s.id}`,
        sourceKey: `payment:${s.id}`,
        category: "payments",
        title: `${s.eggQuantity} eggs`,
        dueAt: s.soldAt,
        isOverdue: s.soldAt < today,
        route: "/(tabs)/economy",
      });
    }
  }

  return alerts.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

export function isTodayProductionHandled(
  collections: EggCollection[],
  todayIso: string
): boolean {
  return collections.some((c) => !c.deletedAt && c.collectedAt === todayIso);
}

export function shouldShowDailyEggReminder(
  config: DailyEggReminderConfig | undefined,
  collections: EggCollection[],
  now = new Date()
): boolean {
  if (!config || !config.enabled) return false;
  const todayIso = localIsoDateOffset(0, now);
  if (isTodayProductionHandled(collections, todayIso)) return false;

  const weekday = now.getDay();
  const weekdays = config.weekdays?.length ? config.weekdays : [0, 1, 2, 3, 4, 5, 6];
  if (!weekdays.includes(weekday)) return false;

  const nowHHMM = localTimeHHMM(now);
  const targetTime = config.time || "20:00";
  if (nowHHMM < targetTime) return false;

  if (config.lastDismissedDate === todayIso) return false;

  if (
    config.snoozedDate === todayIso &&
    config.snoozedUntilIso &&
    now.getTime() < new Date(config.snoozedUntilIso).getTime()
  ) {
    return false;
  }

  return true;
}

export function shouldFireDailyBrowserNotification(
  config: DailyEggReminderConfig | undefined,
  collections: EggCollection[],
  now = new Date()
): boolean {
  if (!shouldShowDailyEggReminder(config, collections, now)) return false;
  const todayIso = localIsoDateOffset(0, now);
  return config?.lastNotifiedDate !== todayIso;
}

export function dismissDailyEggReminder(
  config: DailyEggReminderConfig,
  now = new Date()
): DailyEggReminderConfig {
  const todayIso = localIsoDateOffset(0, now);
  return {
    ...config,
    lastDismissedDate: todayIso,
    snoozedDate: null,
    snoozedUntilIso: null,
  };
}

export function snoozeDailyEggReminder(
  config: DailyEggReminderConfig,
  hours = 2,
  now = new Date()
): DailyEggReminderConfig {
  const todayIso = localIsoDateOffset(0, now);
  const until = new Date(now.getTime() + Math.max(1, hours) * 3600000).toISOString();
  return {
    ...config,
    snoozedDate: todayIso,
    snoozedUntilIso: until,
  };
}

export function markDailyEggReminderNotified(
  config: DailyEggReminderConfig,
  now = new Date()
): DailyEggReminderConfig {
  const todayIso = localIsoDateOffset(0, now);
  return {
    ...config,
    lastNotifiedDate: todayIso,
  };
}
