import React from "react";
import { useFlockTheme } from "../../theme/ThemeProvider";

interface MetricTileProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  tone?: "default" | "accent" | "warning" | "danger";
  onClick?: () => void;
}

export function MetricTile({
  label,
  value,
  hint,
  icon,
  tone = "default",
  onClick,
}: MetricTileProps) {
  const { palette } = useFlockTheme();

  const valueColor =
    tone === "accent"
      ? palette.primaryMid
      : tone === "warning"
        ? palette.warning
        : tone === "danger"
          ? palette.danger
          : palette.text;

  const Tag = onClick ? "button" : "div";

  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={`flex-1 min-w-[140px] rounded-[18px] border p-3.5 flex flex-col gap-1 text-left transition-transform ${
        onClick ? "cursor-pointer active:scale-[0.98]" : ""
      }`}
      style={{
        backgroundColor: palette.surface,
        borderColor: palette.border,
        boxShadow: palette.cardShadow,
      }}
    >
      <div className="flex items-center justify-between gap-2 w-full">
        <span
          className="text-xs font-semibold truncate"
          style={{ color: palette.textMuted }}
        >
          {label}
        </span>
        {icon}
      </div>
      <div
        className="text-[22px] font-extrabold tracking-tight leading-tight tabular-nums"
        style={{ color: valueColor }}
      >
        {value}
      </div>
      {hint ? (
        <span
          className="text-[11px] font-medium truncate tabular-nums"
          style={{ color: palette.textSecondary }}
        >
          {hint}
        </span>
      ) : null}
    </Tag>
  );
}
