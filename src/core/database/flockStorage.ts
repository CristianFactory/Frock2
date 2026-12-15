import { AsyncStorage, Platform } from "../platform/webStorage";
import { normalizeCollectionReminderConfig } from "../collection/weeklyChallenge";
import { normalizeDashboardLayout } from "../dashboard/dashboardLayout";
import {
  DEFAULT_APP_SETTINGS,
  type AppSettings,
  type DashboardSummary,
  type FlockGroup,
  type Hen,
  type Reminder,
} from "../models";
import { createDemoDataset } from "./demoSeed";
import type { DatabaseDriver } from "./driver";
import {
  computeEggStockSummary,
  computeProductionMetrics,
  eggRepository,
} from "./eggRepository";
import { economyRepository } from "./economyRepository";
import { feedRepository } from "./feedRepository";
import { flockRepository } from "./flockRepository";
import { computeHealthAlerts, healthRepository } from "./healthRepository";
import { LATEST_SCHEMA_VERSION, runMigrations } from "./migrations";
import { ExpoSqliteDriver } from "./sqliteDriver";

const SETTINGS_STORAGE_KEY = "flock:app_settings:v1";

function monthStartIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

export interface FlockStorage {
  init(): Promise<{ schemaVersion: number }>;
  getSettings(): Promise<AppSettings>;
  saveSettings(settings: AppSettings): Promise<void>;
  getDashboardSummary(settings: AppSettings): Promise<DashboardSummary>;
  setDemoDataEnabled(enabled: boolean): Promise<void>;
}

export function computeTotalBirdsCount(groups: FlockGroup[], hens: Hen[]): number {
  const groupBirds = groups.reduce((acc, g) => acc + g.birdCount, 0);
  const ungroupedIndividualHensCount = hens.filter(
    (h) => (h.status === "active" || h.status === "sick") && !h.groupId
  ).length;
  return groupBirds + ungroupedIndividualHensCount;
}

async function buildDashboardSummary(settings: AppSettings): Promise<DashboardSummary> {
  const [
    realCoops,
    realGroups,
    realHens,
    realCollections,
    realMovements,
    realHealthRecords,
    realKitItems,
    realFeedSupplies,
    realFeedExpenses,
    realSales,
    realOrders,
    realAllExpenses,
  ] = await Promise.all([
    flockRepository.listCoops(false),
    flockRepository.listGroups({ includeDemo: false }),
    flockRepository.listHens({ includeDemo: false }),
    eggRepository.listCollections({ includeDemo: false }),
    eggRepository.listMovements(false),
    healthRepository.listRecords(),
    healthRepository.listMedicineItems(),
    feedRepository.listSupplies(),
    feedRepository.listFeedExpenses(),
    economyRepository.listSales(),
    economyRepository.listOrders(),
    economyRepository.listExpenses(),
  ]);

  const hasRealData =
    realCoops.length > 0 ||
    realGroups.length > 0 ||
    realHens.length > 0 ||
    realCollections.length > 0 ||
    realHealthRecords.length > 0 ||
    realKitItems.length > 0 ||
    realFeedSupplies.length > 0 ||
    realFeedExpenses.length > 0 ||
    realSales.length > 0 ||
    realOrders.length > 0 ||
    realAllExpenses.length > 0;

  const useDemo = !hasRealData && settings.demoDataEnabled;

  const coops = useDemo ? createDemoDataset().coops : realCoops;
  const groups = useDemo ? createDemoDataset().groups : realGroups;
  const hens = useDemo ? createDemoDataset().hens : realHens;
  const collections = useDemo ? createDemoDataset().eggCollections : realCollections;
  const movements = useDemo ? [] : realMovements;

  const metrics = computeProductionMetrics(collections, coops, groups);
  const stock = computeEggStockSummary(collections, movements);
  const healthAlerts = computeHealthAlerts(realHealthRecords, realKitItems);

  const activeCoopsCount = coops.filter((c) => c.isActive && !c.deletedAt).length;
  const activeOrSickHens = hens.filter(
    (h) => h.status === "active" || h.status === "sick"
  );
  const individualHensCount = activeOrSickHens.length;
  const totalBirdsCount = computeTotalBirdsCount(groups, hens);

  const demo = useDemo ? createDemoDataset() : null;
  const monthStart = monthStartIso();

  const activeRealSales = realSales.filter((s) => !s.isCancelled);
  const pendingOrdersCount = demo
    ? demo.orders.filter((o) => o.status === "pending" || o.status === "prepared").length
    : realOrders.filter((o) => o.status === "pending" || o.status === "prepared").length;
  const pendingReceivablesCents = demo
    ? demo.sales
        .filter((s) => s.paymentStatus !== "paid")
        .reduce((acc, s) => acc + Math.max(0, s.totalCents - s.paidCents), 0)
    : activeRealSales
        .filter((s) => s.paymentStatus !== "paid")
        .reduce((acc, s) => acc + Math.max(0, s.totalCents - s.paidCents), 0);
  const monthlyIncomeCents = demo
    ? demo.sales
        .filter((s) => s.soldAt >= monthStart)
        .reduce((acc, s) => acc + s.paidCents, 0)
    : activeRealSales
        .filter((s) => s.soldAt >= monthStart)
        .reduce((acc, s) => acc + s.paidCents, 0);
  const monthlyExpensesCents = demo
    ? demo.expenses
        .filter((e) => e.incurredAt >= monthStart)
        .reduce((acc, e) => acc + e.amountCents, 0)
    : realAllExpenses
        .filter((e) => e.incurredAt >= monthStart)
        .reduce((acc, e) => acc + e.amountCents, 0);
  const upcomingReminders: Reminder[] = demo
    ? demo.reminders.filter((r) => !r.isCompleted).slice(0, 5)
    : [];

  return {
    isDemoData: useDemo,
    activeCoopsCount,
    totalBirdsCount,
    flockGroupsCount: groups.length,
    individualHensCount,
    eggsToday: metrics.today,
    eggsLast7Days: metrics.last7Days,
    availableEggs: stock.available,
    dailyAverage7d: metrics.dailyAverage7d,
    evolutionPercent: metrics.evolutionPercent,
    healthActiveIssuesCount: healthAlerts.activeIssuesCount,
    healthActiveTreatmentsCount: healthAlerts.activeTreatmentsCount,
    healthUpcomingPreventionCount: healthAlerts.upcomingPreventionCount,
    healthKitAlertsCount: healthAlerts.kitAlertsCount,
    healthAlertItems: [
      ...healthAlerts.activeIssues,
      ...healthAlerts.activeTreatments,
      ...healthAlerts.upcomingPreventions,
    ].slice(0, 5),
    pendingOrdersCount,
    pendingReceivablesCents,
    monthlyIncomeCents,
    monthlyExpensesCents,
    upcomingRemindersCount: upcomingReminders.length,
    recentCollections: [...collections]
      .sort((a, b) => b.collectedAt.localeCompare(a.collectedAt))
      .slice(0, 5),
    upcomingReminders,
  };
}

