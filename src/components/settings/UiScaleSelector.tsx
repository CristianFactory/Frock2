import { Check } from "lucide-react";
import React from "react";
import { UI_SCALE_OPTIONS, type UiScalePreference } from "../../core/models";
import { useFlockTheme } from "../../theme/ThemeProvider";

interface UiScaleSelectorProps {
  value: UiScalePreference;
  onChange: (next: UiScalePreference) => void;
  defaultLabel: string;
  activeLabel: string;
}

const PREVIEW_SAMPLE_SIZE_REM: Record<UiScalePreference, string> = {
  S: "1rem",
  M: "1.1rem",
  L: "1.2rem",
  XL: "1.35rem",
};

export function UiScaleSelector({
  value,
  onChange,
  defaultLabel,
  activeLabel,
}: UiScaleSelectorProps) {
  const { palette } = useFlockTheme();

  return (
    <div
      role="radiogroup"
      aria-label="UI scale"
      className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
    >
      {UI_SCALE_OPTIONS.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            data-testid={`ui-scale-option-${opt.value}`}
            onClick={() => onChange(opt.value)}
            className="relative flex flex-col items-center justify-between gap-1.5 rounded-2xl border p-3 min-h-[94px] text-center cursor-pointer transition-colors"
            style={{
              backgroundColor: selected ? palette.primarySoft : palette.surfaceMuted,
              borderColor: selected ? palette.primary : palette.border,
              boxShadow: selected ? `inset 0 0 0 1px ${palette.primary}` : undefined,
              color: palette.text,
            }}
          >
            {selected ? (
              <span
                className="absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: palette.primary,
                  color: palette.onPrimary,
                }}
                aria-hidden="true"
              >
                <Check size={12} strokeWidth={3} />
              </span>
            ) : null}

            <span
              className="font-brand font-bold leading-none mt-1 select-none"
              style={{
                fontSize: PREVIEW_SAMPLE_SIZE_REM[opt.value],
                color: selected ? palette.primary : palette.textSecondary,
              }}
              aria-hidden="true"
            >
              Aa
            </span>

            <div className="flex flex-col items-center gap-0.5 min-w-0 w-full">
              <span
                className="text-sm font-extrabold leading-tight tabular-nums"
                style={{ color: selected ? palette.primary : palette.text }}
              >
                {opt.value}
              </span>
              <span
                className="text-xs font-semibold leading-tight tabular-nums"
                style={{ color: palette.textSecondary }}
              >
                {opt.percent} %
              </span>
              <span
                className="text-[10px] font-bold leading-tight mt-0.5"
                style={{
                  color: selected ? palette.primary : palette.textMuted,
                }}
              >
                {selected ? activeLabel : opt.value === "S" ? defaultLabel : "\u00A0"}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
