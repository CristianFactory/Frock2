import { ChevronLeft, ChevronRight } from "lucide-react";
import React, { useEffect, useMemo, useRef } from "react";
import {
  buildConsecutiveMonthDays,
  formatMonthYearTitle,
  parseIsoDateParts,
} from "../../core/database/calendarDays";
import {
  computeProductionDaySummaryMap,
  localIsoDateOffset,
} from "../../core/database/eggRepository";
import type { EggCollection, ProductionDayStatus, SupportedLocale } from "../../core/models";
import { formatAvailableEggsBreakdown } from "../../core/utils/eggFormatting";
import { getUiCopy } from "../../i18n/uiCopy";
import { useFlockTheme } from "../../theme/ThemeProvider";

interface ProductionCalendarProps {
  year: number;
  monthIndex: number;
  selectedDate: string;
  todayIso?: string;
  collections: EggCollection[];
  locale: SupportedLocale;
  onSelectDate: (isoDate: string) => void;
  onChangeMonth: (delta: number) => void;
  onGoToday?: () => void;
}

export function ProductionCalendar({
  year,
  monthIndex,
  selectedDate,
  todayIso: todayIsoProp,
  collections,
  locale,
  onSelectDate,
  onChangeMonth,
  onGoToday,
}: ProductionCalendarProps) {
  const { palette } = useFlockTheme();
  const copy = getUiCopy(locale);
  const todayIso = todayIsoProp ?? localIsoDateOffset(0);
  const labels = useMemo(() => formatAvailableEggsBreakdown(0, locale), [locale]);
  const todayBtnRef = useRef<HTMLButtonElement | null>(null);

  const summaryMap = useMemo(
    () => computeProductionDaySummaryMap(collections),
    [collections]
  );

  const monthTitle = useMemo(
    () => formatMonthYearTitle(year, monthIndex, locale),
    [year, monthIndex, locale]
  );

  const todayParts = useMemo(() => parseIsoDateParts(todayIso), [todayIso]);
  const isCurrentMonth = Boolean(
    todayParts && todayParts.year === year && todayParts.monthIndex === monthIndex
  );
  const showGoToday = Boolean(onGoToday && (!isCurrentMonth || selectedDate !== todayIso));

  useEffect(() => {
    if (!isCurrentMonth) return;
    const scrollTodayIntoView = () => {
      const btn = todayBtnRef.current;
      if (btn && typeof btn.scrollIntoView === "function") {
        btn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
      }
    };
    const rafId =
      typeof requestAnimationFrame === "function"
        ? requestAnimationFrame(scrollTodayIntoView)
        : null;
    return () => {
      if (rafId !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(rafId);
      }
    };
  }, [isCurrentMonth, year, monthIndex, todayIso]);

  const cells = useMemo(() => {
    const firstDay = new Date(year, monthIndex, 1);
    const offset = (firstDay.getDay() + 6) % 7;
    const monthDays = buildConsecutiveMonthDays({
      year,
      monthIndex,
      locale,
      todayIso,
      maxIsoDate: todayIso,
    });
    const result: (null | {
      day: number;
      iso: string;
      fullLabel: string;
      total: number;
      status: ProductionDayStatus;
      isFuture: boolean;
      isToday: boolean;
    })[] = [];
    for (let i = 0; i < offset; i++) {
      result.push(null);
    }
    for (const d of monthDays) {
      const info = summaryMap.get(d.iso);
      result.push({
        day: d.dayNumber,
        iso: d.iso,
        fullLabel: d.fullLabel,
        total: info?.totalEggs ?? 0,
        status: info?.status ?? "unlogged",
        isFuture: d.isFuture,
        isToday: d.isToday,
      });
    }
    return result;
  }, [year, monthIndex, locale, summaryMap, todayIso]);

  const weekdays = ["L", "M", "X", "J", "V", "S", "D"];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onChangeMonth(-1)}
          className="p-2 rounded-xl border cursor-pointer shrink-0"
          style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
        >
          <ChevronLeft size={16} color={palette.text} />
        </button>

        <div className="flex items-center justify-center gap-2 min-w-0">
          <span className="text-sm font-bold capitalize truncate" style={{ color: palette.text }}>
            {monthTitle}
          </span>
          {showGoToday ? (
            <button
              type="button"
              onClick={onGoToday}
              className="px-2.5 py-1 rounded-lg border text-[11px] font-extrabold cursor-pointer shrink-0"
              style={{
                backgroundColor: palette.primarySoft,
                borderColor: palette.primaryMid,
                color: palette.primary,
              }}
            >
              {labels.goTodayLabel}
            </button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => onChangeMonth(1)}
          className="p-2 rounded-xl border cursor-pointer shrink-0"
          style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
        >
          <ChevronRight size={16} color={palette.text} />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdays.map((wd) => (
          <div
            key={wd}
            className="text-[11px] font-bold py-1"
            style={{ color: palette.textMuted }}
          >
            {wd}
          </div>
        ))}
        {cells.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} className="h-12" />;
          }
          const selected = cell.iso === selectedDate;
          const isRecorded = cell.status === "recorded";
          const isZeroConfirmed = cell.status === "zero_confirmed";
          const isPendingPastOrToday = cell.status === "unlogged" && !cell.isFuture;
          return (
            <button
              key={cell.iso}
              ref={cell.isToday ? todayBtnRef : undefined}
              type="button"
              aria-label={cell.isToday ? `${cell.fullLabel} (${labels.todayLabel})` : cell.fullLabel}
              aria-current={cell.isToday ? "date" : undefined}
              onClick={() => onSelectDate(cell.iso)}
              className={`relative h-12 rounded-xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                isZeroConfirmed && !selected ? "border-dashed" : ""
              }`}
              style={{
                backgroundColor: selected
                  ? palette.primary
                  : isRecorded
                    ? palette.primarySoft
                    : isZeroConfirmed
                      ? palette.surfaceMuted
                      : palette.surface,
                borderColor: selected
                  ? palette.primary
                  : cell.isToday
                    ? palette.primaryMid
                    : isZeroConfirmed
                      ? palette.warning
                      : palette.border,
                boxShadow:
                  cell.isToday && !selected
                    ? `0 0 0 1.5px ${palette.primaryMid} inset`
                    : undefined,
                opacity: cell.isFuture && !selected ? 0.5 : 1,
              }}
            >
              {cell.isToday ? (
                <span
                  className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full"
                  style={{
                    backgroundColor: selected ? palette.onPrimary : palette.primary,
                  }}
                />
              ) : null}
              <span
                className="text-xs font-bold leading-none"
                style={{
                  color: selected
                    ? palette.onPrimary
                    : cell.isToday
                      ? palette.primary
                      : palette.text,
                }}
              >
                {cell.day}
              </span>
              {isRecorded ? (
                <span
                  className="text-[10px] font-extrabold tabular-nums leading-none mt-0.5"
                  style={{ color: selected ? palette.onPrimary : palette.primary }}
                >
                  {cell.total}
                </span>
              ) : isZeroConfirmed ? (
                <span
                  className="text-[10px] font-bold tabular-nums leading-none mt-0.5"
                  style={{ color: selected ? palette.onPrimary : palette.warning }}
                >
                  0
                </span>
              ) : isPendingPastOrToday ? (
                <span
                  className="w-1.5 h-1.5 rounded-full mt-1"
                  style={{
                    backgroundColor: selected ? palette.onPrimary : palette.textMuted,
                    opacity: selected ? 0.9 : 0.45,
                  }}
                />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* 3-State Legend */}
      <div
        className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-2 border-t text-[11px] font-semibold"
        style={{ borderColor: palette.border, color: palette.textSecondary }}
      >
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-3 h-3 rounded-sm border"
            style={{ backgroundColor: palette.primarySoft, borderColor: palette.primaryMid }}
          />
          <span>{copy.eggs.dayStates.recorded}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-3 h-3 rounded-sm border border-dashed inline-flex items-center justify-center text-[8px] font-extrabold"
            style={{
              backgroundColor: palette.surfaceMuted,
              borderColor: palette.warning,
              color: palette.warning,
            }}
          >
            0
          </span>
          <span>{copy.eggs.dayStates.zeroConfirmed}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: palette.textMuted, opacity: 0.55 }}
          />
          <span>{copy.eggs.dayStates.unlogged}</span>
        </span>
      </div>
    </div>
  );
}
