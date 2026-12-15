import React from "react";
import { useFlockTheme } from "../../theme/ThemeProvider";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "muted" | "accent" | "hero" | "warm";
  children: React.ReactNode;
}

export function Card({
  variant = "default",
  children,
  className = "",
  style,
  ...rest
}: CardProps) {
  const { palette, resolvedScheme } = useFlockTheme();

  const bg =
    variant === "muted"
      ? palette.surfaceMuted
      : variant === "warm"
        ? palette.surfaceWarm
        : variant === "accent"
          ? palette.primarySoft
          : variant === "hero"
            ? palette.heroCardBg
            : palette.surface;

  const borderColor =
    variant === "hero"
      ? "transparent"
      : variant === "accent"
        ? resolvedScheme === "dark"
          ? "#25493A"
          : "#CCE3D0"
        : palette.border;

  const boxShadow =
    variant === "default" || variant === "hero" ? palette.cardShadow : undefined;

  return (
    <div
      className={`rounded-[20px] border p-4 transition-colors ${className}`}
      style={{
        backgroundColor: bg,
        borderColor,
        boxShadow,
        color: variant === "hero" ? palette.heroCardText : undefined,
        ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  );
}
