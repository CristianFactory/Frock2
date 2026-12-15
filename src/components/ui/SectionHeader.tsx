import React from "react";
import { useFlockTheme } from "../../theme/ThemeProvider";

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export function SectionHeader({ title, subtitle, action }: SectionHeaderProps) {
  const { palette } = useFlockTheme();

  return (
    <div className="flex items-end justify-between gap-3 px-0.5">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span
            className="w-1 h-4 rounded-full shrink-0"
            style={{ backgroundColor: palette.primaryMid }}
            aria-hidden="true"
          />
          <h2
            className="text-[15px] font-extrabold tracking-tight truncate"
            style={{ color: palette.text }}
          >
            {title}
          </h2>
        </div>
        {subtitle ? (
          <p className="text-[11px] font-medium mt-0.5 pl-3 truncate" style={{ color: palette.textMuted }}>
            {subtitle}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
