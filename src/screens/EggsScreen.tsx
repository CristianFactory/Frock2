import {
  ArrowDownRight,
  ArrowUpRight,
  Ban,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Lightbulb,
  Plus,
  Trash2,
  Utensils,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GoldenEggVector } from "../components/brand/FlockArtwork";
import {
  FlockBrandDivider,
  FlockEmptyState,
  FlockModuleBanner,
  FlockNestMotif,
} from "../components/brand/FlockBrandSystem";
import { EggProductionBarChart, type BarDatum } from "../components/charts/FlockCharts";
import { CollectionFormModal, type CollectionFormValues } from "../components/eggs/CollectionFormModal";
import { MovementFormModal, type OutboundMovementType } from "../components/eggs/MovementFormModal";
import { ProductionCalendar } from "../components/eggs/ProductionCalendar";
import {
  SelfConsumptionModal,
  type SelfConsumptionValues,
} from "../components/eggs/SelfConsumptionModal";
import { ConfirmDeleteModal } from "../components/flock/ConfirmDeleteModal";
import { AppHeader } from "../components/ui/AppHeader";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { MetricTile } from "../components/ui/MetricTile";
import { ScreenContainer } from "../components/ui/ScreenContainer";
import { SectionHeader } from "../components/ui/SectionHeader";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import {
  buildConsecutiveMonthDays,
  formatCalendarWeekRangeLabel,
  formatWeekdaySingleChar,
} from "../core/database/calendarDays";
import {
  computeEggAllocationBreakdown,
  economyRepository,
  generateWeeklyDeliverySchedule,
} from "../core/database/economyRepository";
import {
  computeCalendarWeekProduction,
  computeEggDestinationSummary,
  computeEggStockSummary,
  computeProductionMetrics,
  eggRepository,
  getDayProductionStatus,
  isPositiveCollectionRecord,
  isZeroConfirmedRecord,
  localIsoDateOffset,
} from "../core/database/eggRepository";
import { flockRepository } from "../core/database/flockRepository";
import type {
  Buyer,
  Coop,
  DeliveryPlanEntry,
  EggCollection,
  EggInventoryMovement,
  FlockGroup,
  Order,
  Sale,
} from "../core/models";
import { useAppRouter } from "../core/navigation/RouterContext";
import { useFlockApp } from "../core/state/FlockAppContext";
import { mapEggError } from "../core/utils/errorMessages";
import { formatDateShort } from "../core/utils/formatting";
import { useTranslation } from "../i18n/I18nProvider";
import { getUiCopy } from "../i18n/uiCopy";
import { useFlockTheme } from "../theme/ThemeProvider";

type EggSegment = "overview" | "stock" | "calendar";
type PeriodWindow = "week" | "month" | "quarter" | "year";

