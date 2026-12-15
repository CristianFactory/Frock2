import { BarChart3, Eye, TrendingUp } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { GoldenEggVector, StackedCoinsVector } from "../components/brand/FlockArtwork";
import {
  FlockBrandDivider,
  FlockEmptyState,
  FlockModuleBanner,
} from "../components/brand/FlockBrandSystem";
import { EggProductionBarChart } from "../components/charts/FlockCharts";
import { AppHeader } from "../components/ui/AppHeader";
import { Card } from "../components/ui/Card";
import { MetricTile } from "../components/ui/MetricTile";
import { ModalSheet } from "../components/ui/ModalSheet";
import { ScreenContainer } from "../components/ui/ScreenContainer";
import { SectionHeader } from "../components/ui/SectionHeader";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { computeFlockStats, type StatsPeriod } from "../core/analytics/statsEngine";
import { economyRepository } from "../core/database/economyRepository";
import { eggRepository } from "../core/database/eggRepository";
import { flockRepository } from "../core/database/flockRepository";
import type {
  Buyer,
  Coop,
  EggCollection,
  EggInventoryMovement,
  Expense,
  FlockGroup,
  Hen,
  Sale,
} from "../core/models";
import { useFlockApp } from "../core/state/FlockAppContext";
import { formatCents, formatDateShort } from "../core/utils/formatting";
import { useTranslation } from "../i18n/I18nProvider";
import { getUiCopy } from "../i18n/uiCopy";
import { useFlockTheme } from "../theme/ThemeProvider";

type StatsSegment = "production" | "economy" | "profitability";
const PERIODS: StatsPeriod[] = ["7d", "30d", "month", "year", "all"];

