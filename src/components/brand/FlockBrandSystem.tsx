import { AlertTriangle, Check, ChevronRight, Plus } from "lucide-react";
import React from "react";
import type { SupportedLocale } from "../../core/models";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { getUiCopy } from "../../i18n/uiCopy";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FlockOfficialMark } from "./FlockArtwork";

/**
 * Official OILOAK brand emblem slot rendered across sidebars, drawers,
 * settings brand preview, and module headers.
 */
export function FlockLogoSlot({
  size = 54,
  logoSrc,
  variant = "lightSurface",
}: {
  size?: number;
  logoSrc?: string | null;
  variant?: "lightSurface" | "heroSurface";
}) {
  const { palette, resolvedScheme } = useFlockTheme();
  const isHero = variant === "heroSurface";

  if (logoSrc) {
    return (
      <div
        className="relative shrink-0 rounded-2xl flex items-center justify-center overflow-hidden"
        style={{
          width: size,
          height: size,
          backgroundColor: isHero ? "rgba(250, 248, 244, 0.14)" : palette.crestBg,
        }}
      >
        <img
          src={logoSrc}
          alt="OILOAK"
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain p-1"
        />
      </div>
    );
  }

  return (
    <div
      className="relative shrink-0 rounded-[23%] flex items-center justify-center overflow-hidden"
      style={{
        width: size,
        height: size,
        boxShadow:
          resolvedScheme === "dark"
            ? "0 0 0 1px rgba(82, 200, 146, 0.25)"
            : "0 2px 8px rgba(27, 77, 62, 0.14)",
      }}
    >
      <FlockOfficialMark
        size={size}
        variant={isHero ? "standalone" : "appIcon"}
        tone={isHero ? "dark" : "auto"}
      />
    </div>
  );
}

/**
 * Secondary graphic motif inspired by hens, nests, eggs, and pasture blades.
 * Pure vector line art — natural, calm, non-cartoonish.
 */
