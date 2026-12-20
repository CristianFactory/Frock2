import type { CurrencyCode, DateFormatPreference, ManagementMode } from "./common";
import { DEFAULT_EGG_PRICING, type EggPricingConfig } from "./economy";

export type SupportedLocale = "es" | "fr" | "en" | "eu" | "pt";

export type ThemePreference = "light" | "dark" | "system";

export type UiScalePreference = "S" | "M" | "L" | "XL";

export interface UiScaleOption {
  value: UiScalePreference;
  percent: number;
  label: string;
}

export const UI_SCALE_OPTIONS: readonly UiScaleOption[] = [
  { value: "S", percent: 100, label: "S — 100 %" },
  { value: "M", percent: 110, label: "M — 110 %" },
  { value: "L", percent: 120, label: "L — 120 %" },
  { value: "XL", percent: 135, label: "XL — 135 %" },
];

export function normalizeUiScalePreference(value: unknown): UiScalePreference {
  if (value === "S" || value === "M" || value === "L" || value === "XL") {
    return value;
  }
  return "S";
}

export const UI_SCALE_MULTIPLIERS: Readonly<Record<UiScalePreference, number>> = {
  S: 1,
  M: 1.1,
  L: 1.2,
  XL: 1.35,
};

export function getUiScaleFactor(value: unknown): number {
  return UI_SCALE_MULTIPLIERS[normalizeUiScalePreference(value)];
}

export type WeightUnitPreference = "kg" | "g" | "lb";

export interface DailyEggReminderConfig {
  enabled: boolean;
  time: string; // HH:mm local time
  weekdays: number[]; // 0 (Sunday) - 6 (Saturday)
  lastDismissedDate?: string | null; // YYYY-MM-DD
  snoozedDate?: string | null; // YYYY-MM-DD
  snoozedUntilIso?: string | null;
  lastNotifiedDate?: string | null; // YYYY-MM-DD
}

export const DEFAULT_DAILY_EGG_REMINDER: DailyEggReminderConfig = {
  enabled: true,
  time: "20:00",
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  lastDismissedDate: null,
  snoozedDate: null,
  snoozedUntilIso: null,
  lastNotifiedDate: null,
};

export type CollectionReminderWeekday = 1 | 3 | 5 | 0; // Monday, Wednesday, Friday, Sunday

export const COLLECTION_REMINDER_WEEKDAYS: readonly CollectionReminderWeekday[] = [1, 3, 5, 0];

export interface CollectionReminderConfig {
  enabled: boolean;
  time: string; // HH:mm local time
  weekdays: CollectionReminderWeekday[];
  lastNotifiedWeekKey?: string | null;
  lastNotifiedDate?: string | null; // YYYY-MM-DD
  lastDismissedDate?: string | null; // YYYY-MM-DD
}

export const DEFAULT_COLLECTION_REMINDER: CollectionReminderConfig = {
  enabled: true,
  time: "19:00",
  weekdays: [1, 3, 5, 0],
  lastNotifiedWeekKey: null,
  lastNotifiedDate: null,
  lastDismissedDate: null,
};

export type DashboardMode = "simple" | "full" | "custom";

export type DashboardCardSize = "compact" | "large";

export type DashboardQuickActionId =
  | "register_eggs"
  | "new_order"
  | "register_autoconsumo";

export const ALL_DASHBOARD_QUICK_ACTIONS: readonly DashboardQuickActionId[] = [
  "register_eggs",
  "new_order",
  "register_autoconsumo",
];

export type DashboardModuleId =
  | "egg_collection"
  | "available_eggs"
  | "weather"
  | "orders_customers"
  | "autoconsumo"
  | "my_hens"
  | "health"
  | "feed"
  | "economy"
  | "stats"
  | "reminders";

export interface DashboardLayoutConfig {
  mode: DashboardMode;
  cardSize: DashboardCardSize;
  order: DashboardModuleId[];
  enabledModules: DashboardModuleId[];
  quickActionOrder?: DashboardQuickActionId[];
  enabledQuickActions?: DashboardQuickActionId[];
}

export const ALL_DASHBOARD_MODULES: readonly DashboardModuleId[] = [
  "egg_collection",
  "weather",
  "orders_customers",
  "autoconsumo",
  "my_hens",
  "available_eggs",
  "health",
  "feed",
  "economy",
  "stats",
  "reminders",
];

export const SIMPLE_DASHBOARD_MODULES: readonly DashboardModuleId[] = [
  "egg_collection",
  "weather",
  "orders_customers",
  "autoconsumo",
  "my_hens",
  "available_eggs",
];

export const DEFAULT_DASHBOARD_LAYOUT: DashboardLayoutConfig = {
  mode: "simple",
  cardSize: "large",
  order: [...ALL_DASHBOARD_MODULES],
  enabledModules: [...SIMPLE_DASHBOARD_MODULES],
  quickActionOrder: [...ALL_DASHBOARD_QUICK_ACTIONS],
  enabledQuickActions: [...ALL_DASHBOARD_QUICK_ACTIONS],
};

export interface AppSettings {
  farmName: string;
  brandTagline?: string;
  locale: SupportedLocale;
  theme: ThemePreference;
  uiScale: UiScalePreference;
  currency: CurrencyCode;
  dateFormat: DateFormatPreference;
  weightUnit: WeightUnitPreference;
  defaultFeedThreshold: number;
  customExpenseCategories: string[];
  customFeedTypes: string[];
  defaultManagementMode: ManagementMode;
  eggPricing: EggPricingConfig;
  dailyEggReminder: DailyEggReminderConfig;
  collectionReminder: CollectionReminderConfig;
  dashboardLayout: DashboardLayoutConfig;
  welcomeGuideCompleted: boolean;
  demoDataEnabled: boolean;
  schemaVersion: number;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  farmName: "",
  brandTagline: "",
  locale: "es",
  theme: "system",
  uiScale: "S",
  currency: "EUR",
  dateFormat: "DD/MM/YYYY",
  weightUnit: "kg",
  defaultFeedThreshold: 5,
  customExpenseCategories: [],
  customFeedTypes: [],
  defaultManagementMode: "hybrid",
  eggPricing: DEFAULT_EGG_PRICING,
  dailyEggReminder: DEFAULT_DAILY_EGG_REMINDER,
  collectionReminder: DEFAULT_COLLECTION_REMINDER,
  dashboardLayout: DEFAULT_DASHBOARD_LAYOUT,
  welcomeGuideCompleted: false,
  demoDataEnabled: true,
  schemaVersion: 10,
};
