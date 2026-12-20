import {
  AlertTriangle,
  Check,
  ChevronRight,
  FlaskConical,
  Plus,
  ShoppingBag,
  Utensils,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { GoldenEggVector } from "../components/brand/FlockArtwork";
import { FlockBrandDivider } from "../components/brand/FlockBrandSystem";
import { FlockMenuBanner } from "../components/brand/FlockMenuBanner";
import { DashboardCollectionCard } from "../components/collection/DashboardCollectionCard";
import { WeeklyChallengeCard } from "../components/collection/WeeklyChallengeCard";
import {
  DashboardModuleCard,
  type OrderSnapshot,
} from "../components/dashboard/DashboardModuleCards";
import { QuickOrderModal } from "../components/economy/QuickOrderModal";
import {
  CollectionFormModal,
  type CollectionFormValues,
} from "../components/eggs/CollectionFormModal";
import {
  SelfConsumptionModal,
  type SelfConsumptionValues,
} from "../components/eggs/SelfConsumptionModal";
import { AppHeader } from "../components/ui/AppHeader";
import { Card } from "../components/ui/Card";
import { ScreenContainer } from "../components/ui/ScreenContainer";
import {
  normalizeDashboardLayout,
  resolveDashboardComposition,
} from "../core/dashboard/dashboardLayout";
import { createDemoDataset } from "../core/database/demoSeed";
import { economyRepository } from "../core/database/economyRepository";
import {
  computeEggStockSummary,
  computeProductionMetrics,
  eggRepository,
  localIsoDateOffset,
} from "../core/database/eggRepository";
import { feedRepository, isLowFeedStock } from "../core/database/feedRepository";
import { flockRepository } from "../core/database/flockRepository";
import { reminderRepository } from "../core/database/reminderRepository";
import type {
  Buyer,
  Coop,
  EggCollection,
  EggInventoryMovement,
  FeedSupply,
  FlockGroup,
  Order,
  Reminder,
  Sale,
  WaterCareLog,
} from "../core/models";
import { useAppRouter } from "../core/navigation/RouterContext";
import {
  markDailyEggReminderNotified,
  shouldFireDailyBrowserNotification,
} from "../core/notifications/notificationService";
import { useFlockApp } from "../core/state/FlockAppContext";
import { mapEggError } from "../core/utils/errorMessages";
import { formatDateShort } from "../core/utils/formatting";
import { useTranslation } from "../i18n/I18nProvider";
import { getUiCopy } from "../i18n/uiCopy";
import { useFlockTheme } from "../theme/ThemeProvider";

interface DashboardScreenProps {
  onOpenDrawer?: () => void;
}

export function DashboardScreen({ onOpenDrawer }: DashboardScreenProps) {
  const { palette, resolvedScheme } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const { navigate } = useAppRouter();
  const { settings, summary, refreshSummary, updateSettings, setDemoDataEnabled } = useFlockApp();

  const [collections, setCollections] = useState<EggCollection[]>([]);
  const [realCollections, setRealCollections] = useState<EggCollection[]>([]);
  const [realMovements, setRealMovements] = useState<EggInventoryMovement[]>([]);
  const [coops, setCoops] = useState<Coop[]>([]);
  const [groups, setGroups] = useState<FlockGroup[]>([]);
  const [realCoops, setRealCoops] = useState<Coop[]>([]);
  const [realGroups, setRealGroups] = useState<FlockGroup[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [realBuyers, setRealBuyers] = useState<Buyer[]>([]);
  const [realSales, setRealSales] = useState<Sale[]>([]);
  const [feedSupplies, setFeedSupplies] = useState<FeedSupply[]>([]);
  const [latestWaterCare, setLatestWaterCare] = useState<WaterCareLog | null>(null);
  const [lowFeedCount, setLowFeedCount] = useState(0);

  const [quickOrderOpen, setQuickOrderOpen] = useState(false);
  const [eggModalOpen, setEggModalOpen] = useState(false);
  const [eggModalDate, setEggModalDate] = useState<string | undefined>(undefined);
  const [autoconsumoModalOpen, setAutoconsumoModalOpen] = useState(false);
  const [autoconsumoError, setAutoconsumoError] = useState<string | null>(null);
  const [eggError, setEggError] = useState<string | null>(null);
  const [eggToast, setEggToast] = useState<string | null>(null);
  const [eggPulseKey, setEggPulseKey] = useState(0);

  const isDemo = Boolean(summary?.isDemoData);

  const loadDashboardDetails = useCallback(async () => {
    const [
      realCols,
      rMovs,
      rCoops,
      rGroups,
      realRems,
      supplies,
      waterLogs,
      bList,
      oList,
      sList,
    ] = await Promise.all([
      eggRepository.listCollections({ includeDemo: false }),
      eggRepository.listMovements(false),
      flockRepository.listCoops(false),
      flockRepository.listGroups({ includeDemo: false }),
      reminderRepository.listReminders(),
      feedRepository.listSupplies(),
      feedRepository.listWaterCareLogs(),
      economyRepository.listBuyers(),
      economyRepository.listOrders(),
      economyRepository.listSales(),
    ]);

    setRealCollections(realCols);
    setRealMovements(rMovs);
    setRealCoops(rCoops);
    setRealGroups(rGroups);
    setRealBuyers(bList);
    setRealSales(sList);
    setFeedSupplies(supplies);
    setLatestWaterCare(waterLogs[0] ?? null);

    if (isDemo) {
      const demo = createDemoDataset();
      setCollections(demo.eggCollections);
      setCoops(demo.coops);
      setGroups(demo.groups);
      setReminders(demo.reminders);
      setOrders(demo.orders);
      setSales(demo.sales);
      setLowFeedCount(0);
    } else {
      setCollections(realCols);
      setCoops(rCoops);
      setGroups(rGroups);
      setReminders(realRems);
      setOrders(oList);
      setSales(sList);
      setLowFeedCount(supplies.filter((s) => isLowFeedStock(s)).length);
    }
  }, [isDemo]);

  useEffect(() => {
    loadDashboardDetails();
  }, [loadDashboardDetails, summary]);

  useEffect(() => {
    if (!eggToast) return;
    const timer = setTimeout(() => setEggToast(null), 3500);
    return () => clearTimeout(timer);
  }, [eggToast]);

  // Deduplicated local browser notification when enabled & configured time reached
  useEffect(() => {
    if (isDemo) return;
    if (
      typeof window === "undefined" ||
      typeof Notification === "undefined" ||
      Notification.permission !== "granted"
    ) {
      return;
    }
    const checkAndNotify = () => {
      if (shouldFireDailyBrowserNotification(settings.dailyEggReminder, collections)) {
        try {
          new Notification("OILOAK", {
            body: copy.dashboard.dailyReminder.title,
            tag: `flock-daily-eggs-${localIsoDateOffset(0)}`,
          });
        } catch {
          // Ignore browser environments restricting Notification constructor
        }
        updateSettings({
          dailyEggReminder: markDailyEggReminderNotified(settings.dailyEggReminder),
        });
      }
    };
    checkAndNotify();
    const interval = setInterval(checkAndNotify, 60_000);
    return () => clearInterval(interval);
  }, [
    collections,
    copy.dashboard.dailyReminder.title,
    isDemo,
    settings.dailyEggReminder,
    updateSettings,
  ]);

  const production = useMemo(
    () => computeProductionMetrics(collections, coops, groups),
    [collections, coops, groups]
  );

  const realStock = useMemo(
    () => computeEggStockSummary(realCollections, realMovements),
    [realCollections, realMovements]
  );

  const consumptionMovements = useMemo(
    () =>
      realMovements.filter(
        (m) => m.movementType === "consumption" && m.quantity > 0
      ),
    [realMovements]
  );

  const orderSnapshot: OrderSnapshot = useMemo(() => {
    const todayLocal = localIsoDateOffset(0);
    const tomorrowLocal = localIsoDateOffset(1);
    const activeOrders = orders.filter(
      (o) => !o.deletedAt && (o.status === "pending" || o.status === "prepared")
    );
    let todayCount = 0;
    let tomorrowCount = 0;
    let overdueCount = 0;
    let eggsToPrep = 0;

    for (const o of activeOrders) {
      const targetDate = o.dueDate ?? o.orderDate;
      if (targetDate < todayLocal) overdueCount += 1;
      else if (targetDate === todayLocal) todayCount += 1;
      else if (targetDate === tomorrowLocal) tomorrowCount += 1;
      eggsToPrep += o.eggQuantity;
    }

    const unpaidSales = sales.filter(
      (s) => !s.deletedAt && !s.isCancelled && s.totalCents - s.paidCents > 0
    );
    const unpaidCents = unpaidSales.reduce((acc, s) => acc + (s.totalCents - s.paidCents), 0);

    return {
      todayCount,
      tomorrowCount,
      overdueCount,
      eggsToPrep,
      unpaidCount: unpaidSales.length,
      unpaidCents,
    };
  }, [orders, sales]);

  const upcomingTasks = useMemo(() => {
    return reminders
      .filter((r) => !r.isCompleted && !r.isCancelled)
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
      .slice(0, 3);
  }, [reminders]);

  const dashboardLayout = useMemo(
    () => normalizeDashboardLayout(settings.dashboardLayout),
    [settings.dashboardLayout]
  );

  const dashboardComposition = useMemo(
    () => resolveDashboardComposition(dashboardLayout),
    [dashboardLayout]
  );
  const visibleModules = dashboardComposition.customizableModules;
  const visibleQuickActions = dashboardComposition.quickActions;

  const totalAlertsCount =
    (summary?.healthActiveIssuesCount ?? 0) +
    (summary?.healthKitAlertsCount ?? 0) +
    lowFeedCount;

  const hasAlerts = totalAlertsCount > 0;
  const hasAnyFarmData =
    isDemo ||
    (summary?.activeCoopsCount ?? 0) > 0 ||
    (summary?.totalBirdsCount ?? 0) > 0 ||
    collections.length > 0 ||
    orders.length > 0 ||
    reminders.length > 0;

  const formatDueText = (dueAt: string) => {
    const todayStr = localIsoDateOffset(0);
    const d1 = new Date(`${todayStr}T00:00:00Z`);
    const d2 = new Date(`${dueAt}T00:00:00Z`);
    const diffDays = Math.round((d2.getTime() - d1.getTime()) / 86400000);
    if (Number.isNaN(diffDays)) return formatDateShort(dueAt, locale);
    if (diffDays === 0) return copy.dashboard.dueToday;
    if (diffDays === 1) return copy.dashboard.dueTomorrow;
    if (diffDays > 1 && diffDays <= 14) return copy.dashboard.dueInDays(diffDays);
    if (diffDays < 0) return copy.dashboard.overdueDays(Math.abs(diffDays));
    return formatDateShort(dueAt, locale);
  };

  const alertDestination =
    (summary?.healthActiveIssuesCount ?? 0) > 0 || (summary?.healthKitAlertsCount ?? 0) > 0
      ? "/health"
      : lowFeedCount > 0
        ? "/feed"
        : "/reminders";

  const openQuickEggModal = (dateIso?: string) => {
    setEggError(null);
    setEggModalDate(dateIso);
    setEggModalOpen(true);
  };

  const handleSaveQuickEgg = async (values: CollectionFormValues) => {
    setEggError(null);
    try {
      const saved = await eggRepository.createCollection(values);
      setEggModalOpen(false);
      if (isDemo) {
        await setDemoDataEnabled(false);
      }
      await refreshSummary();
      await loadDashboardDetails();
      const dateLabel = formatDateShort(saved.collectedAt, locale);
      setEggPulseKey((k) => k + 1);
      setEggToast(
        saved.entryKind === "zero_confirmed"
          ? copy.eggs.quickEntry.savedZeroToast(dateLabel)
          : copy.eggs.quickEntry.savedToast(saved.quantity, dateLabel)
      );
    } catch (err) {
      setEggError(mapEggError(err, t.eggs.errors));
    }
  };

  const handleSaveAutoconsumo = async (values: SelfConsumptionValues) => {
    setAutoconsumoError(null);
    try {
      const saved = await eggRepository.recordMovement({
        movementType: "consumption",
        quantity: values.quantity,
        occurredAt: values.occurredAt,
        coopId: values.coopId,
        groupId: values.groupId,
        notes: values.notes,
      });
      setAutoconsumoModalOpen(false);
      if (isDemo) {
        await setDemoDataEnabled(false);
      }
      await refreshSummary();
      await loadDashboardDetails();
      setEggPulseKey((k) => k + 1);
      setEggToast(
        copy.eggs.autoconsumo.savedToast(
          saved.quantity,
          formatDateShort(saved.occurredAt, locale)
        )
      );
    } catch (err) {
      setAutoconsumoError(mapEggError(err, t.eggs.errors));
    }
  };

  const todayBadgeLabel =
    production.todayStatus === "recorded"
      ? copy.dashboard.todayProduction.statusRecorded
      : production.todayStatus === "zero_confirmed"
        ? copy.dashboard.todayProduction.statusZero
        : copy.dashboard.todayProduction.statusPending;

  return (
    <div className="flex flex-col min-h-full">
      <AppHeader
        title={t.common.appName}
        leftAction="menu"
        onOpenDrawer={onOpenDrawer}
        showLanguageButton
      />

      <ScreenContainer>
        <FlockMenuBanner
          variant="inicio"
          locale={locale}
          eyebrow={
            settings.farmName?.trim() ? (
              <span
                className="inline-block text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full"
                style={{ backgroundColor: "#E1EDE3", color: "#1B4D3E" }}
              >
                {settings.farmName.trim()}
              </span>
            ) : undefined
          }
        />

        {/* Active Farm Alerts (shown only when there are actual alerts) */}
        {hasAlerts ? (
          <button
            type="button"
            onClick={() => navigate(alertDestination)}
            className="w-full text-left rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-transform"
            style={{
              backgroundColor: palette.warningSoft,
              borderColor: palette.warning,
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle size={16} color={palette.warning} className="shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
                  {copy.dashboard.alertsTitle(totalAlertsCount)}
                </div>
                <div className="text-[11px] truncate" style={{ color: palette.textSecondary }}>
                  {copy.dashboard.alertsSub}
                </div>
              </div>
            </div>
            <ChevronRight size={16} color={palette.warning} className="shrink-0" />
          </button>
        ) : null}

        {/* Demo Mode Strip (only if demo active) */}
        {isDemo ? (
          <div
            className="rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-3"
            style={{
              backgroundColor: palette.warningSoft,
              borderColor: palette.warning,
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <FlaskConical size={15} color={palette.warning} className="shrink-0" />
              <span className="text-xs font-bold truncate" style={{ color: palette.text }}>
                {t.dashboard.demoBannerTitle}
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate("/settings")}
              className="text-xs font-bold underline shrink-0 cursor-pointer"
              style={{ color: palette.primary }}
            >
              {t.dashboard.demoBannerAction}
            </button>
          </div>
        ) : null}

        {/* Brief Confirmation Toast with subtle compositor pop */}
        {eggToast ? (
          <div
            key={`toast-${eggPulseKey}`}
            className="animate-flock-rise rounded-2xl px-4 py-2.5 text-xs font-extrabold flex items-center gap-2 border"
            style={{
              backgroundColor: palette.accentSoft,
              borderColor: palette.success,
              color: palette.success,
            }}
          >
            <Check size={15} />
            <span>{eggToast}</span>
          </div>
        ) : null}

        {/* Compact Modular Quick Shortcuts (Independent from Dashboard Modules) */}
        {visibleQuickActions.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {visibleQuickActions.map((actionId) => {
              if (actionId === "register_eggs") {
                return (
                  <button
                    key={actionId}
                    type="button"
                    onClick={() => openQuickEggModal(localIsoDateOffset(0))}
                    className="flex-1 basis-[170px] min-h-[46px] px-3.5 py-2.5 rounded-2xl text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-transform"
                    style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
                  >
                    <GoldenEggVector size={20} />
                    <span className="truncate">{copy.dashboard.quickActions.registerEggs}</span>
                  </button>
                );
              }
              if (actionId === "new_order") {
                return (
                  <button
                    key={actionId}
                    type="button"
                    onClick={() => setQuickOrderOpen(true)}
                    className="flex-1 basis-[170px] min-h-[46px] px-3.5 py-2.5 rounded-2xl border text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                    style={{
                      backgroundColor: palette.surface,
                      borderColor: palette.primary,
                      color: palette.primary,
                    }}
                  >
                    <ShoppingBag size={16} className="shrink-0" />
                    <span className="truncate">{copy.dashboard.quickActions.newOrder}</span>
                  </button>
                );
              }
              return (
                <button
                  key={actionId}
                  type="button"
                  onClick={() => {
                    setAutoconsumoError(null);
                    setAutoconsumoModalOpen(true);
                  }}
                  className="flex-1 basis-[170px] min-h-[46px] px-3.5 py-2.5 rounded-2xl border text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                  style={{
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    color: palette.text,
                  }}
                >
                  <Utensils size={16} color={palette.primaryMid} className="shrink-0" />
                  <span className="truncate">
                    {copy.dashboard.quickActions.registerAutoconsumo}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Dynamic Modular Dashboard Grid */}
        <div
          className={`grid grid-cols-1 lg:grid-cols-2 ${
            dashboardLayout.cardSize === "compact" ? "gap-2.5" : "gap-3.5"
          } items-stretch`}
        >
          {visibleModules.map((moduleId) => (
            <DashboardModuleCard
              key={moduleId}
              moduleId={moduleId}
              cardSize={dashboardLayout.cardSize}
              palette={palette}
              resolvedScheme={resolvedScheme}
              locale={locale}
              currency={settings.currency}
              t={t}
              copy={copy}
              summary={summary}
              production={production}
              collections={collections}
              availableEggs={realStock.available}
              consumptionMovements={consumptionMovements}
              groups={groups}
              orderSnapshot={orderSnapshot}
              upcomingTasks={upcomingTasks}
              feedSupplies={feedSupplies}
              lowFeedCount={lowFeedCount}
              latestWaterCare={latestWaterCare}
              eggPulseKey={eggPulseKey}
              todayBadgeLabel={todayBadgeLabel}
              formatDueText={formatDueText}
              navigate={navigate}
              onOpenQuickEgg={() => openQuickEggModal(localIsoDateOffset(0))}
              onOpenQuickOrder={() => setQuickOrderOpen(true)}
              onOpenAutoconsumo={() => {
                setAutoconsumoError(null);
                setAutoconsumoModalOpen(true);
              }}
            />
          ))}
        </div>

        {/* Empty Onboarding Notice (only when genuinely 0 data & demo off) */}
        {!hasAnyFarmData ? (
          <Card variant="muted" className="flex flex-col gap-2">
            <div className="text-sm font-bold" style={{ color: palette.text }}>
              {t.dashboard.emptyTitle}
            </div>
            <p className="text-xs leading-relaxed" style={{ color: palette.textSecondary }}>
              {t.dashboard.emptyBody}
            </p>
            <div className="flex flex-wrap gap-2 mt-1">
              <button
                type="button"
                onClick={() => navigate("/coops?segment=coops")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer"
                style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
              >
                <Plus size={14} />
                <span>{t.flock.newCoop}</span>
              </button>
              <button
                type="button"
                onClick={() => setDemoDataEnabled(true)}
                className="px-3.5 py-2 rounded-full border text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  color: palette.primary,
                }}
              >
                {t.dashboard.emptyAction}
              </button>
            </div>
          </Card>
        ) : null}

        <FlockBrandDivider />

        {/* Mandatory Weekly Collection Challenge & Always-Visible Featured Collection Showcase */}
        {dashboardComposition.mandatorySections.includes("weekly_challenge") ? (
          <WeeklyChallengeCard />
        ) : null}

        {dashboardComposition.mandatorySections.includes("chicken_collection") ? (
          <DashboardCollectionCard />
        ) : null}

        <CollectionFormModal
          visible={eggModalOpen}
          defaultDate={eggModalDate}
          coops={realCoops}
          groups={realGroups}
          collections={realCollections}
          errorMessage={eggError}
          onSubmit={handleSaveQuickEgg}
          onClose={() => setEggModalOpen(false)}
        />

        <QuickOrderModal
          visible={quickOrderOpen}
          buyers={realBuyers}
          sales={realSales}
          pricing={settings.eggPricing}
          availableEggs={realStock.available}
          reservedEggs={isDemo ? 0 : orderSnapshot.eggsToPrep}
          onOrderSaved={async () => {
            await refreshSummary();
            await loadDashboardDetails();
          }}
          onBuyerCreated={async () => {
            await loadDashboardDetails();
          }}
          onClose={() => setQuickOrderOpen(false)}
        />

        <SelfConsumptionModal
          visible={autoconsumoModalOpen}
          availableEggs={realStock.available}
          coops={realCoops}
          groups={realGroups}
          errorMessage={autoconsumoError}
          onSubmit={handleSaveAutoconsumo}
          onClose={() => setAutoconsumoModalOpen(false)}
        />
      </ScreenContainer>
    </div>
  );
}
