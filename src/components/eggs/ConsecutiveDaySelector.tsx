import { ChevronLeft, ChevronRight } from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  buildConsecutiveMonthDays,
  formatMonthYearTitle,
  parseIsoDateParts,
  shiftYearMonth,
} from "../../core/database/calendarDays";
import {
  computeProductionDaySummaryMap,
  localIsoDateOffset,
} from "../../core/database/eggRepository";
import type { EggCollection, SupportedLocale } from "../../core/models";
import { useFlockTheme } from "../../theme/ThemeProvider";

interface ConsecutiveDaySelectorProps {
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  locale: SupportedLocale;
  maxDate?: string;
  collections?: EggCollection[];
  prevMonthLabel: string;
  nextMonthLabel: string;
}

export function ConsecutiveDaySelector({
  selectedDate,
  onSelectDate,
  locale,
  maxDate,
  collections = [],
  prevMonthLabel,
  nextMonthLabel,
}: ConsecutiveDaySelectorProps) {
  const { palette } = useFlockTheme();
  const todayIso = localIsoDateOffset(0);
  const effectiveMaxDate = maxDate ?? todayIso;

  const initialParts = parseIsoDateParts(selectedDate) ?? parseIsoDateParts(todayIso)!;
  const [viewYear, setViewYear] = useState(initialParts.year);
  const [viewMonth, setViewMonth] = useState(initialParts.monthIndex);

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Keep visible month synced whenever selectedDate changes externally (Today / Yesterday / Calendar picker)
  useEffect(() => {
    const parts = parseIsoDateParts(selectedDate);
    if (parts) {
      setViewYear(parts.year);
      setViewMonth(parts.monthIndex);
    }
  }, [selectedDate]);

  // Center the active day inside the horizontal scroller
  useEffect(() => {
    const centerSelected = () => {
      const activeBtn = itemRefs.current[selectedDate];
      if (activeBtn && typeof activeBtn.scrollIntoView === "function") {
        activeBtn.scrollIntoView({
          behavior: "smooth",
          inline: "center",
          block: "nearest",
        });
      }
    };
    const rafId =
      typeof requestAnimationFrame === "function"
        ? requestAnimationFrame(centerSelected)
        : null;
    centerSelected();
    return () => {
      if (rafId !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(rafId);
      }
    };
  }, [selectedDate, viewYear, viewMonth]);

  const summaryMap = useMemo(
    () => computeProductionDaySummaryMap(collections),
    [collections]
  );

  const days = useMemo(
    () =>
      buildConsecutiveMonthDays({
        year: viewYear,
        monthIndex: viewMonth,
        locale,
        todayIso,
        maxIsoDate: effectiveMaxDate,
      }),
    [viewYear, viewMonth, locale, todayIso, effectiveMaxDate]
  );

  const monthTitle = useMemo(
    () => formatMonthYearTitle(viewYear, viewMonth, locale),
    [viewYear, viewMonth, locale]
  );

  const maxParts = parseIsoDateParts(effectiveMaxDate);
  const canGoNextMonth = maxParts
    ? viewYear < maxParts.year ||
      (viewYear === maxParts.year && viewMonth < maxParts.monthIndex)
    : true;

  const handleShiftMonth = (delta: number) => {
    if (delta > 0 && !canGoNextMonth) return;
    const next = shiftYearMonth(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.monthIndex);
  };

  return (
    <div
      className="rounded-2xl border p-2.5 flex flex-col gap-2"
      style={{
        backgroundColor: palette.surfaceMuted,
        borderColor: palette.border,
      }}
    >
      {/* Month / Year Navigation */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => handleShiftMonth(-1)}
          aria-label={prevMonthLabel}
          className="min-w-[36px] min-h-[36px] rounded-xl border flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
          style={{
            backgroundColor: palette.surface,
            borderColor: palette.border,
            color: palette.text,
          }}
        >
          <ChevronLeft size={16} />
        </button>

        <span
          className="text-xs font-extrabold capitalize truncate"
          style={{ color: palette.text }}
        >
          {monthTitle}
        </span>

        <button
          type="button"
          onClick={() => handleShiftMonth(1)}
          disabled={!canGoNextMonth}
          aria-label={nextMonthLabel}
          className="min-w-[36px] min-h-[36px] rounded-xl border flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed active:scale-95 transition-transform"
          style={{
            backgroundColor: palette.surface,
            borderColor: palette.border,
            color: palette.text,
          }}
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Horizontal Scrollable Consecutive Days Strip (1 .. N without skipping any day) */}
      <div
        ref={scrollerRef}
        className="flex items-stretch gap-1.5 overflow-x-auto pb-1 scroll-smooth"
        role="listbox"
        aria-label={monthTitle}
      >
        {days.map((day) => {
          const selected = day.iso === selectedDate;
          const summary = summaryMap.get(day.iso);
          const isRecorded = summary?.status === "recorded";
          const isZero = summary?.status === "zero_confirmed";

          return (
            <button
              key={day.iso}
              ref={(el) => {
                itemRefs.current[day.iso] = el;
              }}
              type="button"
              role="option"
              aria-selected={selected}
              aria-label={day.fullLabel}
              disabled={day.isFuture}
              onClick={() => onSelectDate(day.iso)}
              className={`min-w-[52px] min-h-[58px] px-1.5 py-1.5 rounded-xl border shrink-0 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                day.isFuture ? "cursor-not-allowed" : "cursor-pointer active:scale-95"
              }`}
              style={{
                backgroundColor: selected
                  ? palette.primary
                  : isRecorded
                    ? palette.primarySoft
                    : palette.surface,
                borderColor: selected
                  ? palette.primary
                  : day.isToday
                    ? palette.primaryMid
                    : isZero
                      ? palette.warning
                      : palette.border,
                opacity: day.isFuture && !selected ? 0.38 : 1,
              }}
            >
              <span
                className="text-[10px] font-bold leading-none whitespace-nowrap"
                style={{
                  color: selected
                    ? palette.onPrimary
                    : day.isToday
                      ? palette.primary
                      : palette.textMuted,
                }}
              >
                {day.weekdayShort}
              </span>

              <span
                className="text-sm font-extrabold tabular-nums leading-tight"
                style={{ color: selected ? palette.onPrimary : palette.text }}
              >
                {day.dayNumber}
              </span>

              <span
                className="h-2.5 flex items-center justify-center text-[9px] font-extrabold tabular-nums leading-none"
                style={{
                  color: selected
                    ? palette.onPrimary
                    : isRecorded
                      ? palette.primary
                      : isZero
                        ? palette.warning
                        : palette.textMuted,
                }}
              >
                {isRecorded ? (
                  summary?.totalEggs
                ) : isZero ? (
                  "0"
                ) : !day.isFuture ? (
                  <span
                    className="w-1 h-1 rounded-full"
                    style={{
                      backgroundColor: selected ? palette.onPrimary : palette.textMuted,
                      opacity: selected ? 0.85 : 0.4,
                    }}
                  />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
