import type { EntityId, ISODateOnlyString, ISODateString, SyncMetadata } from "./common";

export type ReminderCategory =
  | "collection"
  | "cleaning"
  | "feeding"
  | "health"
  | "order"
  | "general";

export type ReminderFrequency = "once" | "daily" | "weekly" | "monthly" | "custom";

export type ReminderTargetType = "coop" | "group" | "hen";

export interface Reminder extends SyncMetadata {
  id: EntityId;
  title: string;
  category: ReminderCategory;
  dueAt: ISODateOnlyString;
  dueTime?: string | null;
  frequency: ReminderFrequency;
  customIntervalDays?: number | null;
  targetType?: ReminderTargetType | null;
  targetId?: EntityId | null;
  notificationId?: string | null;
  isCompleted: boolean;
  isCancelled?: boolean;
  completedAt?: ISODateString | null;
  notes?: string | null;
}

export interface NotificationCategoryPrefs {
  health: boolean;
  feeding: boolean;
  cleaning: boolean;
  inventory: boolean;
  orders: boolean;
  payments: boolean;
  general: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationCategoryPrefs = {
  health: true,
  feeding: true,
  cleaning: true,
  inventory: true,
  orders: true,
  payments: false, // Disabled by default unless user enables it
  general: true,
};

export interface AutomaticAlertItem {
  id: string;
  sourceKey: string;
  category: keyof NotificationCategoryPrefs;
  title: string;
  dueAt: ISODateOnlyString;
  isOverdue: boolean;
  route: "/(tabs)/health" | "/(tabs)/feed" | "/(tabs)/economy" | `/buyers/${string}`;
}
