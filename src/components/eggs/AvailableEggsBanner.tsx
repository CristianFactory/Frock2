import { ChevronRight } from "lucide-react";
import React from "react";
import type { SupportedLocale } from "../../core/models";
import { formatAvailableEggsBreakdown } from "../../core/utils/eggFormatting";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { GoldenEggVector } from "../brand/FlockArtwork";

interface AvailableEggsBannerProps {
  availableEggs: number;
  locale: SupportedLocale;
  onPress?: () => void;
  compact?: boolean;
}

export function AvailableEggsBanner({
  availableEggs,
  locale,
  onPress,
  compact = false,
}: AvailableEggsBannerProps) {
  const { palette, resolvedScheme } = useFlockTheme();
  const info = formatAvailableEggsBreakdown(availableEggs, locale);

  const bgColor = resolvedScheme === "dark" ? "#1B3328" : palette.accentSoft;
  const borderColor = resolvedScheme === "dark" ? "#2E5A45" : palette.primaryMid;
  const chipBg = resolvedScheme === "dark" ? "rgba(255,255,255,0.08)" : palette.surface;

  const content = (
    <div
      className={`w-full rounded-2xl border flex items-center justify-between gap-3 ${
        compact ? "px-3.5 py-2.5" : "px-4 py-3"
      }`}
      style={{
        backgroundColor: bgColor,
        borderColor,
      }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`${compact ? "w-9 h-9" : "w-10 h-10"} rounded-xl flex items-center justify-center shrink-0`}
          style={{ backgroundColor: chipBg }}
        >
          <GoldenEggVector size={compact ? 22 : 25} />
        </div>

        <div className="min-w-0">
          <div
            className="text-[11px] font-extrabold uppercase tracking-wide truncate"
            style={{ color: palette.primaryMid }}
          >
            {info.bannerTitle}
          </div>
          <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5 mt-0.5">
            <span
              className={`${compact ? "text-base" : "text-lg"} font-extrabold tabular-nums leading-tight`}
              style={{ color: palette.text }}
            >
              {info.unitsLabel}
            </span>
            <span
              className="text-xs font-bold tabular-nums"
              style={{ color: palette.primary }}
            >
              · {info.dozensLabel}
            </span>
          </div>
        </div>
      </div>

      {onPress ? (
        <ChevronRight size={17} color={palette.primary} className="shrink-0" />
      ) : null}
    </div>
  );

  if (onPress) {
    return (
      <button
        type="button"
        onClick={onPress}
        className="w-full text-left cursor-pointer active:scale-[0.99] transition-transform"
      >
        {content}
      </button>
    );
  }

  return content;
}