class SqliteFlockStorage implements FlockStorage {
  private driver: DatabaseDriver | null = null;

  private async ensureDriver(): Promise<DatabaseDriver> {
    if (!this.driver) {
      this.driver = await ExpoSqliteDriver.open("flock.db");
    }
    return this.driver;
  }

  async init(): Promise<{ schemaVersion: number }> {
    const driver = await this.ensureDriver();
    const version = await runMigrations(driver);
    return { schemaVersion: version };
  }

  async getSettings(): Promise<AppSettings> {
    const driver = await this.ensureDriver();
    const row = await driver.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_settings WHERE key = ?",
      [SETTINGS_STORAGE_KEY]
    );
    if (!row) {
      return { ...DEFAULT_APP_SETTINGS, schemaVersion: LATEST_SCHEMA_VERSION };
    }
    try {
      const parsed = JSON.parse(row.value) as Partial<AppSettings>;
      return {
        ...DEFAULT_APP_SETTINGS,
        ...parsed,
        eggPricing: {
          ...DEFAULT_APP_SETTINGS.eggPricing,
          ...(parsed.eggPricing ?? {}),
        },
        dailyEggReminder: {
          ...DEFAULT_APP_SETTINGS.dailyEggReminder,
          ...(parsed.dailyEggReminder ?? {}),
        },
        collectionReminder: normalizeCollectionReminderConfig(parsed.collectionReminder),
        dashboardLayout: normalizeDashboardLayout(parsed.dashboardLayout),
        schemaVersion: LATEST_SCHEMA_VERSION,
      };
    } catch {
      return { ...DEFAULT_APP_SETTINGS, schemaVersion: LATEST_SCHEMA_VERSION };
    }
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    await driver.runAsync(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [SETTINGS_STORAGE_KEY, JSON.stringify(settings), now]
    );
  }

  async setDemoDataEnabled(_enabled: boolean): Promise<void> {
    // Demo data is evaluated dynamically and never mixed with real records.
  }

  async getDashboardSummary(settings: AppSettings): Promise<DashboardSummary> {
    return buildDashboardSummary(settings);
  }
}

class WebFlockStorage implements FlockStorage {
  async init(): Promise<{ schemaVersion: number }> {
    return { schemaVersion: LATEST_SCHEMA_VERSION };
  }

  async getSettings(): Promise<AppSettings> {
    const raw = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_APP_SETTINGS, schemaVersion: LATEST_SCHEMA_VERSION };
    }
    try {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        ...DEFAULT_APP_SETTINGS,
        ...parsed,
        eggPricing: {
          ...DEFAULT_APP_SETTINGS.eggPricing,
          ...(parsed.eggPricing ?? {}),
        },
        dailyEggReminder: {
          ...DEFAULT_APP_SETTINGS.dailyEggReminder,
          ...(parsed.dailyEggReminder ?? {}),
        },
        collectionReminder: normalizeCollectionReminderConfig(parsed.collectionReminder),
        dashboardLayout: normalizeDashboardLayout(parsed.dashboardLayout),
        schemaVersion: LATEST_SCHEMA_VERSION,
      };
    } catch {
      return { ...DEFAULT_APP_SETTINGS, schemaVersion: LATEST_SCHEMA_VERSION };
    }
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  }

  async setDemoDataEnabled(_enabled: boolean): Promise<void> {
    // Demo data is evaluated dynamically and never mixed with real records.
  }

  async getDashboardSummary(settings: AppSettings): Promise<DashboardSummary> {
    return buildDashboardSummary(settings);
  }
}

export const flockStorage: FlockStorage =
  Platform.OS === "web" ? new WebFlockStorage() : new SqliteFlockStorage();
