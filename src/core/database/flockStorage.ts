import { AsyncStorage, createRuntimeBackendProxy } from "../platform/webStorage";
import type { PhotoRuntimeDeps } from "../platform/photoStorage";
import { normalizeCollectionReminderConfig } from "../collection/weeklyChallenge";
import { normalizeDashboardLayout } from "../dashboard/dashboardLayout";
import {
  DEFAULT_APP_SETTINGS,
  normalizeUiScalePreference,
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
  SqliteEggRepository,
  type EggRepository,
} from "./eggRepository";
import {
  economyRepository,
  SqliteEconomyRepository,
  type EconomyRepository,
} from "./economyRepository";
import {
  feedRepository,
  SqliteFeedRepository,
  type FeedRepository,
} from "./feedRepository";
import {
  flockRepository,
  SqliteFlockRepository,
  type FlockRepository,
  type KeyValueStore,
} from "./flockRepository";
import {
  computeHealthAlerts,
  healthRepository,
  SqliteHealthRepository,
  type HealthRepository,
} from "./healthRepository";
import { LATEST_SCHEMA_VERSION, runMigrations } from "./migrations";
import { ExpoSqliteDriver } from "./sqliteDriver";
import { runPreferencesToSqliteMigration } from "./sqliteMigration";

const SETTINGS_STORAGE_KEY = "flock:app_settings:v1";

function monthStartIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

function parseAppSettings(raw: string | null): AppSettings {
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
      uiScale: normalizeUiScalePreference(parsed.uiScale),
      welcomeGuideCompleted:
        typeof parsed.welcomeGuideCompleted === "boolean"
          ? parsed.welcomeGuideCompleted
          : false,
      schemaVersion: LATEST_SCHEMA_VERSION,
    };
  } catch {
    return { ...DEFAULT_APP_SETTINGS, schemaVersion: LATEST_SCHEMA_VERSION };
  }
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

interface DashboardRepos {
  flockRepo: FlockRepository;
  eggRepo: EggRepository;
  healthRepo: HealthRepository;
  feedRepo: FeedRepository;
  economyRepo: EconomyRepository;
}

async function buildDashboardSummary(
  settings: AppSettings,
  repos: DashboardRepos = {
    flockRepo: flockRepository,
    eggRepo: eggRepository,
    healthRepo: healthRepository,
    feedRepo: feedRepository,
    economyRepo: economyRepository,
  }
): Promise<DashboardSummary> {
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
    repos.flockRepo.listCoops(false),
    repos.flockRepo.listGroups({ includeDemo: false }),
    repos.flockRepo.listHens({ includeDemo: false }),
    repos.eggRepo.listCollections({ includeDemo: false }),
    repos.eggRepo.listMovements(false),
    repos.healthRepo.listRecords(),
    repos.healthRepo.listMedicineItems(),
    repos.feedRepo.listSupplies(),
    repos.feedRepo.listFeedExpenses(),
    repos.economyRepo.listSales(),
    repos.economyRepo.listOrders(),
    repos.economyRepo.listExpenses(),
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

export class SqliteFlockStorage implements FlockStorage {
  private driver: DatabaseDriver | null = null;
  private settingsStore: KeyValueStore;
  private photoDeps?: PhotoRuntimeDeps;
  private initPromise: Promise<{ schemaVersion: number }> | null = null;

  constructor(options?: {
    driver?: DatabaseDriver;
    settingsStore?: KeyValueStore;
    photoDeps?: PhotoRuntimeDeps;
  }) {
    if (options?.driver) this.driver = options.driver;
    this.settingsStore = options?.settingsStore ?? AsyncStorage;
    this.photoDeps = options?.photoDeps;
  }

  private async ensureDriver(): Promise<DatabaseDriver> {
    if (!this.driver) {
      this.driver = await ExpoSqliteDriver.open("flock.db");
    }
    return this.driver;
  }

  async init(): Promise<{ schemaVersion: number }> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      await AsyncStorage.ensureReady();
      const driver = await this.ensureDriver();
      const schemaVersion = await runMigrations(driver);
      await runPreferencesToSqliteMigration({
        driver,
        store: this.settingsStore,
        photoDeps: this.photoDeps,
      });
      return { schemaVersion };
    })().finally(() => {
      this.initPromise = null;
    });

    return this.initPromise;
  }

  async getSettings(): Promise<AppSettings> {
    // Primary storage on Android for settings/UI preferences is Capacitor Preferences
    const rawFromPrefs = await this.settingsStore.getItem(SETTINGS_STORAGE_KEY);
    if (rawFromPrefs) {
      return parseAppSettings(rawFromPrefs);
    }

    // One-time fallback if a previous SQLite build saved settings inside app_settings
    const driver = await this.ensureDriver();
    try {
      const row = await driver.getFirstAsync<{ value: string }>(
        "SELECT value FROM app_settings WHERE key = ?",
        [SETTINGS_STORAGE_KEY]
      );
      if (row?.value) {
        await this.settingsStore.setItem(SETTINGS_STORAGE_KEY, row.value);
        return parseAppSettings(row.value);
      }
    } catch {
      // Ignore if app_settings doesn't exist before init()
    }

    return { ...DEFAULT_APP_SETTINGS, schemaVersion: LATEST_SCHEMA_VERSION };
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    const normalized: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      ...settings,
      collectionReminder: normalizeCollectionReminderConfig(settings.collectionReminder),
      dashboardLayout: normalizeDashboardLayout(settings.dashboardLayout),
      uiScale: normalizeUiScalePreference(settings.uiScale),
      schemaVersion: LATEST_SCHEMA_VERSION,
    };
    await this.settingsStore.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
  }

  async setDemoDataEnabled(_enabled: boolean): Promise<void> {
    // Demo data is evaluated dynamically and never mixed with real records.
  }

  async getDashboardSummary(settings: AppSettings): Promise<DashboardSummary> {
    const driver = await this.ensureDriver();
    return buildDashboardSummary(settings, {
      flockRepo: new SqliteFlockRepository(driver, this.photoDeps),
      eggRepo: new SqliteEggRepository(driver),
      healthRepo: new SqliteHealthRepository(driver),
      feedRepo: new SqliteFeedRepository(driver),
      economyRepo: new SqliteEconomyRepository(driver),
    });
  }
}

export class WebFlockStorage implements FlockStorage {
  private store: KeyValueStore;

  constructor(store: KeyValueStore = AsyncStorage) {
    this.store = store;
  }

  async init(): Promise<{ schemaVersion: number }> {
    await AsyncStorage.ensureReady();
    return { schemaVersion: LATEST_SCHEMA_VERSION };
  }

  async getSettings(): Promise<AppSettings> {
    const raw = await this.store.getItem(SETTINGS_STORAGE_KEY);
    return parseAppSettings(raw);
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    const normalized: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      ...settings,
      uiScale: normalizeUiScalePreference(settings.uiScale),
    };
    await this.store.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
  }

  async setDemoDataEnabled(_enabled: boolean): Promise<void> {
    // Demo data is evaluated dynamically and never mixed with real records.
  }

  async getDashboardSummary(settings: AppSettings): Promise<DashboardSummary> {
    return buildDashboardSummary(settings);
  }
}

export const flockStorage: FlockStorage = createRuntimeBackendProxy<FlockStorage>(
  () => new WebFlockStorage(),
  () => new SqliteFlockStorage()
);