export function StatsScreen() {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const { settings } = useFlockApp();

  const [period, setPeriod] = useState<StatsPeriod>("30d");
  const [segment, setSegment] = useState<StatsSegment>("production");
  const [coopId, setCoopId] = useState<string>("all");
  const [groupId, setGroupId] = useState<string>("all");

  const [collections, setCollections] = useState<EggCollection[]>([]);
  const [movements, setMovements] = useState<EggInventoryMovement[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [coops, setCoops] = useState<Coop[]>([]);
  const [groups, setGroups] = useState<FlockGroup[]>([]);
  const [hens, setHens] = useState<Hen[]>([]);
  const [buyers, setBuyers] = useState<Buyer[]>([]);
  const [sourceModalOpen, setSourceModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    const [colList, movList, sList, eList, cList, gList, hList, bList] = await Promise.all([
      eggRepository.listCollections({ includeDemo: false }),
      eggRepository.listMovements(false),
      economyRepository.listSales(),
      economyRepository.listExpenses(),
      flockRepository.listCoops(false),
      flockRepository.listGroups({ includeDemo: false }),
      flockRepository.listHens({ includeDemo: false }),
      economyRepository.listBuyers(),
    ]);
    setCollections(colList);
    setMovements(movList);
    setSales(sList);
    setExpenses(eList);
    setCoops(cList);
    setGroups(gList);
    setHens(hList);
    setBuyers(bList);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(
    () =>
      computeFlockStats(
        { collections, movements, sales, expenses, coops, groups, hens, buyers },
        { period, coopId, groupId }
      ),
    [collections, movements, sales, expenses, coops, groups, hens, buyers, period, coopId, groupId]
  );

  const availableGroups = useMemo(
    () => (coopId === "all" ? groups : groups.filter((g) => g.coopId === coopId)),
    [groups, coopId]
  );

  const maxMonthly = useMemo(
    () =>
      Math.max(
        1,
        ...stats.monthlySeries.flatMap((m) => [m.incomeCents, m.expensesCents])
      ),
    [stats.monthlySeries]
  );

  const formatDelta = (delta: number | null) =>
    delta === null ? undefined : `${delta >= 0 ? "+" : ""}${delta}% ${t.stats.vsPreviousPeriod}`;

  return (
    <div className="flex flex-col min-h-full">
      <AppHeader
        title={t.stats.title}
        leftAction="back"
        rightSlot={
          <button
            type="button"
            onClick={() => setSourceModalOpen(true)}
            aria-label={t.stats.viewSourceRecords}
            title={t.stats.viewSourceRecords}
            className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer hover:bg-white/10 active:bg-white/15 transition-colors"
          >
            <Eye size={20} color={palette.headerText} strokeWidth={2.1} />
          </button>
        }
      />

      <ScreenContainer>
        <FlockModuleBanner
          title={t.stats.title}
          subtitle={copy.moduleSubtitles.stats}
        />

        {/* Period chips */}
        <div className="flex flex-wrap gap-1.5">
          {PERIODS.map((p) => {
            const selected = p === period;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className="px-3.5 py-1.5 rounded-full border text-xs font-bold cursor-pointer transition-colors"
                style={{
                  backgroundColor: selected ? palette.primary : palette.surface,
                  borderColor: selected ? palette.primary : palette.border,
                  color: selected ? palette.onPrimary : palette.textSecondary,
                }}
              >
                {t.stats.periods[p]}
              </button>
            );
          })}
        </div>

        {/* Coop & group filter */}
        {coops.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setCoopId("all");
                setGroupId("all");
              }}
              className="px-3 py-1 rounded-full text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: coopId === "all" ? palette.primarySoft : "transparent",
                color: coopId === "all" ? palette.primary : palette.textMuted,
              }}
            >
              {t.eggs.form.allCoops}
            </button>
            {coops.map((c) => {
              const selected = coopId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCoopId(c.id);
                    setGroupId("all");
                  }}
                  className="px-3 py-1 rounded-full text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: selected ? palette.primarySoft : "transparent",
                    color: selected ? palette.primary : palette.textMuted,
                  }}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        ) : null}

        {availableGroups.length > 0 && segment === "production" ? (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setGroupId("all")}
              className="px-3 py-1 rounded-full text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: groupId === "all" ? palette.accentSoft : "transparent",
                color: groupId === "all" ? palette.success : palette.textMuted,
              }}
            >
              {t.flock.groupsSegment}
            </button>
            {availableGroups.map((g) => {
              const selected = groupId === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGroupId(g.id)}
                  className="px-3 py-1 rounded-full text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: selected ? palette.accentSoft : "transparent",
                    color: selected ? palette.success : palette.textMuted,
                  }}
                >
                  {g.name}
                </button>
              );
            })}
          </div>
        ) : null}

        <SegmentedControl
          value={segment}
          onChange={setSegment}
          options={[
            { value: "production", label: t.stats.segments.production },
            { value: "economy", label: t.stats.segments.economy },
            { value: "profitability", label: t.stats.segments.profitability },
          ]}
        />

        {/* PRODUCTION */}
        {segment === "production" ? (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <MetricTile
                label={t.eggs.stock.collected}
                value={stats.eggsInPeriod}
                hint={formatDelta(stats.eggsComparison.deltaPercent)}
                icon={<GoldenEggVector size={22} />}
              />
              <MetricTile
                label={t.stats.dailyAverage}
                value={stats.dailyAverage}
                icon={<TrendingUp size={18} color={palette.accent} />}
              />
              <MetricTile
                label={t.stats.monthlyAverage}
                value={stats.monthlyAverageThisYear}
                icon={<BarChart3 size={18} color={palette.primaryMid} />}
              />
              <MetricTile
                label={copy.eggs.destinationSummary.sold}
                value={stats.eggsSoldInPeriod}
                tone="accent"
              />
              <MetricTile
                label={copy.eggs.destinationSummary.consumed}
                value={stats.eggsConsumedInPeriod}
              />
              <MetricTile
                label={copy.eggs.destinationSummary.available}
                value={stats.availableEggsNow}
              />
            </div>

            {stats.dailySeries.length > 0 ? (
              <Card>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold" style={{ color: palette.textMuted }}>
                    {t.stats.realDataBadge}
                  </span>
                </div>
                <EggProductionBarChart
                  data={stats.dailySeries.slice(-10)}
                  height={148}
                  showGrid
                />
              </Card>
            ) : (
              <FlockEmptyState
                kind="stats"
                title={copy.emptyStates.statsTitle}
                body={copy.emptyStates.statsBody}
              />
            )}

            <FlockBrandDivider />
            <SectionHeader title={t.stats.annualSummaryTitle} />
            <Card>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs" style={{ color: palette.textMuted }}>
                    {t.stats.annualEggsLabel}
                  </div>
                  <div className="text-xl font-extrabold tabular-nums" style={{ color: palette.primary }}>
                    {stats.annualEggs}
                  </div>
                </div>
                <div>
                  <div className="text-xs" style={{ color: palette.textMuted }}>
                    {t.stats.prevYearEggsLabel}
                  </div>
                  <div className="text-xl font-extrabold tabular-nums" style={{ color: palette.text }}>
                    {stats.prevAnnualEggs}
                  </div>
                </div>
              </div>
            </Card>

            <SectionHeader title={t.stats.individualProductionTitle} />
            {stats.byHen.length > 0 ? (
              <Card>
                <div className="flex flex-col">
                  {stats.byHen.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between py-2"
                      style={
                        idx > 0 ? { borderTop: `1px solid ${palette.border}` } : undefined
                      }
                    >
                      <span className="text-sm font-semibold" style={{ color: palette.text }}>
                        {item.name}
                      </span>
                      <span className="text-sm font-bold tabular-nums" style={{ color: palette.primary }}>
                        {item.total} {t.common.eggsUnit}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            ) : (
              <FlockEmptyState
                kind="hens"
                title={t.stats.individualProductionTitle}
                body={t.stats.noIndividualProduction}
              />
            )}
          </div>
        ) : null}

        {/* ECONOMY */}
        {segment === "economy" ? (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <MetricTile
                label={t.economy.summary.collectedIncome}
                value={formatCents(stats.collectedIncomeCents, locale, settings.currency)}
                hint={formatDelta(stats.incomeComparison.deltaPercent)}
                tone="accent"
              />
              <MetricTile
                label={t.economy.summary.expenses}
                value={formatCents(stats.totalExpensesCents, locale, settings.currency)}
                hint={formatDelta(stats.expensesComparison.deltaPercent)}
              />
              <MetricTile
                label={t.economy.summary.netProfit}
                value={formatCents(stats.netProfitCents, locale, settings.currency)}
                tone={stats.netProfitCents >= 0 ? "accent" : "danger"}
                icon={<StackedCoinsVector size={22} />}
              />
            </div>

            <SectionHeader title={t.stats.monthlyEvolutionTitle} />
            <Card>
              <div className="flex flex-col gap-3">
                {stats.monthlySeries.map((m) => (
                  <div key={m.month} className="flex flex-col gap-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span style={{ color: palette.text }}>{m.month}</span>
                      <span className="tabular-nums" style={{ color: palette.textMuted }}>
                        +{formatCents(m.incomeCents, locale, settings.currency)} / -
                        {formatCents(m.expensesCents, locale, settings.currency)}
                      </span>
                    </div>
                    <div className="flex gap-1 h-2">
                      <div
                        className="rounded-full"
                        style={{
                          width: `${Math.round((m.incomeCents / maxMonthly) * 50)}%`,
                          backgroundColor: palette.accent,
                        }}
                      />
                      <div
                        className="rounded-full"
                        style={{
                          width: `${Math.round((m.expensesCents / maxMonthly) * 50)}%`,
                          backgroundColor: palette.danger,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {stats.expensesByCategory.length > 0 ? (
              <>
                <SectionHeader title={t.stats.expensesByCategoryTitle} />
                <Card>
                  <div className="flex flex-col">
                    {stats.expensesByCategory.map((row, idx) => (
                      <div
                        key={row.category}
                        className="flex items-center justify-between py-2"
                        style={
                          idx > 0 ? { borderTop: `1px solid ${palette.border}` } : undefined
                        }
                      >
                        <span className="text-sm font-semibold" style={{ color: palette.text }}>
                          {t.economy.expenses.categories[row.category] ?? row.category}
                        </span>
                        <span className="text-sm font-bold tabular-nums" style={{ color: palette.danger }}>
                          {formatCents(row.totalCents, locale, settings.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>
              </>
            ) : null}

            {stats.salesByBuyer.length > 0 ? (
              <>
                <SectionHeader title={t.stats.salesByBuyerTitle} />
                <Card>
                  <div className="flex flex-col">
                    {stats.salesByBuyer.map((row, idx) => (
                      <div
                        key={row.buyerId}
                        className="flex items-center justify-between py-2"
                        style={
                          idx > 0 ? { borderTop: `1px solid ${palette.border}` } : undefined
                        }
                      >
                        <span className="text-sm font-semibold" style={{ color: palette.text }}>
                          {row.buyerName}
                        </span>
                        <span className="text-sm font-bold tabular-nums" style={{ color: palette.primary }}>
                          {formatCents(row.totalCents, locale, settings.currency)} ({row.eggs}{" "}
                          {t.common.eggsUnit})
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>
              </>
            ) : null}
          </div>
        ) : null}

        {/* PROFITABILITY */}
        {segment === "profitability" ? (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <MetricTile
                label={t.stats.feedCostLabel}
                value={formatCents(stats.feedExpensesCents, locale, settings.currency)}
              />
              <MetricTile
                label={t.stats.totalCostLabel}
                value={formatCents(stats.totalExpensesCents, locale, settings.currency)}
              />
              <MetricTile
                label={t.stats.costPerEggLabel}
                value={
                  stats.costPerEggCents !== null
                    ? formatCents(stats.costPerEggCents, locale, settings.currency)
                    : "—"
                }
              />
              <MetricTile
                label={t.stats.costPerDozenLabel}
                value={
                  stats.costPerDozenCents !== null
                    ? formatCents(stats.costPerDozenCents, locale, settings.currency)
                    : "—"
                }
              />
              <MetricTile
                label={t.stats.avgIncomePerDozenLabel}
                value={
                  stats.avgIncomePerDozenCents !== null
                    ? formatCents(stats.avgIncomePerDozenCents, locale, settings.currency)
                    : "—"
                }
                tone="accent"
              />
              <MetricTile
                label={t.stats.marginPerDozenLabel}
                value={
                  stats.marginPerDozenCents !== null
                    ? formatCents(stats.marginPerDozenCents, locale, settings.currency)
                    : "—"
                }
                tone={
                  stats.marginPerDozenCents !== null && stats.marginPerDozenCents >= 0
                    ? "accent"
                    : "danger"
                }
              />
            </div>

            {stats.coopProfitability.length > 0 ? (
              <>
                <SectionHeader title={t.stats.coopProfitabilityTitle} />
                <p className="text-xs" style={{ color: palette.textMuted }}>
                  {t.stats.coopDirectCostNote}
                </p>
                <div className="flex flex-col gap-2.5">
                  {stats.coopProfitability.map((row) => (
                    <Card key={row.coopId}>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold" style={{ color: palette.text }}>
                            {row.coopName}
                          </div>
                          <div className="text-xs tabular-nums" style={{ color: palette.textMuted }}>
                            {row.eggsCollected} {t.common.eggsUnit} ·{" "}
                            {formatCents(row.directExpensesCents, locale, settings.currency)}
                          </div>
                        </div>
                        <span className="text-sm font-bold tabular-nums" style={{ color: palette.primary }}>
                          {row.costPerDozenCents !== null
                            ? `${formatCents(row.costPerDozenCents, locale, settings.currency)} / 12`
                            : "—"}
                        </span>
                      </div>
                    </Card>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        ) : null}

        {/* Source records traceability modal */}
        <ModalSheet
          visible={sourceModalOpen}
          title={t.stats.sourceRecordsTitle}
          onClose={() => setSourceModalOpen(false)}
        >
          {stats.sourceCollections.length === 0 &&
          stats.sourceSales.length === 0 &&
          stats.sourceExpenses.length === 0 ? (
            <p className="text-sm text-center py-4" style={{ color: palette.textMuted }}>
              {t.stats.noSourceRecords}
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {stats.sourceCollections.slice(0, 8).map((c) => (
                <div
                  key={c.id}
                  className="flex justify-between text-xs pb-2 border-b tabular-nums"
                  style={{ borderColor: palette.border }}
                >
                  <span style={{ color: palette.text }}>
                    {t.tabs.eggs} · {formatDateShort(c.collectedAt, locale)}
                  </span>
                  <span className="font-bold" style={{ color: palette.primary }}>
                    +{c.quantity} {t.common.eggsUnit}
                  </span>
                </div>
              ))}
              {stats.sourceSales.slice(0, 8).map((s) => (
                <div
                  key={s.id}
                  className="flex justify-between text-xs pb-2 border-b tabular-nums"
                  style={{ borderColor: palette.border }}
                >
                  <span style={{ color: palette.text }}>
                    {t.economy.segments.sales} · {formatDateShort(s.soldAt, locale)}
                  </span>
                  <span className="font-bold" style={{ color: palette.success }}>
                    +{formatCents(s.paidCents, locale, settings.currency)}
                  </span>
                </div>
              ))}
              {stats.sourceExpenses.slice(0, 8).map((e) => (
                <div
                  key={e.id}
                  className="flex justify-between text-xs pb-2 border-b tabular-nums"
                  style={{ borderColor: palette.border }}
                >
                  <span style={{ color: palette.text }}>
                    {e.title} · {formatDateShort(e.incurredAt, locale)}
                  </span>
                  <span className="font-bold" style={{ color: palette.danger }}>
                    -{formatCents(e.amountCents, locale, settings.currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </ModalSheet>
      </ScreenContainer>
    </div>
  );
}
