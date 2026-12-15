import React from "react";
import { useFlockTheme } from "../../theme/ThemeProvider";

export type BadgeTone = "neutral" | "primary" | "accent" | "warning" | "danger" | "success";

interface BadgeProps {
  label: string;
  tone?: BadgeTone;
}

export function Badge({ label, tone = "neutral" }: BadgeProps) {
  const { palette } = useFlockTheme();

  const colors: Record<BadgeTone, { bg: string; text: string }> = {
    neutral: { bg: palette.surfaceMuted, text: palette.textSecondary },
    primary: { bg: palette.primarySoft, text: palette.primary },
    accent: { bg: palette.accentSoft, text: palette.accent },
    warning: { bg: palette.warningSoft, text: palette.warning },
    danger: { bg: palette.dangerSoft, text: palette.danger },
    success: { bg: palette.successSoft, text: palette.success },
  };

  const c = colors[tone];

  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-tight whitespace-nowrap"
      style={{ backgroundColor: c.bg, color: c.text }}
    >
      {label}
    </span>
  );
}
