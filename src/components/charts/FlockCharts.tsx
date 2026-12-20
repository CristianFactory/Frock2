import React, { useEffect, useMemo, useRef, useState } from "react";
import { getUiScaleFactor } from "../../core/models";
import { useFlockTheme } from "../../theme/ThemeProvider";

export interface BarDatum {
  label: string;
  value: number;
  sublabel?: string;
  isZeroConfirmed?: boolean;
  isFuture?: boolean;
  isToday?: boolean;
}

const TOP_HEADROOM = 24;

export function EggProductionBarChart({
  data,
  height = 148,
  showGrid = false,
}: {
  data: BarDatum[];
  height?: number;
  showGrid?: boolean;
}) {
  const { palette, uiScale } = useFlockTheme();
  const scale = getUiScaleFactor(uiScale);
  const scaledHeight = Math.round(height * (1 + (scale - 1) * 0.55));
  const topHeadroom = Math.round(TOP_HEADROOM * scale);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const todayColRef = useRef<HTMLDivElement | null>(null);

  const todayIndex = useMemo(() => data.findIndex((d) => Boolean(d.isToday)), [data]);
  const rawMax = Math.max(1, ...data.map((d) => d.value));
  const yMax = showGrid ? Math.max(10, Math.ceil(rawMax / 10) * 10) : rawMax;
  const yMid = Math.round(yMax / 2);
  const isDense = data.length > 14;
  const hasSublabels = data.some((d) => Boolean(d.sublabel));
  const xAxisPaddingBottom = Math.round((hasSublabels ? 36 : 24) * scale);
  const denseColWidth = Math.round(32 * scale);

  useEffect(() => {
    if (!isDense || todayIndex < 0) return;
    const scrollToToday = () => {
      const scroller = scrollerRef.current;
      const todayEl = todayColRef.current;
      if (!scroller || !todayEl) return;
      if (scroller.scrollWidth <= scroller.clientWidth) return;
      const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
      const targetLeft = Math.min(
        maxScroll,
        Math.max(0, todayEl.offsetLeft - scroller.clientWidth * 0.68 + todayEl.offsetWidth / 2)
      );
      if (typeof scroller.scrollTo === "function") {
        scroller.scrollTo({ left: targetLeft, behavior: "smooth" });
      } else {
        scroller.scrollLeft = targetLeft;
      }
    };
    const rafId =
      typeof requestAnimationFrame === "function"
        ? requestAnimationFrame(scrollToToday)
        : null;
    scrollToToday();
    return () => {
      if (rafId !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(rafId);
      }
    };
  }, [data, isDense, todayIndex]);

  return (
    <div className="w-full select-none">
      <div className="relative flex items-end gap-2">
        {showGrid ? (
          <div
            className="flex flex-col justify-between text-[11px] font-semibold tabular-nums pr-1.5 shrink-0"
            style={{
              height: topHeadroom + scaledHeight + xAxisPaddingBottom,
              paddingTop: topHeadroom,
              paddingBottom: xAxisPaddingBottom,
              color: palette.textMuted,
            }}
          >
            <span>{yMax}</span>
            <span>{yMid}</span>
            <span>0</span>
          </div>
        ) : null}

        <div ref={scrollerRef} className="relative flex-1 min-w-0 overflow-x-auto pb-1">
          <div
            className="relative"
            style={isDense ? { minWidth: `${data.length * denseColWidth}px` } : undefined}
          >
            {showGrid ? (
              <div
                className="absolute inset-x-0 flex flex-col justify-between pointer-events-none"
                style={{ top: topHeadroom, height: scaledHeight }}
              >
                <div className="border-t" style={{ borderColor: palette.border }} />
                <div className="border-t border-dashed" style={{ borderColor: palette.border }} />
                <div className="border-t" style={{ borderColor: palette.border }} />
              </div>
            ) : null}

            <div
              className={`relative grid items-end ${isDense ? "gap-1" : "gap-2 sm:gap-3"}`}
              style={{
                height: topHeadroom + scaledHeight,
                gridTemplateColumns: `repeat(${Math.max(1, data.length)}, minmax(0, 1fr))`,
              }}
            >
              {data.map((item, idx) => {
                const barPx =
                  item.value > 0
                    ? Math.min(
                        scaledHeight,
                        Math.max(8, Math.round((item.value / yMax) * scaledHeight))
                      )
                    : 5;
                const isHovered = hoveredIdx === idx;
                const showValueLabel = item.value > 0 || !item.isFuture;

                return (
                  <div
                    key={`${item.label}-${idx}`}
                    ref={item.isToday ? todayColRef : undefined}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => setHoveredIdx(isHovered ? null : idx)}
                    className="relative flex flex-col items-center justify-end h-full cursor-pointer group"
                  >
                    {isHovered ? (
                      <div
                        className="absolute top-0 z-10 px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums shadow-sm whitespace-nowrap"
                        style={{
                          backgroundColor: palette.heroCardBg,
                          color: palette.heroCardText,
                        }}
                      >
                        {item.sublabel ? `${item.sublabel} ${item.label}: ${item.value}` : item.value}
                      </div>
                    ) : null}

                    {showValueLabel ? (
                      <span
                        className={`mb-1 leading-none tabular-nums whitespace-nowrap transition-opacity ${
                          isHovered ? "opacity-0" : ""
                        } ${
                          item.value > 0
                            ? "text-[10px] font-extrabold"
                            : item.isZeroConfirmed
                              ? "text-[10px] font-bold"
                              : "text-[9px] font-semibold"
                        }`}
                        style={{
                          color: item.isToday
                            ? palette.primary
                            : item.value > 0
                              ? palette.text
                              : item.isZeroConfirmed
                                ? palette.warning
                                : palette.textMuted,
                          opacity: isHovered
                            ? 0
                            : item.value === 0 && !item.isZeroConfirmed && !item.isToday
                              ? 0.55
                              : 1,
                        }}
                      >
                        {item.value}
                      </span>
                    ) : null}

                    <div
                      className="w-full max-w-[26px] rounded-t-[7px] transition-all duration-150"
                      style={{
                        height: `${barPx}px`,
                        background:
                          item.value > 0
                            ? `linear-gradient(180deg, ${palette.barStart} 0%, ${palette.barEnd} 100%)`
                            : palette.surfaceMuted,
                        opacity: item.isFuture ? 0.45 : 1,
                        outline: item.isToday ? `2px solid ${palette.primary}` : undefined,
                        outlineOffset: item.isToday ? "1px" : undefined,
                        transform: isHovered ? "scaleY(1.04)" : undefined,
                        transformOrigin: "bottom",
                      }}
                    />
                  </div>
                );
              })}
            </div>

            {/* X-axis labels */}
            <div
              className={`grid pt-2 ${isDense ? "gap-1" : "gap-2 sm:gap-3"}`}
              style={{
                gridTemplateColumns: `repeat(${Math.max(1, data.length)}, minmax(0, 1fr))`,
              }}
            >
              {data.map((item, idx) => (
                <div
                  key={`lbl-${item.label}-${idx}`}
                  className="text-center leading-tight flex flex-col items-center"
                >
                  {item.sublabel ? (
                    <span
                      className="text-[9px] font-semibold uppercase"
                      style={{
                        color: item.isToday
                          ? palette.primary
                          : hoveredIdx === idx
                            ? palette.primaryMid
                            : palette.textMuted,
                      }}
                    >
                      {item.sublabel}
                    </span>
                  ) : null}
                  <span
                    className={`text-[11px] truncate tabular-nums px-1 rounded-full ${
                      item.isToday ? "font-extrabold" : "font-semibold"
                    }`}
                    style={{
                      backgroundColor: item.isToday ? palette.primarySoft : "transparent",
                      color: item.isToday
                        ? palette.primary
                        : hoveredIdx === idx
                          ? palette.primaryMid
                          : palette.textMuted,
                    }}
                  >
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface LineDatum {
  label: string;
  value: number;
}

export function EconomyAreaLineChart({
  data,
  height = 112,
  formatValue,
}: {
  data: LineDatum[];
  height?: number;
  formatValue?: (val: number) => string;
}) {
  const { palette, uiScale } = useFlockTheme();
  const scale = getUiScaleFactor(uiScale);
  const scaledHeight = Math.round(height * (1 + (scale - 1) * 0.55));
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (data.length === 0) return null;

  const width = 320;
  const padX = 14;
  const padY = 14;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const values = data.map((d) => d.value);
  const minVal = Math.min(0, ...values);
  const maxVal = Math.max(1, ...values);
  const span = Math.max(1, maxVal - minVal);

  const points = data.map((d, idx) => {
    const x =
      data.length === 1
        ? width / 2
        : padX + (idx / (data.length - 1)) * innerW;
    const y = padY + (1 - (d.value - minVal) / span) * innerH;
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${height} L ${points[0].x.toFixed(1)} ${height} Z`
      : "";

  return (
    <div className="w-full">
      {activeIdx !== null && points[activeIdx] ? (
        <div className="flex items-center justify-between text-xs mb-1 px-1">
          <span className="font-semibold" style={{ color: palette.textMuted }}>
            {points[activeIdx].label}
          </span>
          <span className="font-bold tabular-nums" style={{ color: palette.primaryMid }}>
            {formatValue ? formatValue(points[activeIdx].value) : points[activeIdx].value}
          </span>
        </div>
      ) : null}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        style={{ height: scaledHeight }}
      >
        <defs>
          <linearGradient id="flockAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={palette.accent} stopOpacity="0.32" />
            <stop offset="100%" stopColor={palette.accent} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {areaPath ? <path d={areaPath} fill="url(#flockAreaGrad)" /> : null}
        {linePath ? (
          <path
            d={linePath}
            fill="none"
            stroke={palette.primaryMid}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {points.map((p, idx) => (
          <g
            key={`${p.label}-${idx}`}
            onMouseEnter={() => setActiveIdx(idx)}
            onMouseLeave={() => setActiveIdx(null)}
            onClick={() => setActiveIdx(activeIdx === idx ? null : idx)}
            className="cursor-pointer"
          >
            <circle cx={p.x} cy={p.y} r="10" fill="transparent" />
            <circle
              cx={p.x}
              cy={p.y}
              r={activeIdx === idx ? 4.8 : 3.4}
              fill={palette.surface}
              stroke={palette.primaryMid}
              strokeWidth="2.2"
            />
          </g>
        ))}
      </svg>
    </div>
  );
}
