import React from "react";
import { useFlockTheme } from "../../theme/ThemeProvider";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const { palette } = useFlockTheme();

  return (
    <div
      className="flex flex-row rounded-full border p-1 gap-1 overflow-x-auto"
      style={{
        backgroundColor: palette.surface,
        borderColor: palette.border,
        boxShadow: palette.cardShadow,
      }}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className="flex-1 min-w-fit py-2 px-3.5 rounded-full text-[13px] font-bold text-center whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            style={{
              backgroundColor: selected ? palette.primary : "transparent",
              color: selected ? palette.onPrimary : palette.textSecondary,
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