export function FlockNestMotif({
  className = "",
  opacity = 0.22,
  tone = "primary",
}: {
  className?: string;
  opacity?: number;
  tone?: "primary" | "hero";
}) {
  const { palette, resolvedScheme } = useFlockTheme();
  const mainColor =
    tone === "hero"
      ? "#FAF8F4"
      : resolvedScheme === "dark"
        ? "#52C892"
        : palette.primary;
  const goldColor = tone === "hero" ? "#F7CB73" : palette.gold;

  return (
    <svg
      viewBox="0 0 132 76"
      fill="none"
      className={className}
      style={{ opacity }}
      aria-hidden="true"
    >
      {/* Horizon pasture curve */}
      <path
        d="M6 63C34 53 84 52 126 62"
        stroke={mainColor}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M18 68C48 61 88 61 118 67"
        stroke={mainColor}
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.65"
      />
      {/* Grass blades */}
      <path
        d="M28 60C26 52 24 47 21 43M28 60C29 51 31 46 34 42"
        stroke={mainColor}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Calm resting hen contour */}
      <path
        d="M84 56C94 56 102 51 105 42C107.5 34.5 106 25 101.5 20.5C102.5 18.2 101.4 16.2 99.6 15.8C99 14.3 97.4 13.8 96 14.7C94.7 13.7 92.8 14.3 92.2 16C90.1 16.2 88.8 18 89 20.5C89.1 24 87.6 26.8 84 28.1C77.8 30.2 71.2 27.6 66.2 21.8C64.8 23.4 64.4 25.8 65.5 27.8C63.2 28.2 61.6 30.2 62.6 32.2C60.6 33.4 60.4 36.1 62.7 37.8C61.8 39.8 62.9 42.3 65.6 43.3C67.9 50.6 74.8 56 84 56Z"
        stroke={mainColor}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M105 20.5L110.5 22L105.2 24.1" stroke={mainColor} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Nested egg */}
      <path
        d="M49 38.5C44.5 38.5 41 44.5 41 49.5C41 53.7 44.5 56.5 49 56.5C53.5 56.5 57 53.7 57 49.5C57 44.5 53.5 38.5 49 38.5Z"
        stroke={goldColor}
        strokeWidth="1.7"
      />
      <path
        d="M45.8 45.2C46.3 43.2 47.4 41.9 48.6 41.5"
        stroke={goldColor}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Quiet editorial hairline divider with an understated egg & leaf detail.
 */
export function FlockBrandDivider({ className = "" }: { className?: string }) {
  const { palette } = useFlockTheme();
  return (
    <div className={`flex items-center gap-3 ${className}`} aria-hidden="true">
      <div className="h-px flex-1" style={{ backgroundColor: palette.border }} />
      <svg width="26" height="16" viewBox="0 0 26 16" fill="none">
        <path
          d="M13 2C10.5 2 8.5 6 8.5 9.2C8.5 11.9 10.5 13.8 13 13.8C15.5 13.8 17.5 11.9 17.5 9.2C17.5 6 15.5 2 13 2Z"
          stroke={palette.primaryMid}
          strokeWidth="1.4"
        />
        <path
          d="M3 8.5C5 7 6.8 7.4 8 8.5M23 8.5C21 7 19.2 7.4 18 8.5"
          stroke={palette.borderStrong}
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
      <div className="h-px flex-1" style={{ backgroundColor: palette.border }} />
    </div>
  );
}

/**
 * Redesigned Dashboard Brand Header combining:
 * - Reserved logo crest slot
 * - Characteristic editorial OILOAK wordmark
 * - Configurable & translated brand phrase + optional farm name
 * - Secondary hen & egg botanical line art
 * - Clean integrated farm status row
 */
export function FlockBrandHeader({
  locale,
  hasAlerts,
  alertsCount,
  onStatusClick,
}: {
  locale: SupportedLocale;
  hasAlerts: boolean;
  alertsCount: number;
  onStatusClick: () => void;
}) {
  const { palette, resolvedScheme } = useFlockTheme();
  const { settings } = useFlockApp();
  const copy = getUiCopy(locale);

  const tagline = settings.brandTagline?.trim() || copy.brand.defaultTagline;
  const farmName = settings.farmName?.trim();

  return (
    <section
      className="relative overflow-hidden rounded-[22px] border p-4 sm:p-5 transition-colors"
      style={{
        backgroundColor: palette.surfaceWarm,
        borderColor: palette.border,
        boxShadow: palette.cardShadow,
      }}
    >
      {/* Subtle secondary hen & egg botanical corner artwork */}
      <FlockNestMotif
        className="pointer-events-none absolute -right-2 top-1 w-32 sm:w-40 h-auto"
        opacity={resolvedScheme === "dark" ? 0.2 : 0.18}
      />

      <div className="relative z-10 flex flex-col gap-3.5">
        {/* Top Identity Lockup */}
        <div className="flex items-center gap-3.5 pr-10 sm:pr-28">
          <FlockLogoSlot size={54} />

          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <span
                className="font-brand text-[25px] sm:text-[28px] font-bold tracking-[0.03em] leading-none"
                style={{ color: palette.primary }}
              >
                OILOAK
              </span>
              {farmName ? (
                <span
                  className="text-xs font-semibold truncate"
                  style={{ color: palette.textSecondary }}
                >
                  · {farmName}
                </span>
              ) : null}
            </div>

            <p
              className="text-[13px] font-medium leading-snug mt-1 text-pretty"
              style={{ color: palette.textSecondary }}
            >
              {tagline}
            </p>
          </div>
        </div>

        {/* Integrated General Status Bar */}
        <button
          type="button"
          onClick={onStatusClick}
          className="w-full text-left rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-transform duration-150"
          style={{
            backgroundColor: hasAlerts ? palette.warningSoft : palette.primarySoft,
            borderColor: hasAlerts
              ? palette.warning
              : resolvedScheme === "dark"
                ? "#274D3D"
                : "#CEE2D2",
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: hasAlerts ? palette.warning : palette.primary,
              }}
            >
              {hasAlerts ? (
                <AlertTriangle size={16} color="#FFFFFF" strokeWidth={2.3} />
              ) : (
                <Check size={17} color={palette.onPrimary} strokeWidth={2.7} />
              )}
            </div>
            <div className="min-w-0">
              <div
                className="text-[14px] font-extrabold tracking-tight truncate"
                style={{ color: palette.text }}
              >
                {hasAlerts
                  ? copy.dashboard.alertsTitle(alertsCount)
                  : copy.dashboard.allGoodTitle}
              </div>
              <div
                className="text-[11px] font-medium truncate"
                style={{ color: palette.textSecondary }}
              >
                {hasAlerts ? copy.dashboard.alertsSub : copy.dashboard.allGoodSub}
              </div>
            </div>
          </div>
          <ChevronRight size={17} color={palette.primaryMid} className="shrink-0" />
        </button>
      </div>
    </section>
  );
}

/**
 * Cohesive module intro strip used across secondary modules so every screen
 * shares OILOAK's natural rural tone without heavy vertical overhead.
 */
export function FlockModuleBanner({
  title,
  subtitle,
  rightSlot,
}: {
  title: string;
  subtitle: string;
  rightSlot?: React.ReactNode;
}) {
  const { palette, resolvedScheme } = useFlockTheme();

  return (
    <div
      className="relative overflow-hidden rounded-[18px] border px-4 py-3 flex items-center justify-between gap-3"
      style={{
        backgroundColor: palette.surfaceWarm,
        borderColor: palette.border,
      }}
    >
      <FlockNestMotif
        className="pointer-events-none absolute -right-4 -bottom-2 w-28 h-auto"
        opacity={resolvedScheme === "dark" ? 0.14 : 0.12}
      />
      <div className="relative z-10 min-w-0">
        <div
          className="font-brand text-[16px] font-bold tracking-tight truncate"
          style={{ color: palette.primary }}
        >
          {title}
        </div>
        <div className="text-xs font-medium mt-0.5 truncate" style={{ color: palette.textSecondary }}>
          {subtitle}
        </div>
      </div>
      {rightSlot ? <div className="relative z-10 shrink-0">{rightSlot}</div> : null}
    </div>
  );
}

export type EmptyStateIllustrationKind =
  | "hens"
  | "coops"
  | "groups"
  | "eggs"
  | "movements"
  | "health"
  | "kit"
  | "feed"
  | "water"
  | "orders"
  | "buyers"
  | "expenses"
  | "reminders"
  | "stats";

function EmptyIllustrationSvg({ kind }: { kind: EmptyStateIllustrationKind }) {
  const { palette } = useFlockTheme();
  const main = palette.primaryMid;
  const warm = palette.gold;
  const soft = palette.borderStrong;

  return (
    <svg width="72" height="58" viewBox="0 0 72 58" fill="none" aria-hidden="true">
      {/* Ground meadow arc */}
      <path d="M10 49C22 44 50 44 62 49" stroke={soft} strokeWidth="1.6" strokeLinecap="round" />

      {(kind === "eggs" || kind === "movements") && (
        <>
          <path
            d="M19 42C24 47 48 47 53 42"
            stroke={main}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M36 16C30 16 25.5 25 25.5 31.8C25.5 37.4 30 41.5 36 41.5C42 41.5 46.5 37.4 46.5 31.8C46.5 25 42 16 36 16Z"
            stroke={warm}
            strokeWidth="1.8"
          />
          <path
            d="M31.8 26.5C32.4 23.8 33.8 21.8 35.4 21.1"
            stroke={warm}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      )}

      {(kind === "hens" || kind === "groups") && (
        <>
          <path
            d="M42 43C48 43 53 39 55 33.5C56.8 28.5 55.6 22 52.5 19C53 17.5 52.2 16 51 15.8C50.6 14.8 49.4 14.4 48.5 15.1C47.6 14.4 46.3 14.8 45.9 16C44.5 16.2 43.6 17.5 43.8 19.3C43.8 21.7 42.6 23.6 40.2 24.5C35.8 26 31.4 24.1 28 20.1C27 21.3 26.7 23 27.6 24.3C26 24.6 24.8 26 25.6 27.4C24.2 28.3 24 30.2 25.7 31.4C25 32.8 25.9 34.5 27.8 35.2C29.4 40 34.4 43 42 43Z"
            stroke={main}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M55 19.2L59 20.3L55.2 21.8" stroke={warm} strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}

      {kind === "coops" && (
        <>
          <path d="M16 29L36 14L56 29" stroke={main} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M22 25.5V45H50V25.5" stroke={main} strokeWidth="1.7" strokeLinejoin="round" />
          <rect x="31" y="32" width="10" height="13" rx="2" stroke={warm} strokeWidth="1.6" />
        </>
      )}

      {(kind === "health" || kind === "kit") && (
        <>
          <path
            d="M23 39C23 27 32 16 48 16C48 31 38 41 23 39Z"
            stroke={main}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M23 39C29 33 36 27 43 21" stroke={main} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M21 20V26M18 23H24" stroke={warm} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}

      {(kind === "feed" || kind === "water") && (
        <>
          <path
            d="M22 33H50C49 40 43 44 36 44C29 44 23 40 22 33Z"
            stroke={main}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M36 14V29M36 20C33 19 31 17 31 15M36 24C39 23 41 21 41 19"
            stroke={warm}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>
      )}

      {(kind === "orders" || kind === "buyers" || kind === "expenses") && (
        <>
          <path
            d="M20 27H52L48 44H24L20 27Z"
            stroke={main}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path
            d="M27 27C27 20.5 31 16 36 16C41 16 45 20.5 45 27"
            stroke={main}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <ellipse cx="36" cy="35.5" rx="3.4" ry="4.4" stroke={warm} strokeWidth="1.6" />
        </>
      )}

      {(kind === "reminders" || kind === "stats") && (
        <>
          <path d="M18 40H54" stroke={soft} strokeWidth="1.5" strokeLinecap="round" />
          <path
            d="M24 39V30M36 39V22M48 39V26"
            stroke={main}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="48" cy="18" r="3" stroke={warm} strokeWidth="1.6" />
        </>
      )}
    </svg>
  );
}

/**
 * Illustrated calm empty state with clear explanation and optional primary CTA.
 */
export function FlockEmptyState({
  kind,
  title,
  body,
  actionLabel,
  onAction,
}: {
  kind: EmptyStateIllustrationKind;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { palette } = useFlockTheme();

  return (
    <div
      className="rounded-[18px] border px-5 py-6 flex flex-col items-center text-center gap-2.5"
      style={{
        backgroundColor: palette.surfaceWarm,
        borderColor: palette.border,
      }}
    >
      <div
        className="w-16 h-14 rounded-2xl flex items-center justify-center"
        style={{ backgroundColor: palette.surface }}
      >
        <EmptyIllustrationSvg kind={kind} />
      </div>
      <div className="text-[15px] font-bold tracking-tight" style={{ color: palette.text }}>
        {title}
      </div>
      <p
        className="text-xs leading-relaxed max-w-sm text-pretty"
        style={{ color: palette.textSecondary }}
      >
        {body}
      </p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-1 inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer active:scale-[0.98] transition-transform"
          style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
        >
          <Plus size={14} />
          <span>{actionLabel}</span>
        </button>
      ) : null}
    </div>
  );
}
