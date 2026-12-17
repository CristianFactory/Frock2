import {
  BarChart2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Coins,
  Heart,
  Leaf,
  Plus,
  ShoppingBag,
  Utensils,
} from "lucide-react";
import React, { useMemo, useRef, useState } from "react";
import {
  GoldenEggVector,
  HenMiniSilhouette,
  StackedCoinsVector,
} from "../brand/FlockArtwork";
import { FlockEmptyState, FlockNestMotif } from "../brand/FlockBrandSystem";
import { EggProductionBarChart, type BarDatum } from "../charts/FlockCharts";
import { Card } from "../ui/Card";
import { WeatherModuleCard } from "./WeatherModuleCard";
import type {
  CurrencyCode,
  DashboardCardSize,
  DashboardModuleId,
  DashboardSummary,
  EggCollection,
  EggInventoryMovement,
  FeedSupply,
  FlockGroup,
  Reminder,
  SupportedLocale,
  WaterCareLog,
} from "../../core/models";
import {
  formatCalendarWeekRangeLabel,
  formatWeekdaySingleChar,
} from "../../core/database/calendarDays";
import {
  computeCalendarWeekProduction,
  computeProductionMetrics,
} from "../../core/database/eggRepository";
import { formatAvailableEggsBreakdown } from "../../core/utils/eggFormatting";
import { formatCents, formatDateShort } from "../../core/utils/formatting";
import type { TranslationDictionary } from "../../i18n/types";
import type { FlockUiCopy } from "../../i18n/uiCopy";
import type { FlockPalette } from "../../theme/tokens";
import { AvailableEggsBanner } from "../eggs/AvailableEggsBanner";

export interface OrderSnapshot {
  todayCount: number;
  tomorrowCount: number;
  overdueCount: number;
  eggsToPrep: number;
  unpaidCount: number;
  unpaidCents: number;
}

export interface DashboardModuleRenderProps {
  moduleId: DashboardModuleId;
  cardSize: DashboardCardSize;
  palette: FlockPalette;
  resolvedScheme: "light" | "dark";
  locale: SupportedLocale;
  currency: CurrencyCode;
  t: TranslationDictionary;
  copy: FlockUiCopy;
  summary: DashboardSummary | null;
  production: ReturnType<typeof computeProductionMetrics>;
  collections: EggCollection[];
  availableEggs: number;
  consumptionMovements: EggInventoryMovement[];
  groups: FlockGroup[];
  orderSnapshot: OrderSnapshot;
  chartData?: BarDatum[];
  upcomingTasks: Reminder[];
  feedSupplies: FeedSupply[];
  lowFeedCount: number;
  latestWaterCare: WaterCareLog | null;
  eggPulseKey: number;
  todayBadgeLabel: string;
  formatDueText: (dueAt: string) => string;
  navigate: (route: string) => void;
  onOpenQuickEgg: () => void;
  onOpenQuickOrder: () => void;
  onOpenAutoconsumo: () => void;
}

