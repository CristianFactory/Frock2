import { FlaskConical } from "lucide-react";
import React from "react";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { Badge } from "./Badge";

interface DemoBannerProps {
  badgeLabel: string;
  title: string;
  body: string;
  actionLabel: string;
  onAction: () => void;
}

export function DemoBanner({
  badgeLabel,
  title,
  body,
  actionLabel,
  onAction,
}: DemoBannerProps) {
  const { palette } = useFlockTheme();

  return (
    <div
      className="rounded-2xl border p-3.5 flex flex-col gap-2"
      style={{
        backgroundColor: palette.warningSoft,
        borderColor: palette.warning,
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <FlaskConical size={16} color={palette.warning} className="shrink-0" />
          <span className="text-sm font-bold truncate" style={{ color: palette.text }}>
            {title}
          </span>
        </div>
        <Badge label={badgeLabel} tone="warning" />
      </div>
      <p className="text-[13px] leading-[18px]" style={{ color: palette.textSecondary }}>
        {body}
      </p>
      <button
        type="button"
        onClick={onAction}
        className="self-start px-3 py-1 rounded-full border text-xs font-bold cursor-pointer hover:opacity-85 transition-opacity"
        style={{
          backgroundColor: palette.surface,
          borderColor: palette.border,
          color: palette.primary,
        }}
      >
        {actionLabel}
      </button>
    </div>
  );
}