const LOCALE_INTL: Record<string, string> = {
  es: "es-ES",
  fr: "fr-FR",
  en: "en-IE",
  eu: "eu-ES",
};

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function EggsScreen() {
  const { params } = useAppRouter();
  const { palette, resolvedScheme } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const { settings, refreshSummary } = useFlockApp();

  const paramSeg = params.get("segment");
  const [segment, setSegment] = useState<EggSegment>(
    paramSeg === "stock" || paramSeg === "calendar" || paramSeg === "overview"
      ? paramSeg
      : "overview"
  );
  const [period, setPeriod] = useState<PeriodWindow>("month");
  const [summaryPeriod, setSummaryPeriod] = useState<"day" | "week" | "month">("week");
  const [periodOffset, setPeriodOffset] = useState(0);
  const [coopFilter, setCoopFilter] = useState<string>("all");
  const [coops, setCoops] = useState<Coop[]>([]);
  const [groups, setGroups] = useState<FlockGroup[]>([]);
  const [collections, setCollections] = useState<EggCollection[]>([]);
  const [movements, setMovements] = useState<EggInventoryMovement[]>([]);
  const [buyers, setBuyers] = useState<Buyer[]>([]);
  const [deliveryPlans, setDeliveryPlans] = useState<DeliveryPlanEntry[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(() => localIsoDateOffset(0));

  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EggCollection | null>(null);
  const [deletingItem, setDeletingItem] = useState<EggCollection | null>(null);
  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [autoconsumoModalOpen, setAutoconsumoModalOpen] = useState(false);
  const [editingAutoconsumo, setEditingAutoconsumo] = useState<EggInventoryMovement | null>(null);
  const [annullingAutoconsumo, setAnnullingAutoconsumo] = useState<EggInventoryMovement | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [defaultModalDate, setDefaultModalDate] = useState<string | undefined>(undefined);
  const [eggToast, setEggToast] = useState<string | null>(null);
  const [eggPulseKey, setEggPulseKey] = useState(0);
  const periodSwipeRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (paramSeg === "stock" || paramSeg === "calendar" || paramSeg === "overview") {
      setSegment(paramSeg);
    }
  }, [paramSeg]);

  const loadData = useCallback(async () => {
    const includeDemo = settings.demoDataEnabled;
    const [realCoops, realGroups, realCollections, realMovements, bList, pList, sList, oList] =
      await Promise.all([
        flockRepository.listCoops(includeDemo),
        flockRepository.listGroups({ includeDemo }),
        eggRepository.listCollections({ includeDemo }),
        eggRepository.listMovements(includeDemo),
        economyRepository.listBuyers(),
        economyRepository.listDeliveryPlans(),
        economyRepository.listSales(),
        economyRepository.listOrders(),
      ]);
    setCoops(realCoops);
    setGroups(realGroups);
    setCollections(realCollections);
    setMovements(realMovements);
    setBuyers(bList);
    setDeliveryPlans(pList);
    setSales(sList);
    setOrders(oList);
  }, [settings.demoDataEnabled]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!eggToast) return;
    const timer = setTimeout(() => setEggToast(null), 3500);
    return () => clearTimeout(timer);
  }, [eggToast]);

  const filteredCollections = useMemo(() => {
    if (coopFilter === "all") return collections;
    return collections.filter((c) => c.coopId === coopFilter);
  }, [collections, coopFilter]);

  const globalMetrics = useMemo(
    () => computeProductionMetrics(filteredCollections, coops, groups),
    [filteredCollections, coops, groups]
  );

  const stock = useMemo(
    () => computeEggStockSummary(collections, movements),
    [collections, movements]
  );

  const weeklySchedule = useMemo(
    () =>
      generateWeeklyDeliverySchedule({
        buyers,
        deliveryPlans,
        sales,
        availableEggs: stock.available,
      }),
    [buyers, deliveryPlans, sales, stock.available]
  );

  const allocation = useMemo(
    () => computeEggAllocationBreakdown(stock, weeklySchedule, sales, orders),
    [stock, weeklySchedule, sales, orders]
  );

  const destinationSummary = useMemo(
    () => computeEggDestinationSummary(collections, movements, sales, summaryPeriod),
    [collections, movements, sales, summaryPeriod]
  );

  const consumptionMovements = useMemo(
    () => movements.filter((m) => m.movementType === "consumption"),
    [movements]
  );

  const periodStats = useMemo(() => {
    const today = new Date();

    if (period === "week") {
      const weekSummary = computeCalendarWeekProduction(
        filteredCollections,
        periodOffset,
        today
      );
      const rangeLabel = formatCalendarWeekRangeLabel(
        weekSummary.weekStartIso,
        weekSummary.weekEndIso,
        locale
      );
      const label =
        periodOffset === 0
          ? `${copy.economy.planner.currentWeek} · ${rangeLabel}`
          : rangeLabel;
      const bars: BarDatum[] = weekSummary.days.map((d) => ({
        label: String(d.dayNumber),
        sublabel: formatWeekdaySingleChar(d.date, locale),
        value: d.total,
        isZeroConfirmed: d.status === "zero_confirmed",
        isFuture: d.isFuture,
      }));
      return {
        label,
        total: weekSummary.totalEggs,
        bestDay: weekSummary.bestDay,
        avgDaily: weekSummary.dailyAverage,
        confirmedDaysCount: weekSummary.confirmedDaysCount,
        deltaPercent: weekSummary.deltaPercent,
        bars,
      };
    }

    let start: Date;
    let end: Date;
    let prevStart: Date;
    let prevEnd: Date;
    let label = "";

    const intl = LOCALE_INTL[locale] ?? "es-ES";

    if (period === "month") {
      const target = new Date(today.getFullYear(), today.getMonth() + periodOffset, 1);
      start = new Date(target.getFullYear(), target.getMonth(), 1);
      end = new Date(target.getFullYear(), target.getMonth() + 1, 0);
      prevStart = new Date(target.getFullYear(), target.getMonth() - 1, 1);
      prevEnd = new Date(target.getFullYear(), target.getMonth(), 0);
      const rawName = new Intl.DateTimeFormat(intl, { month: "long", year: "numeric" }).format(
        start
      );
      label = rawName.charAt(0).toUpperCase() + rawName.slice(1);
    } else if (period === "quarter") {
      const curQuarter = Math.floor(today.getMonth() / 3);
      const qMonth = (curQuarter + periodOffset) * 3;
      start = new Date(today.getFullYear(), qMonth, 1);
      end = new Date(today.getFullYear(), qMonth + 3, 0);
      prevStart = new Date(start.getFullYear(), start.getMonth() - 3, 1);
      prevEnd = new Date(start.getFullYear(), start.getMonth(), 0);
      const qNum = Math.floor(start.getMonth() / 3) + 1;
      label = `T${qNum} · ${start.getFullYear()}`;
    } else {
      const y = today.getFullYear() + periodOffset;
      start = new Date(y, 0, 1);
      end = new Date(y, 11, 31);
      prevStart = new Date(y - 1, 0, 1);
      prevEnd = new Date(y - 1, 11, 31);
      label = String(y);
    }

    const startIso = toIsoDate(start);
    const endIso = toIsoDate(end);
    const prevStartIso = toIsoDate(prevStart);
    const prevEndIso = toIsoDate(prevEnd);

    let total = 0;
    let prevTotal = 0;
    const dailyTotals = new Map<string, number>();
    const confirmedDays = new Set<string>();
    const zeroConfirmedDays = new Set<string>();

    for (const c of filteredCollections) {
      const qty = isPositiveCollectionRecord(c) ? c.quantity : 0;
      if (c.collectedAt >= startIso && c.collectedAt <= endIso) {
        total += qty;
        confirmedDays.add(c.collectedAt);
        dailyTotals.set(c.collectedAt, (dailyTotals.get(c.collectedAt) ?? 0) + qty);
        if (isZeroConfirmedRecord(c)) {
          zeroConfirmedDays.add(c.collectedAt);
        }
      } else if (c.collectedAt >= prevStartIso && c.collectedAt <= prevEndIso) {
        prevTotal += qty;
      }
    }

    const bestDay =
      dailyTotals.size > 0 ? Math.max(...Array.from(dailyTotals.values())) : 0;
    const confirmedDaysCount = confirmedDays.size;
    // Only average over days with confirmed state (recorded > 0 OR zero_confirmed), never unlogged days
    const avgDaily =
      confirmedDaysCount > 0
        ? Math.round((total / confirmedDaysCount) * 10) / 10
        : 0;
    const deltaPercent =
      prevTotal > 0
        ? Math.round(((total - prevTotal) / prevTotal) * 100)
        : total > 0
          ? 100
          : null;

    const bars: BarDatum[] = [];
    if (period === "month") {
      const todayIso = toIsoDate(today);
      const monthDays = buildConsecutiveMonthDays({
        year: start.getFullYear(),
        monthIndex: start.getMonth(),
        locale,
        todayIso,
        maxIsoDate: todayIso,
      });
      for (const day of monthDays) {
        const value = dailyTotals.get(day.iso) ?? 0;
        bars.push({
          label: String(day.dayNumber),
          sublabel: day.weekdayShort,
          value,
          isZeroConfirmed: value === 0 && zeroConfirmedDays.has(day.iso),
          isFuture: day.isFuture,
        });
      }
    } else if (period === "quarter") {
      for (let m = 0; m < 6; m++) {
        const halfStart = new Date(
          start.getFullYear(),
          start.getMonth() + Math.floor(m / 2),
          m % 2 === 0 ? 1 : 16
        );
        const halfEnd =
          m % 2 === 0
            ? new Date(start.getFullYear(), start.getMonth() + Math.floor(m / 2), 15)
            : new Date(start.getFullYear(), start.getMonth() + Math.floor(m / 2) + 1, 0);
        const sIso = toIsoDate(halfStart);
        const eIso = toIsoDate(halfEnd);
        let sum = 0;
        dailyTotals.forEach((val, dt) => {
          if (dt >= sIso && dt <= eIso) sum += val;
        });
        const mShort = new Intl.DateTimeFormat(intl, { month: "short" })
          .format(halfStart)
          .slice(0, 3);
        bars.push({ label: `${mShort}${m % 2 === 0 ? "1" : "2"}`, value: sum });
      }
    } else {
      for (let m = 0; m < 12; m++) {
        const prefix = `${start.getFullYear()}-${String(m + 1).padStart(2, "0")}`;
        let sum = 0;
        dailyTotals.forEach((val, dt) => {
          if (dt.startsWith(prefix)) sum += val;
        });
        const mInitial = new Intl.DateTimeFormat(intl, { month: "narrow" })
          .format(new Date(start.getFullYear(), m, 1))
          .toUpperCase();
        bars.push({ label: mInitial, value: sum });
      }
    }

    return {
      label,
      total,
      bestDay,
      avgDaily,
      confirmedDaysCount,
      deltaPercent,
      bars,
    };
  }, [filteredCollections, period, periodOffset, locale, copy.economy.planner.currentWeek]);

  const maxCoop = useMemo(
    () => Math.max(1, ...globalMetrics.byCoop.map((c) => c.total)),
    [globalMetrics.byCoop]
  );
  const maxGroup = useMemo(
    () => Math.max(1, ...globalMetrics.byGroup.map((g) => g.total)),
    [globalMetrics.byGroup]
  );

  const dayCollections = useMemo(
    () => collections.filter((c) => c.collectedAt === selectedDate),
    [collections, selectedDate]
  );

  const selectedDayStatus = useMemo(
    () => getDayProductionStatus(collections, selectedDate),
    [collections, selectedDate]
  );

  const coopNameById = useMemo(() => new Map(coops.map((c) => [c.id, c.name])), [coops]);
  const groupNameById = useMemo(() => new Map(groups.map((g) => [g.id, g.name])), [groups]);

  const openQuickModal = (dateIso?: string) => {
    setFormError(null);
    setEditingItem(null);
    setDefaultModalDate(dateIso);
    setCollectionModalOpen(true);
  };

  const handleSaveCollection = async (values: CollectionFormValues) => {
    setFormError(null);
    try {
      let saved: EggCollection;
      if (editingItem) {
        saved = await eggRepository.updateCollection(editingItem.id, values);
      } else {
        saved = await eggRepository.createCollection(values);
      }
      setCollectionModalOpen(false);
      setEditingItem(null);
      await loadData();
      await refreshSummary();
      const dateLabel = formatDateShort(saved.collectedAt, locale);
      setEggPulseKey((k) => k + 1);
      setEggToast(
        saved.entryKind === "zero_confirmed"
          ? copy.eggs.quickEntry.savedZeroToast(dateLabel)
          : copy.eggs.quickEntry.savedToast(saved.quantity, dateLabel)
      );
    } catch (err) {
      setFormError(mapEggError(err, t.eggs.errors));
    }
  };

  const handleConfirmZeroForSelectedDay = async () => {
    setFormError(null);
    try {
      await eggRepository.confirmZeroDay({ collectedAt: selectedDate });
      await loadData();
      await refreshSummary();
      setEggPulseKey((k) => k + 1);
      setEggToast(copy.eggs.quickEntry.savedZeroToast(formatDateShort(selectedDate, locale)));
    } catch (err) {
      setFormError(mapEggError(err, t.eggs.errors));
    }
  };

  const handleDeleteCollection = async () => {
    if (!deletingItem) return;
    setFormError(null);
    try {
      await eggRepository.deleteCollection(deletingItem.id);
      setDeletingItem(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setDeletingItem(null);
      setFormError(mapEggError(err, t.eggs.errors));
    }
  };

  const handleRecordMovement = async (
    movementType: OutboundMovementType,
    quantity: number,
    occurredAt: string,
    notes: string
  ) => {
    setFormError(null);
    try {
      await eggRepository.recordMovement({
        movementType,
        quantity,
        occurredAt,
        notes,
      });
      setMovementModalOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEggError(err, t.eggs.errors));
    }
  };

  const handleSaveAutoconsumo = async (values: SelfConsumptionValues) => {
    setFormError(null);
    try {
      let saved: EggInventoryMovement;
      if (editingAutoconsumo) {
        saved = await eggRepository.updateMovement(editingAutoconsumo.id, values);
        setEggToast(copy.eggs.autoconsumo.updatedToast(saved.quantity));
      } else {
        saved = await eggRepository.recordMovement({
          movementType: "consumption",
          quantity: values.quantity,
          occurredAt: values.occurredAt,
          coopId: values.coopId,
          groupId: values.groupId,
          notes: values.notes,
        });
        setEggToast(
          copy.eggs.autoconsumo.savedToast(
            saved.quantity,
            formatDateShort(saved.occurredAt, locale)
          )
        );
      }
      setAutoconsumoModalOpen(false);
      setEditingAutoconsumo(null);
      await loadData();
      await refreshSummary();
      setEggPulseKey((k) => k + 1);
    } catch (err) {
      setFormError(mapEggError(err, t.eggs.errors));
    }
  };

  const handleAnnulAutoconsumo = async () => {
    if (!annullingAutoconsumo) return;
    setFormError(null);
    const qty = annullingAutoconsumo.quantity;
    try {
      await eggRepository.deleteMovement(annullingAutoconsumo.id);
      setAnnullingAutoconsumo(null);
      setAutoconsumoModalOpen(false);
      setEditingAutoconsumo(null);
      await loadData();
      await refreshSummary();
      setEggPulseKey((k) => k + 1);
      setEggToast(copy.eggs.autoconsumo.annulledToast(qty));
    } catch (err) {
      setAnnullingAutoconsumo(null);
      setFormError(mapEggError(err, t.eggs.errors));
    }
  };

  const handleChangeMonth = (delta: number) => {
    const next = new Date(calYear, calMonth + delta, 1);
    setCalYear(next.getFullYear());
    setCalMonth(next.getMonth());
  };

  const movementLabel = (type: EggInventoryMovement["movementType"]) => {
    if (type === "collection") return t.eggs.stock.collected;
    return t.eggs.stock.types[type];
  };

  const insightCopy =
    periodStats.total === 0
      ? {
          title: copy.eggs.insightEmptyTitle,
          body: copy.eggs.insightEmptyBody,
        }
      : periodStats.deltaPercent !== null && periodStats.deltaPercent >= 0
        ? {
            title: copy.eggs.insightGoodTitle,
            body: copy.eggs.insightGoodBody,
          }
        : {
            title: copy.eggs.insightNeutralTitle,
            body: copy.eggs.insightNeutralBody,
          };

  const selectedDayBadge =
    selectedDayStatus === "recorded"
      ? { label: copy.eggs.dayStates.recorded, tone: "accent" as const }
      : selectedDayStatus === "zero_confirmed"
        ? { label: copy.eggs.dayStates.zeroConfirmed, tone: "neutral" as const }
        : { label: copy.eggs.dayStates.unlogged, tone: "warning" as const };

  return (
    <div className="flex flex-col min-h-full">
      <AppHeader
        title={copy.eggs.headerTitle}
        leftAction="back"
        rightSlot={
          <div className="flex items-center">
            <button
              type="button"
              onClick={() =>
                setSegment((s) => (s === "calendar" ? "overview" : "calendar"))
              }
              aria-label={t.eggs.segments.calendar}
              className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer hover:bg-white/10 active:bg-white/15 transition-colors"
            >
              <CalendarIcon size={19} color={palette.headerText} strokeWidth={2.1} />
            </button>
            <button
              type="button"
              onClick={() =>
                openQuickModal(segment === "calendar" ? selectedDate : localIsoDateOffset(0))
              }
              aria-label={t.eggs.quickRegister}
              className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer hover:bg-white/10 active:bg-white/15 transition-colors"
            >
              <Plus size={21} color={palette.headerText} strokeWidth={2.3} />
            </button>
          </div>
        }
      />

      <ScreenContainer>
        <FlockModuleBanner
          title={copy.eggs.headerTitle}
          subtitle={copy.moduleSubtitles.eggs}
        />

        {/* Top Module Views */}
        <SegmentedControl
          value={segment}
          onChange={setSegment}
          options={[
            { value: "overview", label: t.eggs.segments.overview },
            { value: "stock", label: t.eggs.segments.stock },
            { value: "calendar", label: t.eggs.segments.calendar },
          ]}
        />

        {/* Quick Action Row: Log Eggs + Autoconsumo */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() =>
              openQuickModal(segment === "calendar" ? selectedDate : localIsoDateOffset(0))
            }
            className="min-h-[46px] px-4 py-2.5 rounded-2xl text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform"
            style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
          >
            <GoldenEggVector size={20} />
            <span>{copy.eggs.quickEntry.cta}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setEditingAutoconsumo(null);
              setAutoconsumoModalOpen(true);
            }}
            className="min-h-[46px] px-4 py-2.5 rounded-2xl border text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
            style={{
              backgroundColor: palette.surface,
              borderColor: palette.primary,
              color: palette.primary,
            }}
          >
            <Utensils size={16} />
            <span>{copy.eggs.autoconsumo.cta}</span>
          </button>
        </div>

        {eggToast ? (
          <div
            key={`eggs-toast-${eggPulseKey}`}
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

        {/* Recogida-only Pending Production Reminders */}
        {globalMetrics.todayStatus === "unlogged" ? (
          <div
            className="rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-3"
            style={{
              backgroundColor: palette.surface,
              borderColor: palette.primary,
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <GoldenEggVector size={22} />
              <span className="text-xs font-bold" style={{ color: palette.text }}>
                {copy.eggs.collectionReminders.todayTitle}
              </span>
            </div>
            <button
              type="button"
              onClick={() => openQuickModal(localIsoDateOffset(0))}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer shrink-0 whitespace-nowrap"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              {copy.eggs.collectionReminders.actionCta}
            </button>
          </div>
        ) : null}

        {globalMetrics.yesterdayStatus === "unlogged" ? (
          <div
            className="rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-3"
            style={{
              backgroundColor: palette.surface,
              borderColor: palette.warning,
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Clock size={16} color={palette.warning} className="shrink-0" />
              <span className="text-xs font-bold" style={{ color: palette.text }}>
                {copy.eggs.collectionReminders.yesterdayTitle}
              </span>
            </div>
            <button
              type="button"
              onClick={() => openQuickModal(globalMetrics.yesterdayDate)}
              className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer shrink-0 whitespace-nowrap"
              style={{ backgroundColor: palette.warningSoft, color: palette.warning }}
            >
              {copy.eggs.collectionReminders.actionCta}
            </button>
          </div>
        ) : null}

        {/* Error strip (if deletion blocked by inventory movements) */}
        {formError && !collectionModalOpen && !movementModalOpen && !autoconsumoModalOpen ? (
          <div
            className="p-3 rounded-xl text-xs font-semibold"
            style={{ backgroundColor: palette.dangerSoft, color: palette.danger }}
          >
            {formError}
          </div>
        ) : null}

        {/* OVERVIEW */}
        {segment === "overview" ? (
          <div className="flex flex-col gap-4">

            {/* Period Pill Tabs (Semana / Mes / Trimestre / Año) */}
            <div className="flex items-center gap-2">
              <SegmentedControl
                value={period}
                onChange={(next) => {
                  setPeriod(next);
                  setPeriodOffset(0);
                }}
                options={[
                  { value: "week", label: copy.eggs.periods.week },
                  { value: "month", label: copy.eggs.periods.month },
                  { value: "quarter", label: copy.eggs.periods.quarter },
                  { value: "year", label: copy.eggs.periods.year },
                ]}
              />
            </div>

            {/* Period Navigator (< Abril 2025 >) */}
            <div className="flex items-center justify-between px-2">
              <button
                type="button"
                onClick={() => setPeriodOffset((v) => v - 1)}
                className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                style={{ color: palette.text }}
              >
                <ChevronLeft size={20} />
              </button>
              <span
                className="text-[16px] font-extrabold tracking-tight"
                style={{ color: palette.text }}
              >
                {periodStats.label}
              </span>
              <button
                type="button"
                onClick={() => setPeriodOffset((v) => Math.min(0, v + 1))}
                disabled={periodOffset >= 0}
                className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-30"
                style={{ color: palette.text }}
              >
                <ChevronRight size={20} />
              </button>
            </div>

            {/* Coop Filter Chips if > 1 coop */}
            {coops.length > 1 ? (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCoopFilter("all")}
                  className="px-3 py-1 rounded-full border text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: coopFilter === "all" ? palette.primarySoft : palette.surface,
                    borderColor: coopFilter === "all" ? palette.primary : palette.border,
                    color: coopFilter === "all" ? palette.primary : palette.textSecondary,
                  }}
                >
                  {t.eggs.form.allCoops}
                </button>
                {coops.map((c) => {
                  const selected = coopFilter === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCoopFilter(c.id)}
                      className="px-3 py-1 rounded-full border text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: selected ? palette.primarySoft : palette.surface,
                        borderColor: selected ? palette.primary : palette.border,
                        color: selected ? palette.primary : palette.textSecondary,
                      }}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {/* Hero Production Card (swipeable across past weeks/periods) */}
            <div
              style={{ touchAction: period === "week" ? "pan-y" : undefined }}
              onTouchStart={(e) => {
                if (period !== "week") return;
                const touch = e.touches[0];
                if (touch) periodSwipeRef.current = { x: touch.clientX, y: touch.clientY };
              }}
              onTouchEnd={(e) => {
                if (period !== "week") return;
                const start = periodSwipeRef.current;
                periodSwipeRef.current = null;
                const touch = e.changedTouches[0];
                if (!start || !touch) return;
                const dx = touch.clientX - start.x;
                const dy = touch.clientY - start.y;
                if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.1) return;
                setPeriodOffset((v) => (dx > 0 ? v - 1 : Math.min(0, v + 1)));
              }}
              onPointerDown={(e) => {
                if (period !== "week" || e.pointerType !== "mouse") return;
                periodSwipeRef.current = { x: e.clientX, y: e.clientY };
              }}
              onPointerUp={(e) => {
                if (period !== "week" || e.pointerType !== "mouse") return;
                const start = periodSwipeRef.current;
                periodSwipeRef.current = null;
                if (!start) return;
                const dx = e.clientX - start.x;
                const dy = e.clientY - start.y;
                if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.1) return;
                setPeriodOffset((v) => (dx > 0 ? v - 1 : Math.min(0, v + 1)));
              }}
            >
            <Card variant="warm" className="relative overflow-hidden p-4 flex flex-col gap-4">
              <FlockNestMotif
                className="pointer-events-none absolute right-2 top-1 w-28 h-auto"
                opacity={resolvedScheme === "dark" ? 0.14 : 0.12}
              />
              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <GoldenEggVector size={42} />
                  <div
                    key={`eggs-hero-total-${eggPulseKey}`}
                    className={eggPulseKey > 0 ? "animate-flock-pop" : ""}
                  >
                    <div
                      className="text-[28px] font-extrabold tracking-tight leading-none tabular-nums"
                      style={{ color: palette.text }}
                    >
                      {periodStats.total}
                    </div>
                    <div
                      className="text-xs font-semibold mt-1"
                      style={{ color: palette.textMuted }}
                    >
                      {copy.eggs.eggsWord}
                    </div>
                  </div>
                </div>

                {periodStats.deltaPercent !== null ? (
                  <div className="text-right">
                    <div
                      className="inline-flex items-center gap-0.5 text-sm font-extrabold tabular-nums"
                      style={{
                        color:
                          periodStats.deltaPercent >= 0 ? palette.success : palette.danger,
                      }}
                    >
                      {periodStats.deltaPercent >= 0 ? (
                        <ArrowUpRight size={15} />
                      ) : (
                        <ArrowDownRight size={15} />
                      )}
                      <span>
                        {periodStats.deltaPercent >= 0 ? "+" : ""}
                        {periodStats.deltaPercent}%
                      </span>
                    </div>
                    <div
                      className="text-[11px] font-medium"
                      style={{ color: palette.textMuted }}
                    >
                      {copy.eggs.vsPrevPeriod}
                    </div>
                  </div>
                ) : null}
              </div>

              <EggProductionBarChart key={`${period}-${periodOffset}`} data={periodStats.bars} height={152} showGrid />

              <div
                className="border-t pt-3.5 grid grid-cols-2 items-center"
                style={{ borderColor: palette.border }}
              >
                <div className="pr-3">
                  <div className="text-xs font-medium" style={{ color: palette.textMuted }}>
                    {copy.eggs.dailyAvg}
                  </div>
                  <div
                    className="text-[16px] font-extrabold tabular-nums mt-0.5"
                    style={{ color: palette.text }}
                  >
                    {periodStats.avgDaily} {t.common.eggsUnit}
                  </div>
                  {periodStats.confirmedDaysCount > 0 ? (
                    <div className="text-[11px]" style={{ color: palette.textMuted }}>
                      {copy.eggs.dailyAvgDaysHint(periodStats.confirmedDaysCount)}
                    </div>
                  ) : null}
                </div>
                <div
                  className="pl-4 border-l"
                  style={{ borderColor: palette.border }}
                >
                  <div className="text-xs font-medium" style={{ color: palette.textMuted }}>
                    {copy.eggs.bestDay}
                  </div>
                  <div
                    className="text-[16px] font-extrabold tabular-nums mt-0.5"
                    style={{ color: palette.text }}
                  >
                    {periodStats.bestDay} {t.common.eggsUnit}
                  </div>
                </div>
              </div>
            </Card>
            </div>

            {/* Production & Destination Summary (Day / Week / Month) */}
            <Card className="p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-sm font-extrabold" style={{ color: palette.text }}>
                  {copy.eggs.destinationSummary.title}
                </span>
                <div
                  className="inline-flex rounded-xl p-1 border"
                  style={{
                    backgroundColor: palette.surfaceMuted,
                    borderColor: palette.border,
                  }}
                >
                  {(["day", "week", "month"] as const).map((p) => {
                    const selected = summaryPeriod === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setSummaryPeriod(p)}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors"
                        style={{
                          backgroundColor: selected ? palette.primary : "transparent",
                          color: selected ? palette.onPrimary : palette.textSecondary,
                        }}
                      >
                        {copy.eggs.destinationSummary.periods[p]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div
                  className="rounded-xl border p-3"
                  style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
                >
                  <div className="text-[11px] font-semibold" style={{ color: palette.textMuted }}>
                    {copy.eggs.destinationSummary.collected}
                  </div>
                  <div
                    className="text-lg font-extrabold tabular-nums mt-0.5"
                    style={{ color: palette.text }}
                  >
                    {destinationSummary.collected}
                  </div>
                </div>
                <div
                  className="rounded-xl border p-3"
                  style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
                >
                  <div className="text-[11px] font-semibold" style={{ color: palette.textMuted }}>
                    {copy.eggs.destinationSummary.sold}
                  </div>
                  <div
                    className="text-lg font-extrabold tabular-nums mt-0.5"
                    style={{ color: palette.primary }}
                  >
                    {destinationSummary.sold}
                  </div>
                </div>
                <div
                  className="rounded-xl border p-3"
                  style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
                >
                  <div className="text-[11px] font-semibold" style={{ color: palette.textMuted }}>
                    {copy.eggs.destinationSummary.consumed}
                  </div>
                  <div
                    className="text-lg font-extrabold tabular-nums mt-0.5"
                    style={{ color: palette.text }}
                  >
                    {destinationSummary.consumed}
                  </div>
                </div>
                <div
                  className="rounded-xl border p-3"
                  style={{ backgroundColor: palette.accentSoft, borderColor: palette.border }}
                >
                  <div className="text-[11px] font-semibold" style={{ color: palette.textSecondary }}>
                    {copy.eggs.destinationSummary.available}
                  </div>
                  <div
                    className="text-lg font-extrabold tabular-nums mt-0.5"
                    style={{ color: palette.accent }}
                  >
                    {destinationSummary.available}
                  </div>
                </div>
              </div>
            </Card>

            {/* Insight Sage Card */}
            <Card variant="accent" className="p-4">
              <div className="flex items-start gap-3">
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor:
                      resolvedScheme === "dark" ? "#244738" : "#D6E9D7",
                  }}
                >
                  <Lightbulb size={18} color={palette.primaryMid} />
                </div>
                <div className="min-w-0">
                  <div
                    className="text-[15px] font-extrabold"
                    style={{ color: palette.text }}
                  >
                    {insightCopy.title}
                  </div>
                  <p
                    className="text-xs font-medium leading-relaxed mt-0.5"
                    style={{ color: palette.textSecondary }}
                  >
                    {insightCopy.body}
                  </p>
                </div>
              </div>
            </Card>

            {/* By Coop */}
            {globalMetrics.byCoop.length > 0 ? (
              <div className="flex flex-col gap-2">
                <SectionHeader title={t.eggs.metrics.byCoop} />
                <Card>
                  <div className="flex flex-col gap-3">
                    {globalMetrics.byCoop.map((item) => (
                      <div key={item.coopId} className="flex flex-col gap-1">
                        <div className="flex justify-between text-xs font-bold tabular-nums">
                          <span style={{ color: palette.text }}>{item.coopName}</span>
                          <span style={{ color: palette.primary }}>
                            {item.total} {t.common.eggsUnit}
                          </span>
                        </div>
                        <div
                          className="h-2 rounded-full overflow-hidden"
                          style={{ backgroundColor: palette.surfaceMuted }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.round((item.total / maxCoop) * 100)}%`,
                              backgroundColor: palette.barEnd,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            ) : null}

            {/* By Group */}
            {globalMetrics.byGroup.length > 0 ? (
              <div className="flex flex-col gap-2">
                <SectionHeader title={t.eggs.metrics.byGroup} />
                <Card>
                  <div className="flex flex-col gap-3">
                    {globalMetrics.byGroup.map((item) => (
                      <div key={item.groupId} className="flex flex-col gap-1">
                        <div className="flex justify-between text-xs font-bold tabular-nums">
                          <span style={{ color: palette.text }}>{item.groupName}</span>
                          <span style={{ color: palette.primaryMid }}>
                            {item.total} {t.common.eggsUnit}
                          </span>
                        </div>
                        <div
                          className="h-2 rounded-full overflow-hidden"
                          style={{ backgroundColor: palette.surfaceMuted }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.round((item.total / maxGroup) * 100)}%`,
                              backgroundColor: palette.accent,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            ) : null}

            <FlockBrandDivider />

            {/* Home Consumption History */}
            <div className="flex flex-col gap-2">
              <SectionHeader
                title={copy.eggs.autoconsumo.historyTitle}
                action={
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setEditingAutoconsumo(null);
                      setAutoconsumoModalOpen(true);
                    }}
                    className="text-xs font-extrabold cursor-pointer"
                    style={{ color: palette.primary }}
                  >
                    + {copy.eggs.autoconsumo.cta}
                  </button>
                }
              />
              {consumptionMovements.length > 0 ? (
                <div className="flex flex-col gap-2">
                  {consumptionMovements.slice(0, 8).map((m) => {
                    const sourceLabel = m.groupId
                      ? groupNameById.get(m.groupId)
                      : m.coopId
                        ? coopNameById.get(m.coopId)
                        : null;
                    return (
                      <Card key={m.id} className="py-3 px-4">
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div
                              className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                              style={{ backgroundColor: palette.primarySoft }}
                            >
                              <Utensils size={16} color={palette.primary} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className="text-sm font-extrabold tabular-nums"
                                  style={{ color: palette.primary }}
                                >
                                  {m.quantity} {t.common.eggsUnit}
                                </span>
                                <span
                                  className="text-xs font-semibold"
                                  style={{ color: palette.text }}
                                >
                                  {formatDateShort(m.occurredAt, locale)}
                                </span>
                              </div>
                              <div
                                className="text-xs truncate mt-0.5"
                                style={{ color: palette.textMuted }}
                              >
                                {[sourceLabel, m.notes].filter(Boolean).join(" · ") ||
                                  copy.eggs.autoconsumo.allGroupsOption}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              aria-label={copy.eggs.autoconsumo.editAction}
                              onClick={() => {
                                setFormError(null);
                                setEditingAutoconsumo(m);
                                setAutoconsumoModalOpen(true);
                              }}
                              className="p-2 rounded-xl border cursor-pointer"
                              style={{
                                backgroundColor: palette.surfaceMuted,
                                borderColor: palette.border,
                              }}
                            >
                              <Edit3 size={14} color={palette.primary} />
                            </button>
                            <button
                              type="button"
                              aria-label={copy.eggs.autoconsumo.annulCta}
                              onClick={() => setAnnullingAutoconsumo(m)}
                              className="p-2 rounded-xl border cursor-pointer"
                              style={{
                                backgroundColor: palette.dangerSoft,
                                borderColor: palette.danger,
                              }}
                            >
                              <Trash2 size={14} color={palette.danger} />
                            </button>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              ) : (
                <Card className="py-3 px-4">
                  <p className="text-xs font-medium" style={{ color: palette.textMuted }}>
                    {copy.eggs.autoconsumo.historyEmpty}
                  </p>
                </Card>
              )}
            </div>

            <FlockBrandDivider />

            {/* Recent Collections */}
            <div className="flex flex-col gap-2">
              <SectionHeader title={t.dashboard.recentCollectionsTitle} />
              {filteredCollections.length > 0 ? (
                <div className="flex flex-col gap-2.5">
                  {filteredCollections.slice(0, 20).map((c) => {
                    const isZero = isZeroConfirmedRecord(c);
                    return (
                      <Card key={c.id} className="py-3 px-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div
                              className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: isZero ? palette.surfaceMuted : palette.goldSoft,
                              }}
                            >
                              {isZero ? (
                                <Ban size={16} color={palette.warning} />
                              ) : (
                                <GoldenEggVector size={22} />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                {isZero ? (
                                  <Badge label={copy.eggs.dayStates.zeroConfirmed} tone="neutral" />
                                ) : (
                                  <span
                                    className="text-sm font-extrabold tabular-nums"
                                    style={{ color: palette.primary }}
                                  >
                                    {c.quantity} {t.common.eggsUnit}
                                  </span>
                                )}
                                <span
                                  className="text-xs font-semibold"
                                  style={{ color: palette.text }}
                                >
                                  {formatDateShort(c.collectedAt, locale)}
                                  {!isZero && c.collectedTime ? ` · ${c.collectedTime}` : ""}
                                </span>
                              </div>
                              <div
                                className="text-xs mt-0.5 truncate"
                                style={{ color: palette.textMuted }}
                              >
                                {c.coopId ? coopNameById.get(c.coopId) ?? "—" : t.eggs.form.allCoops}
                                {c.groupId ? ` · ${groupNameById.get(c.groupId) ?? ""}` : ""}
                                {c.brokenCount > 0 ? ` · ${c.brokenCount} ${t.dashboard.brokenShort}` : ""}
                                {c.dirtyCount > 0 ? ` · ${c.dirtyCount} ${t.dashboard.dirtyShort}` : ""}
                                {c.notes ? ` · ${c.notes}` : ""}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setFormError(null);
                                setEditingItem(c);
                                setCollectionModalOpen(true);
                              }}
                              className="p-2 rounded-xl border cursor-pointer"
                              style={{
                                backgroundColor: palette.surfaceMuted,
                                borderColor: palette.border,
                              }}
                            >
                              <Edit3 size={14} color={palette.primary} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingItem(c)}
                              className="p-2 rounded-xl border cursor-pointer"
                              style={{
                                backgroundColor: palette.dangerSoft,
                                borderColor: palette.danger,
                              }}
                            >
                              <Trash2 size={14} color={palette.danger} />
                            </button>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              ) : (
                <FlockEmptyState
                  kind="eggs"
                  title={copy.emptyStates.eggsTitle}
                  body={copy.emptyStates.eggsBody}
                  actionLabel={copy.eggs.quickEntry.cta}
                  onAction={() => openQuickModal(localIsoDateOffset(0))}
                />
              )}
            </div>
          </div>
        ) : null}

        {/* STOCK */}
        {segment === "stock" ? (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <MetricTile
                label={t.eggs.stock.available}
                value={stock.available}
                tone="accent"
                icon={<GoldenEggVector size={22} />}
              />
              <MetricTile label={t.eggs.stock.collected} value={stock.collectedNet} />
              <MetricTile label={t.eggs.stock.consumed} value={stock.consumed} />
              <MetricTile label={t.eggs.stock.sold} value={stock.sold} />
            </div>

            <Card variant="accent" className="p-4">
              <div className="text-xs font-extrabold" style={{ color: palette.primary }}>
                {copy.eggs.allocationTitle}
              </div>
              <div className="grid grid-cols-3 gap-2.5 mt-2.5 text-xs">
                <div>
                  <div style={{ color: palette.textMuted }}>
                    {copy.eggs.requestedRecurringLabel}
                  </div>
                  <div
                    className="text-base font-extrabold tabular-nums mt-0.5"
                    style={{ color: palette.text }}
                  >
                    {allocation.requestedRecurringEggs}
                  </div>
                </div>
                <div>
                  <div style={{ color: palette.textMuted }}>
                    {copy.eggs.reservedOrdersLabel}
                  </div>
                  <div
                    className="text-base font-extrabold tabular-nums mt-0.5"
                    style={{ color: palette.text }}
                  >
                    {allocation.reservedOrderEggs}
                  </div>
                </div>
                <div>
                  <div style={{ color: palette.textMuted }}>
                    {copy.eggs.deliveredEggsLabel}
                  </div>
                  <div
                    className="text-base font-extrabold tabular-nums mt-0.5"
                    style={{ color: palette.primary }}
                  >
                    {allocation.deliveredEggs}
                  </div>
                </div>
              </div>
              <div className="text-[11px] mt-2" style={{ color: palette.textSecondary }}>
                {copy.eggs.requestedRecurringHint}
              </div>
            </Card>

            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setMovementModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl text-sm font-bold cursor-pointer hover:opacity-90"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              <ArrowDownRight size={16} />
              <span>{t.eggs.stock.registerMovement}</span>
            </button>

            <FlockBrandDivider />
            <SectionHeader title={t.eggs.stock.movementsHistory} />
            {movements.length > 0 ? (
              <div className="flex flex-col gap-2.5">
                {movements.map((m) => {
                  const sourceLabel = m.groupId
                    ? groupNameById.get(m.groupId)
                    : m.coopId
                      ? coopNameById.get(m.coopId)
                      : null;
                  const canManageConsumption = m.movementType === "consumption";
                  return (
                    <Card key={m.id} className="py-3 px-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge
                              label={movementLabel(m.movementType)}
                              tone={m.movementType === "collection" ? "accent" : "neutral"}
                            />
                            <span className="text-xs font-semibold" style={{ color: palette.textMuted }}>
                              {formatDateShort(m.occurredAt, locale)}
                            </span>
                            {sourceLabel ? (
                              <span className="text-xs truncate" style={{ color: palette.textMuted }}>
                                · {sourceLabel}
                              </span>
                            ) : null}
                          </div>
                          {m.notes ? (
                            <p className="text-xs mt-1 truncate" style={{ color: palette.textSecondary }}>
                              {m.notes}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className="text-sm font-extrabold tabular-nums"
                            style={{
                              color: m.movementType === "collection" ? palette.success : palette.danger,
                            }}
                          >
                            {m.movementType === "collection" ? `+${m.quantity}` : `-${m.quantity}`}
                          </span>
                          {canManageConsumption ? (
                            <>
                              <button
                                type="button"
                                aria-label={copy.eggs.autoconsumo.editAction}
                                onClick={() => {
                                  setFormError(null);
                                  setEditingAutoconsumo(m);
                                  setAutoconsumoModalOpen(true);
                                }}
                                className="p-1.5 rounded-lg border cursor-pointer"
                                style={{
                                  backgroundColor: palette.surfaceMuted,
                                  borderColor: palette.border,
                                }}
                              >
                                <Edit3 size={13} color={palette.primary} />
                              </button>
                              <button
                                type="button"
                                aria-label={copy.eggs.autoconsumo.annulCta}
                                onClick={() => setAnnullingAutoconsumo(m)}
                                className="p-1.5 rounded-lg border cursor-pointer"
                                style={{
                                  backgroundColor: palette.dangerSoft,
                                  borderColor: palette.danger,
                                }}
                              >
                                <Trash2 size={13} color={palette.danger} />
                              </button>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <FlockEmptyState
                kind="movements"
                title={copy.emptyStates.movementsTitle}
                body={copy.emptyStates.movementsBody}
              />
            )}
          </div>
        ) : null}

        {/* CALENDAR */}
        {segment === "calendar" ? (
          <div className="flex flex-col gap-4">
            <Card>
              <ProductionCalendar
                year={calYear}
                monthIndex={calMonth}
                selectedDate={selectedDate}
                collections={collections}
                locale={locale}
                onSelectDate={setSelectedDate}
                onChangeMonth={handleChangeMonth}
              />
            </Card>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-extrabold" style={{ color: palette.text }}>
                  {t.eggs.calendar.dayDetailTitle} · {formatDateShort(selectedDate, locale)}
                </span>
                <Badge label={selectedDayBadge.label} tone={selectedDayBadge.tone} />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openQuickModal(selectedDate)}
                  className="min-h-[34px] px-3 py-1 rounded-xl text-xs font-extrabold cursor-pointer"
                  style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
                >
                  {copy.eggs.dayStates.addForDayCta}
                </button>
                {selectedDayStatus === "unlogged" ? (
                  <button
                    type="button"
                    onClick={handleConfirmZeroForSelectedDay}
                    className="min-h-[34px] px-3 py-1 rounded-xl border text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: palette.surfaceMuted,
                      borderColor: palette.border,
                      color: palette.textSecondary,
                    }}
                  >
                    {copy.eggs.dayStates.confirmZeroDayCta}
                  </button>
                ) : null}
              </div>
            </div>

            {dayCollections.length > 0 ? (
              <div className="flex flex-col gap-2.5">
                {dayCollections.map((c) => {
                  const isZero = isZeroConfirmedRecord(c);
                  return (
                    <Card key={c.id} className="py-3 px-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div
                            className="text-sm font-extrabold tabular-nums"
                            style={{ color: isZero ? palette.warning : palette.primary }}
                          >
                            {isZero
                              ? copy.eggs.dayStates.zeroRecordLabel
                              : `${c.quantity} ${t.common.eggsUnit}`}
                          </div>
                          <div className="text-xs mt-0.5" style={{ color: palette.textMuted }}>
                            {isZero
                              ? copy.eggs.dayStates.zeroRecordHint
                              : c.coopId
                                ? coopNameById.get(c.coopId) ?? "—"
                                : t.eggs.form.allCoops}
                            {c.collectedTime && !isZero ? ` · ${c.collectedTime}` : ""}
                            {c.notes ? ` · ${c.notes}` : ""}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setFormError(null);
                              setEditingItem(c);
                              setCollectionModalOpen(true);
                            }}
                            className="p-2 rounded-xl border cursor-pointer"
                            style={{
                              backgroundColor: palette.surfaceMuted,
                              borderColor: palette.border,
                            }}
                          >
                            <Edit3 size={14} color={palette.primary} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingItem(c)}
                            className="p-2 rounded-xl border cursor-pointer"
                            style={{
                              backgroundColor: palette.dangerSoft,
                              borderColor: palette.danger,
                            }}
                          >
                            <Trash2 size={14} color={palette.danger} />
                          </button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <FlockEmptyState
                kind="eggs"
                title={copy.eggs.dayStates.unlogged}
                body={copy.eggs.dayStates.unloggedHint}
                actionLabel={copy.eggs.dayStates.addForDayCta}
                onAction={() => openQuickModal(selectedDate)}
              />
            )}
          </div>
        ) : null}

        <CollectionFormModal
          visible={collectionModalOpen}
          initialItem={editingItem}
          defaultDate={defaultModalDate}
          coops={coops}
          groups={groups}
          collections={collections}
          errorMessage={formError}
          onSubmit={handleSaveCollection}
          onClose={() => {
            setCollectionModalOpen(false);
            setEditingItem(null);
          }}
        />

        <ConfirmDeleteModal
          visible={Boolean(deletingItem)}
          title={t.flock.actions.delete}
          message={t.eggs.deleteCollectionConfirm}
          confirmLabel={t.flock.actions.delete}
          cancelLabel={t.flock.actions.cancel}
          onConfirm={handleDeleteCollection}
          onCancel={() => setDeletingItem(null)}
        />

        <MovementFormModal
          visible={movementModalOpen}
          availableEggs={stock.available}
          errorMessage={formError}
          onSubmit={handleRecordMovement}
          onClose={() => setMovementModalOpen(false)}
        />

        <SelfConsumptionModal
          visible={autoconsumoModalOpen}
          initialMovement={editingAutoconsumo}
          availableEggs={stock.available}
          coops={coops}
          groups={groups}
          errorMessage={formError}
          onSubmit={handleSaveAutoconsumo}
          onAnnul={(movement) => {
            setAnnullingAutoconsumo(movement);
          }}
          onClose={() => {
            setAutoconsumoModalOpen(false);
            setEditingAutoconsumo(null);
          }}
        />

        <ConfirmDeleteModal
          visible={Boolean(annullingAutoconsumo)}
          title={copy.eggs.autoconsumo.annulConfirmTitle}
          message={
            annullingAutoconsumo
              ? copy.eggs.autoconsumo.annulConfirmMessage(
                  annullingAutoconsumo.quantity,
                  formatDateShort(annullingAutoconsumo.occurredAt, locale)
                )
              : ""
          }
          confirmLabel={copy.eggs.autoconsumo.annulCta}
          cancelLabel={t.flock.actions.cancel}
          onConfirm={handleAnnulAutoconsumo}
          onCancel={() => setAnnullingAutoconsumo(null)}
        />
      </ScreenContainer>
    </div>
  );
}