function WeeklyEggChartModuleCard({
  isCompact,
  palette,
  locale,
  t,
  copy,
  collections,
  navigate,
}: {
  isCompact: boolean;
  palette: FlockPalette;
  locale: SupportedLocale;
  t: TranslationDictionary;
  copy: FlockUiCopy;
  collections: EggCollection[];
  navigate: (route: string) => void;
}) {
  const [weekOffset, setWeekOffset] = useState(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const cardsCopy = copy.dashboard.moduleCards;

  const weekSummary = useMemo(
    () => computeCalendarWeekProduction(collections, weekOffset),
    [collections, weekOffset]
  );

  const rangeLabel = useMemo(
    () =>
      formatCalendarWeekRangeLabel(
        weekSummary.weekStartIso,
        weekSummary.weekEndIso,
        locale
      ),
    [weekSummary.weekStartIso, weekSummary.weekEndIso, locale]
  );

  const weekBars: BarDatum[] = useMemo(
    () =>
      weekSummary.days.map((d) => ({
        label: String(d.dayNumber),
        sublabel: formatWeekdaySingleChar(d.date, locale),
        value: d.total,
        isZeroConfirmed: d.status === "zero_confirmed",
        isFuture: d.isFuture,
        isToday: d.isToday,
      })),
    [weekSummary.days, locale]
  );

  const beginSwipe = (x: number, y: number) => {
    swipeStartRef.current = { x, y };
  };

  const endSwipe = (x: number, y: number) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const dx = x - start.x;
    const dy = y - start.y;
    if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.1) return;
    if (dx > 0) {
      setWeekOffset((w) => w - 1);
    } else {
      setWeekOffset((w) => Math.min(0, w + 1));
    }
  };

  if (isCompact) {
    return (
      <button
        type="button"
        onClick={() => navigate("/stats")}
        className="text-left w-full h-full cursor-pointer active:scale-[0.99] transition-transform"
      >
        <Card className="p-3.5 flex items-center justify-between gap-3 h-full">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: palette.primarySoft }}
            >
              <BarChart2 size={17} color={palette.primary} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
                {cardsCopy.stats.title}
              </div>
              <div className="text-[11px] font-medium truncate tabular-nums" style={{ color: palette.textSecondary }}>
                {copy.economy.planner.currentWeek}: {weekSummary.totalEggs} · {cardsCopy.stats.avgLabel}:{" "}
                {weekSummary.dailyAverage}
              </div>
            </div>
          </div>
          <ChevronRight size={17} color={palette.textMuted} className="shrink-0" />
        </Card>
      </button>
    );
  }

  return (
    <Card className="p-4 flex flex-col justify-between gap-3 h-full">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[15px] font-extrabold tracking-tight" style={{ color: palette.text }}>
            {copy.dashboard.eggChartTitle}
          </h2>
          <div className="text-xs font-medium tabular-nums truncate mt-0.5" style={{ color: palette.textMuted }}>
            {weekSummary.totalEggs} {t.common.eggsUnit} · {cardsCopy.stats.avgLabel}:{" "}
            {weekSummary.dailyAverage}
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate("/stats")}
          className="inline-flex items-center gap-1 text-xs font-bold cursor-pointer shrink-0"
          style={{ color: palette.primaryMid }}
        >
          <span>{cardsCopy.stats.openCta}</span>
          <ChevronRight size={14} />
        </button>
      </div>

      {/* Monday -> Sunday Week Navigator */}
      <div
        className="flex items-center justify-between gap-2 rounded-xl border px-2 py-1"
        style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
      >
        <button
          type="button"
          onClick={() => setWeekOffset((w) => w - 1)}
          aria-label={copy.economy.planner.prevWeek}
          className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
          style={{ color: palette.text }}
        >
          <ChevronLeft size={16} />
        </button>

        <span
          className="text-xs font-bold tabular-nums truncate"
          style={{ color: palette.textSecondary }}
        >
          {weekOffset === 0 ? `${copy.economy.planner.currentWeek} · ${rangeLabel}` : rangeLabel}
        </span>

        <button
          type="button"
          onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
          disabled={weekOffset >= 0}
          aria-label={copy.economy.planner.nextWeek}
          className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed"
          style={{ color: palette.text }}
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Swipeable Mon-Sun Weekly Chart */}
      <div
        style={{ touchAction: "pan-y" }}
        onTouchStart={(e) => {
          const touch = e.touches[0];
          if (touch) beginSwipe(touch.clientX, touch.clientY);
        }}
        onTouchEnd={(e) => {
          const touch = e.changedTouches[0];
          if (touch) endSwipe(touch.clientX, touch.clientY);
        }}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse") {
            beginSwipe(e.clientX, e.clientY);
          }
        }}
        onPointerUp={(e) => {
          if (e.pointerType === "mouse") {
            endSwipe(e.clientX, e.clientY);
          }
        }}
      >
        <EggProductionBarChart key={weekOffset} data={weekBars} height={138} showGrid />
      </div>
    </Card>
  );
}

export function DashboardModuleCard(props: DashboardModuleRenderProps) {
  const {
    moduleId,
    cardSize,
    palette,
    resolvedScheme,
    locale,
    currency,
    t,
    copy,
    summary,
    production,
    collections,
    availableEggs,
    consumptionMovements,
    groups,
    orderSnapshot,
    upcomingTasks,
    feedSupplies,
    lowFeedCount,
    latestWaterCare,
    eggPulseKey,
    todayBadgeLabel,
    formatDueText,
    navigate,
    onOpenQuickEgg,
    onOpenQuickOrder,
    onOpenAutoconsumo,
  } = props;

  const isCompact = cardSize === "compact";
  const cardsCopy = copy.dashboard.moduleCards;

  if (moduleId === "egg_collection") {
    if (isCompact) {
      return (
        <Card className="p-3.5 flex flex-col justify-between gap-2.5 h-full">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate("/eggs")}
              className="flex items-center gap-3 min-w-0 text-left cursor-pointer flex-1"
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: palette.primarySoft }}
              >
                <GoldenEggVector size={26} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: palette.textSecondary }}>
                  <span className="truncate">{copy.dashboard.todayProduction.title}</span>
                  <span>·</span>
                  <span className="truncate" style={{ color: palette.primary }}>{todayBadgeLabel}</span>
                </div>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-2xl font-extrabold tabular-nums" style={{ color: palette.text }}>
                    {production.today}
                  </span>
                  <span className="text-xs font-semibold" style={{ color: palette.textMuted }}>
                    {t.common.eggsUnit}
                  </span>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenQuickEgg}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center gap-1 shrink-0 active:scale-[0.98] transition-transform"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              <Plus size={14} strokeWidth={2.6} />
              <span>{copy.eggs.quickEntry.cta}</span>
            </button>
          </div>

          <div className="text-[11px] truncate" style={{ color: palette.textMuted }}>
            {production.lastTodayCollection
              ? `${copy.dashboard.todayProduction.lastCollectionLabel}: ${
                  production.lastTodayCollection.collectedTime ?? ""
                } · ${production.lastTodayCollection.quantity} ${t.common.eggsUnit}`
              : copy.dashboard.todayProduction.noCollectionYet}
          </div>
        </Card>
      );
    }

    return (
      <Card
        variant="hero"
        className="relative overflow-hidden p-5 flex flex-col justify-between gap-4 h-full"
      >
        <FlockNestMotif
          tone="hero"
          className="pointer-events-none absolute -right-4 -bottom-2 w-40 h-auto"
          opacity={0.14}
        />

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold opacity-90">
              <span>{copy.dashboard.todayProduction.title}</span>
              <span aria-hidden="true">·</span>
              <span>{todayBadgeLabel}</span>
            </div>

            <div
              key={`hero-count-${eggPulseKey}`}
              className="animate-flock-pop flex items-baseline gap-2.5 mt-2"
            >
              <span className="text-[40px] sm:text-[44px] font-extrabold tracking-tight leading-none tabular-nums">
                {production.today}
              </span>
              <span className="text-sm font-bold opacity-85">{t.common.eggsUnit}</span>
            </div>

            <div className="text-xs opacity-80 mt-2 truncate">
              {production.lastTodayCollection
                ? `${copy.dashboard.todayProduction.lastCollectionLabel}: ${
                    production.lastTodayCollection.collectedTime ?? ""
                  } · ${production.lastTodayCollection.quantity} ${t.common.eggsUnit}`
                : copy.dashboard.todayProduction.noCollectionYet}
            </div>
          </div>

          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: "rgba(250, 248, 244, 0.14)" }}
          >
            <GoldenEggVector size={32} />
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2.5 flex-wrap pt-1">
          <button
            type="button"
            onClick={onOpenQuickEgg}
            className="flex-1 min-w-[170px] min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-transform duration-150"
            style={{ backgroundColor: "#FAF8F4", color: "#1B4D3E" }}
          >
            <Plus size={17} strokeWidth={2.6} />
            <span>{copy.dashboard.todayProduction.registerCta.replace(/^\+\s*/, "")}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/eggs")}
            className="min-h-[46px] px-3.5 py-2.5 rounded-xl text-xs font-bold cursor-pointer border border-white/25 hover:bg-white/10 active:scale-[0.98] transition-all duration-150"
            style={{ color: "#FAF8F4" }}
          >
            {copy.dashboard.seeAll}
          </button>
        </div>
      </Card>
    );
  }

  if (moduleId === "available_eggs") {
    const info = formatAvailableEggsBreakdown(availableEggs, locale);

    if (isCompact) {
      return (
        <AvailableEggsBanner
          availableEggs={availableEggs}
          locale={locale}
          compact
          onPress={() => navigate("/eggs?segment=stock")}
        />
      );
    }

    return (
      <Card className="p-4 flex flex-col justify-between gap-3 h-full">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: palette.accentSoft }}
            >
              <GoldenEggVector size={20} />
            </div>
            <span className="text-sm font-extrabold tracking-tight truncate" style={{ color: palette.text }}>
              {info.bannerTitle}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate("/eggs?segment=stock")}
            className="inline-flex items-center gap-1 text-xs font-bold cursor-pointer shrink-0"
            style={{ color: palette.primaryMid }}
          >
            <span>{t.eggs.segments.stock}</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => navigate("/eggs?segment=stock")}
          className="grid grid-cols-2 gap-2.5 text-left w-full cursor-pointer active:scale-[0.99] transition-transform"
        >
          <div
            className="rounded-xl p-3 border"
            style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
          >
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.textMuted }}>
              {t.eggs.stock.available}
            </div>
            <div className="text-xl font-extrabold tabular-nums mt-0.5" style={{ color: palette.text }}>
              {info.unitsLabel}
            </div>
          </div>

          <div
            className="rounded-xl p-3 border"
            style={{ backgroundColor: palette.accentSoft, borderColor: palette.border }}
          >
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.primaryMid }}>
              {copy.economy.ordersView.summaryDozens}
            </div>
            <div className="text-sm font-extrabold tabular-nums mt-1 leading-snug" style={{ color: palette.primary }}>
              {info.dozensLabel}
            </div>
          </div>
        </button>
      </Card>
    );
  }

  if (moduleId === "weather") {
    return (
      <WeatherModuleCard
        cardSize={cardSize}
        palette={palette}
        locale={locale}
      />
    );
  }

  if (moduleId === "orders_customers") {
    if (isCompact) {
      return (
        <Card className="p-3.5 flex flex-col justify-between gap-2.5 h-full">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => navigate("/economy?segment=orders")}
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
            >
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: palette.primarySoft }}
              >
                <ShoppingBag size={17} color={palette.primary} strokeWidth={2.2} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
                  {copy.dashboard.ordersSection.title}
                </div>
                <div className="text-[11px] font-medium truncate" style={{ color: palette.textSecondary }}>
                  {copy.dashboard.ordersSection.today}: {orderSnapshot.todayCount} ·{" "}
                  {copy.dashboard.ordersSection.eggsToPrep}: {orderSnapshot.eggsToPrep}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenQuickOrder}
              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center gap-1 shrink-0"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              <Plus size={14} />
              <span>{copy.dashboard.ordersSection.newOrderCta.replace(/^\+\s*/, "")}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => navigate("/economy?segment=orders")}
              className="cursor-pointer hover:underline"
              style={{
                color: orderSnapshot.overdueCount > 0 ? palette.warning : palette.textMuted,
              }}
            >
              {copy.dashboard.ordersSection.overdue}: {orderSnapshot.overdueCount}
            </button>
            <button
              type="button"
              onClick={() => navigate("/economy?segment=orders&filter=unpaid")}
              className="cursor-pointer inline-flex items-center gap-1"
              style={{
                color: orderSnapshot.unpaidCount > 0 ? palette.warning : palette.primaryMid,
              }}
            >
              <span>
                {copy.dashboard.ordersSection.pendingCollections}
                {orderSnapshot.unpaidCount > 0 ? ` (${orderSnapshot.unpaidCount})` : ""}
              </span>
              <ChevronRight size={13} />
            </button>
          </div>
        </Card>
      );
    }

    return (
      <Card className="p-4 flex flex-col justify-between gap-3 h-full">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: palette.primarySoft }}
            >
              <ShoppingBag size={17} color={palette.primary} strokeWidth={2.3} />
            </div>
            <span className="text-sm font-extrabold tracking-wide" style={{ color: palette.text }}>
              {copy.dashboard.ordersSection.title}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenQuickOrder}
            className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5 shadow-sm active:scale-[0.98] transition-transform"
            style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
          >
            <span>{copy.dashboard.ordersSection.newOrderCta}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => navigate("/economy?segment=orders")}
            className="rounded-xl p-2.5 text-left cursor-pointer border"
            style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
          >
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.textMuted }}>
              {copy.dashboard.ordersSection.today}
            </div>
            <div className="text-lg font-extrabold tabular-nums mt-0.5" style={{ color: palette.text }}>
              {orderSnapshot.todayCount}
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate("/economy?segment=orders")}
            className="rounded-xl p-2.5 text-left cursor-pointer border"
            style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
          >
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.textMuted }}>
              {copy.dashboard.ordersSection.tomorrow}
            </div>
            <div className="text-lg font-extrabold tabular-nums mt-0.5" style={{ color: palette.text }}>
              {orderSnapshot.tomorrowCount}
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate("/economy?segment=orders")}
            className="rounded-xl p-2.5 text-left cursor-pointer border"
            style={{
              backgroundColor:
                orderSnapshot.overdueCount > 0 ? palette.warningSoft : palette.surfaceMuted,
              borderColor:
                orderSnapshot.overdueCount > 0 ? palette.warning : palette.border,
            }}
          >
            <div
              className="text-[11px] font-semibold truncate"
              style={{
                color: orderSnapshot.overdueCount > 0 ? palette.warning : palette.textMuted,
              }}
            >
              {copy.dashboard.ordersSection.overdue}
            </div>
            <div
              className="text-lg font-extrabold tabular-nums mt-0.5"
              style={{
                color: orderSnapshot.overdueCount > 0 ? palette.warning : palette.text,
              }}
            >
              {orderSnapshot.overdueCount}
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate("/economy?segment=orders")}
            className="rounded-xl p-2.5 text-left cursor-pointer border"
            style={{
              backgroundColor: palette.primarySoft,
              borderColor: resolvedScheme === "dark" ? "#264B3C" : "#D2E6D3",
            }}
          >
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.primary }}>
              {copy.dashboard.ordersSection.eggsToPrep}
            </div>
            <div className="text-lg font-extrabold tabular-nums mt-0.5" style={{ color: palette.primary }}>
              {orderSnapshot.eggsToPrep}
            </div>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => navigate("/economy?segment=orders")}
            className="min-h-[44px] px-3 py-2 rounded-xl border text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5"
            style={{
              backgroundColor: palette.surface,
              borderColor: palette.border,
              color: palette.primary,
            }}
          >
            <span className="truncate">{copy.dashboard.ordersSection.viewDeliveries}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/economy?segment=orders&filter=unpaid")}
            className="min-h-[44px] px-3 py-2 rounded-xl border text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5"
            style={{
              backgroundColor:
                orderSnapshot.unpaidCount > 0 ? palette.warningSoft : palette.surface,
              borderColor:
                orderSnapshot.unpaidCount > 0 ? palette.warning : palette.border,
              color:
                orderSnapshot.unpaidCount > 0 ? palette.warning : palette.textSecondary,
            }}
          >
            <Coins size={14} className="shrink-0" />
            <span className="truncate">
              {copy.dashboard.ordersSection.pendingCollections}
              {orderSnapshot.unpaidCount > 0 ? ` (${orderSnapshot.unpaidCount})` : ""}
            </span>
          </button>
        </div>
      </Card>
    );
  }

  if (moduleId === "autoconsumo") {
    const consumedTotal = consumptionMovements.reduce((sum, m) => sum + m.quantity, 0);
    const latestEntry = [...consumptionMovements].sort((a, b) =>
      b.occurredAt.localeCompare(a.occurredAt) || b.createdAt.localeCompare(a.createdAt)
    )[0];

    if (isCompact) {
      return (
        <Card className="p-3.5 flex items-center justify-between gap-3 h-full">
          <button
            type="button"
            onClick={() => navigate("/eggs?segment=stock")}
            className="flex items-center gap-3 min-w-0 text-left cursor-pointer flex-1"
          >
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: palette.goldSoft }}
            >
              <Utensils size={17} color={palette.gold} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
                {cardsCopy.autoconsumo.title}
              </div>
              <div className="text-[11px] font-medium truncate tabular-nums" style={{ color: palette.textSecondary }}>
                {consumedTotal} {t.common.eggsUnit} · {cardsCopy.autoconsumo.availableLabel}:{" "}
                {availableEggs}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenAutoconsumo}
            className="min-h-[44px] px-3 py-2 rounded-xl border text-xs font-extrabold cursor-pointer shrink-0"
            style={{
              backgroundColor: palette.surfaceMuted,
              borderColor: palette.border,
              color: palette.primary,
            }}
          >
            + {copy.eggs.autoconsumo.cta}
          </button>
        </Card>
      );
    }

    return (
      <Card className="p-4 flex flex-col justify-between gap-3 h-full">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: palette.goldSoft }}
            >
              <Utensils size={17} color={palette.gold} strokeWidth={2.2} />
            </div>
            <span className="text-sm font-extrabold tracking-tight" style={{ color: palette.text }}>
              {cardsCopy.autoconsumo.title}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate("/eggs?segment=stock")}
            className="inline-flex items-center gap-1 text-xs font-bold cursor-pointer"
            style={{ color: palette.primaryMid }}
          >
            <span>{cardsCopy.autoconsumo.viewAll}</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div
            className="rounded-xl p-3 border"
            style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
          >
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.textMuted }}>
              {cardsCopy.autoconsumo.consumedLabel}
            </div>
            <div className="text-xl font-extrabold tabular-nums mt-0.5" style={{ color: palette.text }}>
              {consumedTotal} <span className="text-xs font-semibold">{t.common.eggsUnit}</span>
            </div>
          </div>

          <div
            className="rounded-xl p-3 border"
            style={{ backgroundColor: palette.primarySoft, borderColor: palette.border }}
          >
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.primary }}>
              {cardsCopy.autoconsumo.availableLabel}
            </div>
            <div className="text-xl font-extrabold tabular-nums mt-0.5" style={{ color: palette.primary }}>
              {availableEggs} <span className="text-xs font-semibold">{t.common.eggsUnit}</span>
            </div>
          </div>
        </div>

        <div className="text-xs truncate" style={{ color: palette.textSecondary }}>
          {latestEntry
            ? `${cardsCopy.autoconsumo.lastEntryLabel}: ${latestEntry.quantity} ${
                t.common.eggsUnit
              } · ${formatDateShort(latestEntry.occurredAt, locale)}`
            : cardsCopy.autoconsumo.emptyEntry}
        </div>

        <button
          type="button"
          onClick={onOpenAutoconsumo}
          className="min-h-[44px] w-full px-4 py-2 rounded-xl border text-xs font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
          style={{
            backgroundColor: palette.surface,
            borderColor: palette.primary,
            color: palette.primary,
          }}
        >
          <Utensils size={14} />
          <span>{cardsCopy.autoconsumo.quickCta.replace(/^\+\s*/, "+ ")}</span>
        </button>
      </Card>
    );
  }

  if (moduleId === "my_hens") {
    const coopsCount = summary?.activeCoopsCount ?? 0;
    const birdsCount = summary?.totalBirdsCount ?? 0;
    const groupsCount = groups.length;

    if (isCompact) {
      return (
        <button
          type="button"
          onClick={() => navigate("/coops")}
          className="text-left w-full h-full cursor-pointer active:scale-[0.99] transition-transform"
        >
          <Card className="p-3.5 flex items-center justify-between gap-3 h-full">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: palette.primarySoft }}
              >
                <HenMiniSilhouette size={22} color={palette.primary} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
                  {cardsCopy.myHens.title}
                </div>
                <div className="text-[11px] font-medium truncate tabular-nums" style={{ color: palette.textSecondary }}>
                  {coopsCount} {cardsCopy.myHens.coopsLabel} · {birdsCount} {cardsCopy.myHens.birdsLabel} ·{" "}
                  {groupsCount} {cardsCopy.myHens.groupsLabel}
                </div>
              </div>
            </div>
            <ChevronRight size={17} color={palette.textMuted} className="shrink-0" />
          </Card>
        </button>
      );
    }

    return (
      <Card className="p-4 flex flex-col justify-between gap-3 h-full">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: palette.primarySoft }}
            >
              <HenMiniSilhouette size={20} color={palette.primary} />
            </div>
            <span className="text-sm font-extrabold tracking-tight" style={{ color: palette.text }}>
              {cardsCopy.myHens.title}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate("/coops")}
            className="inline-flex items-center gap-1 text-xs font-bold cursor-pointer"
            style={{ color: palette.primaryMid }}
          >
            <span>{cardsCopy.myHens.manageCta}</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => navigate("/coops?segment=coops")}
            className="rounded-xl p-2.5 text-center border cursor-pointer"
            style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
          >
            <div className="text-lg font-extrabold tabular-nums" style={{ color: palette.text }}>
              {coopsCount}
            </div>
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.textMuted }}>
              {cardsCopy.myHens.coopsLabel}
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate("/coops?segment=groups")}
            className="rounded-xl p-2.5 text-center border cursor-pointer"
            style={{ backgroundColor: palette.primarySoft, borderColor: palette.border }}
          >
            <div className="text-lg font-extrabold tabular-nums" style={{ color: palette.primary }}>
              {birdsCount}
            </div>
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.primary }}>
              {cardsCopy.myHens.birdsLabel}
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate("/coops?segment=groups")}
            className="rounded-xl p-2.5 text-center border cursor-pointer"
            style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
          >
            <div className="text-lg font-extrabold tabular-nums" style={{ color: palette.text }}>
              {groupsCount}
            </div>
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.textMuted }}>
              {cardsCopy.myHens.groupsLabel}
            </div>
          </button>
        </div>

        {groups.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {groups.slice(0, 3).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => navigate("/coops?segment=groups")}
                className="px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer truncate max-w-full"
                style={{
                  backgroundColor: palette.surfaceMuted,
                  borderColor: palette.border,
                  color: palette.textSecondary,
                }}
              >
                {g.name} ({g.birdCount})
              </button>
            ))}
          </div>
        ) : (
          <div className="text-xs" style={{ color: palette.textMuted }}>
            {cardsCopy.myHens.emptyHens}
          </div>
        )}
      </Card>
    );
  }

  if (moduleId === "health") {
    const issues = summary?.healthActiveIssuesCount ?? 0;
    const treatments = summary?.healthActiveTreatmentsCount ?? 0;
    const preventions = summary?.healthUpcomingPreventionCount ?? 0;
    const kitAlerts = summary?.healthKitAlertsCount ?? 0;
    const hasAlert = issues > 0 || treatments > 0 || kitAlerts > 0;

    if (isCompact) {
      return (
        <button
          type="button"
          onClick={() => navigate("/health")}
          className="text-left w-full h-full cursor-pointer active:scale-[0.99] transition-transform"
        >
          <Card className="p-3.5 flex items-center justify-between gap-3 h-full">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: hasAlert ? palette.warningSoft : palette.primarySoft }}
              >
                <Heart size={17} color={hasAlert ? palette.warning : palette.primary} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
                  {cardsCopy.health.title}
                </div>
                <div className="text-[11px] font-medium truncate" style={{ color: palette.textSecondary }}>
                  {hasAlert
                    ? `${issues} ${cardsCopy.health.activeIssuesLabel} · ${treatments} ${cardsCopy.health.treatmentsLabel}`
                    : cardsCopy.health.allClear}
                </div>
              </div>
            </div>
            <ChevronRight size={17} color={palette.textMuted} className="shrink-0" />
          </Card>
        </button>
      );
    }

    return (
      <Card className="p-4 flex flex-col justify-between gap-3 h-full">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: hasAlert ? palette.warningSoft : palette.primarySoft }}
            >
              <Heart size={17} color={hasAlert ? palette.warning : palette.primary} />
            </div>
            <span className="text-sm font-extrabold tracking-tight" style={{ color: palette.text }}>
              {cardsCopy.health.title}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate("/health")}
            className="inline-flex items-center gap-1 text-xs font-bold cursor-pointer"
            style={{ color: palette.primaryMid }}
          >
            <span>{cardsCopy.health.openCta}</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div
            className="rounded-xl p-2.5 border"
            style={{
              backgroundColor: issues > 0 ? palette.warningSoft : palette.surfaceMuted,
              borderColor: issues > 0 ? palette.warning : palette.border,
            }}
          >
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.textMuted }}>
              {cardsCopy.health.activeIssuesLabel}
            </div>
            <div className="text-lg font-extrabold tabular-nums mt-0.5" style={{ color: palette.text }}>
              {issues}
            </div>
          </div>

          <div
            className="rounded-xl p-2.5 border"
            style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
          >
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.textMuted }}>
              {cardsCopy.health.treatmentsLabel}
            </div>
            <div className="text-lg font-extrabold tabular-nums mt-0.5" style={{ color: palette.text }}>
              {treatments}
            </div>
          </div>

          <div
            className="rounded-xl p-2.5 border"
            style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
          >
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.textMuted }}>
              {cardsCopy.health.preventionsLabel}
            </div>
            <div className="text-lg font-extrabold tabular-nums mt-0.5" style={{ color: palette.text }}>
              {preventions}
            </div>
          </div>

          <div
            className="rounded-xl p-2.5 border"
            style={{
              backgroundColor: kitAlerts > 0 ? palette.warningSoft : palette.surfaceMuted,
              borderColor: kitAlerts > 0 ? palette.warning : palette.border,
            }}
          >
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.textMuted }}>
              {cardsCopy.health.kitAlertsLabel}
            </div>
            <div className="text-lg font-extrabold tabular-nums mt-0.5" style={{ color: palette.text }}>
              {kitAlerts}
            </div>
          </div>
        </div>

        <div className="text-xs truncate" style={{ color: palette.textSecondary }}>
          {summary?.healthAlertItems && summary.healthAlertItems.length > 0
            ? summary.healthAlertItems[0].title
            : cardsCopy.health.allClear}
        </div>
      </Card>
    );
  }

  if (moduleId === "feed") {
    if (isCompact) {
      return (
        <button
          type="button"
          onClick={() => navigate("/feed")}
          className="text-left w-full h-full cursor-pointer active:scale-[0.99] transition-transform"
        >
          <Card className="p-3.5 flex items-center justify-between gap-3 h-full">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: lowFeedCount > 0 ? palette.warningSoft : palette.primarySoft,
                }}
              >
                <Leaf size={17} color={lowFeedCount > 0 ? palette.warning : palette.primary} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
                  {cardsCopy.feed.title}
                </div>
                <div className="text-[11px] font-medium truncate tabular-nums" style={{ color: palette.textSecondary }}>
                  {feedSupplies.length} {cardsCopy.feed.suppliesLabel} · {lowFeedCount}{" "}
                  {cardsCopy.feed.lowStockLabel}
                </div>
              </div>
            </div>
            <ChevronRight size={17} color={palette.textMuted} className="shrink-0" />
          </Card>
        </button>
      );
    }

    return (
      <Card className="p-4 flex flex-col justify-between gap-3 h-full">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: lowFeedCount > 0 ? palette.warningSoft : palette.primarySoft,
              }}
            >
              <Leaf size={17} color={lowFeedCount > 0 ? palette.warning : palette.primary} />
            </div>
            <span className="text-sm font-extrabold tracking-tight" style={{ color: palette.text }}>
              {cardsCopy.feed.title}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate("/feed")}
            className="inline-flex items-center gap-1 text-xs font-bold cursor-pointer"
            style={{ color: palette.primaryMid }}
          >
            <span>{cardsCopy.feed.openCta}</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div
            className="rounded-xl p-3 border"
            style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
          >
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.textMuted }}>
              {cardsCopy.feed.suppliesLabel}
            </div>
            <div className="text-xl font-extrabold tabular-nums mt-0.5" style={{ color: palette.text }}>
              {feedSupplies.length}
            </div>
          </div>

          <div
            className="rounded-xl p-3 border"
            style={{
              backgroundColor: lowFeedCount > 0 ? palette.warningSoft : palette.primarySoft,
              borderColor: lowFeedCount > 0 ? palette.warning : palette.border,
            }}
          >
            <div
              className="text-[11px] font-semibold truncate"
              style={{ color: lowFeedCount > 0 ? palette.warning : palette.primary }}
            >
              {cardsCopy.feed.lowStockLabel}
            </div>
            <div
              className="text-xl font-extrabold tabular-nums mt-0.5"
              style={{ color: lowFeedCount > 0 ? palette.warning : palette.primary }}
            >
              {lowFeedCount}
            </div>
          </div>
        </div>

        <div className="text-xs truncate" style={{ color: palette.textSecondary }}>
          {latestWaterCare
            ? `${cardsCopy.feed.waterCareLabel}: ${formatDateShort(latestWaterCare.loggedAt, locale)}`
            : cardsCopy.feed.noWaterLogs}
        </div>
      </Card>
    );
  }

  if (moduleId === "economy") {
    const incomeCents = summary?.monthlyIncomeCents ?? 0;
    const expensesCents = summary?.monthlyExpensesCents ?? 0;
    const netCents = incomeCents - expensesCents;
    const receivablesCents = summary?.pendingReceivablesCents ?? 0;

    if (isCompact) {
      return (
        <button
          type="button"
          onClick={() => navigate("/economy")}
          className="text-left w-full h-full cursor-pointer active:scale-[0.99] transition-transform"
        >
          <Card className="p-3.5 flex items-center justify-between gap-3 h-full">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: palette.primarySoft }}
              >
                <StackedCoinsVector size={22} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
                  {cardsCopy.economy.title}
                </div>
                <div className="text-[11px] font-medium truncate tabular-nums" style={{ color: palette.textSecondary }}>
                  {cardsCopy.economy.netLabel}: {formatCents(netCents, locale, currency)} ·{" "}
                  {cardsCopy.economy.receivablesLabel}: {formatCents(receivablesCents, locale, currency)}
                </div>
              </div>
            </div>
            <ChevronRight size={17} color={palette.textMuted} className="shrink-0" />
          </Card>
        </button>
      );
    }

    return (
      <Card className="p-4 flex flex-col justify-between gap-3 h-full">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: palette.primarySoft }}
            >
              <StackedCoinsVector size={20} />
            </div>
            <span className="text-sm font-extrabold tracking-tight" style={{ color: palette.text }}>
              {cardsCopy.economy.title}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate("/economy")}
            className="inline-flex items-center gap-1 text-xs font-bold cursor-pointer"
            style={{ color: palette.primaryMid }}
          >
            <span>{cardsCopy.economy.openCta}</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div
            className="rounded-xl p-2.5 border"
            style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
          >
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.textMuted }}>
              {cardsCopy.economy.incomeLabel}
            </div>
            <div className="text-base font-extrabold tabular-nums mt-0.5 truncate" style={{ color: palette.success }}>
              {formatCents(incomeCents, locale, currency)}
            </div>
          </div>

          <div
            className="rounded-xl p-2.5 border"
            style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
          >
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.textMuted }}>
              {cardsCopy.economy.expensesLabel}
            </div>
            <div className="text-base font-extrabold tabular-nums mt-0.5 truncate" style={{ color: palette.text }}>
              {formatCents(expensesCents, locale, currency)}
            </div>
          </div>

          <div
            className="rounded-xl p-2.5 border"
            style={{ backgroundColor: palette.primarySoft, borderColor: palette.border }}
          >
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.primary }}>
              {cardsCopy.economy.netLabel}
            </div>
            <div
              className="text-base font-extrabold tabular-nums mt-0.5 truncate"
              style={{ color: netCents >= 0 ? palette.primary : palette.danger }}
            >
              {formatCents(netCents, locale, currency)}
            </div>
          </div>

          <div
            className="rounded-xl p-2.5 border"
            style={{
              backgroundColor: receivablesCents > 0 ? palette.warningSoft : palette.surfaceMuted,
              borderColor: receivablesCents > 0 ? palette.warning : palette.border,
            }}
          >
            <div className="text-[11px] font-semibold truncate" style={{ color: palette.textMuted }}>
              {cardsCopy.economy.receivablesLabel}
            </div>
            <div className="text-base font-extrabold tabular-nums mt-0.5 truncate" style={{ color: palette.text }}>
              {formatCents(receivablesCents, locale, currency)}
            </div>
          </div>
        </div>
      </Card>
    );
  }

  if (moduleId === "stats") {
    return (
      <WeeklyEggChartModuleCard
        isCompact={isCompact}
        palette={palette}
        locale={locale}
        t={t}
        copy={copy}
        collections={collections}
        navigate={navigate}
      />
    );
  }

  // reminders
  if (isCompact) {
    return (
      <button
        type="button"
        onClick={() => navigate("/reminders")}
        className="text-left w-full h-full cursor-pointer active:scale-[0.99] transition-transform"
      >
        <Card className="p-3.5 flex items-center justify-between gap-3 h-full">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: palette.goldSoft }}
            >
              <Calendar size={17} color={palette.gold} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
                {copy.dashboard.upcomingTasks} ({upcomingTasks.length})
              </div>
              <div className="text-[11px] font-medium truncate" style={{ color: palette.textSecondary }}>
                {upcomingTasks[0]
                  ? `${upcomingTasks[0].title} · ${formatDueText(upcomingTasks[0].dueAt)}`
                  : copy.dashboard.noTasks}
              </div>
            </div>
          </div>
          <ChevronRight size={17} color={palette.textMuted} className="shrink-0" />
        </Card>
      </button>
    );
  }

  return (
    <Card className="p-4 flex flex-col justify-between gap-3 h-full">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: palette.goldSoft }}
          >
            <Calendar size={17} color={palette.gold} strokeWidth={2.2} />
          </div>
          <span className="text-sm font-extrabold tracking-tight" style={{ color: palette.text }}>
            {copy.dashboard.upcomingTasks}
          </span>
        </div>

        <button
          type="button"
          onClick={() => navigate("/reminders")}
          className="inline-flex items-center gap-1 text-xs font-bold cursor-pointer"
          style={{ color: palette.primaryMid }}
        >
          <span>{copy.dashboard.seeAll}</span>
          <ChevronRight size={14} />
        </button>
      </div>

      {upcomingTasks.length > 0 ? (
        <div className="flex flex-col gap-2">
          {upcomingTasks.map((rem) => (
            <button
              key={rem.id}
              type="button"
              onClick={() => navigate("/reminders")}
              className="w-full text-left rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer"
              style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
            >
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
                  {rem.title}
                </div>
                <div className="text-[11px] mt-0.5" style={{ color: palette.textMuted }}>
                  {formatDueText(rem.dueAt)}
                </div>
              </div>
              <ChevronRight size={15} color={palette.textMuted} className="shrink-0" />
            </button>
          ))}
        </div>
      ) : (
        <FlockEmptyState
          kind="reminders"
          title={copy.dashboard.noTasks}
          body={copy.emptyStates.remindersBody}
          actionLabel={copy.dashboard.quickAddTask}
          onAction={() => navigate("/reminders")}
        />
      )}
    </Card>
  );
}
