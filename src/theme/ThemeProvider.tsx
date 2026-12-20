import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  normalizeUiScalePreference,
  type ThemePreference,
  type UiScalePreference,
} from "../core/models";
import { DARK_PALETTE, LIGHT_PALETTE, type FlockPalette } from "./tokens";

interface ThemeContextValue {
  palette: FlockPalette;
  resolvedScheme: "light" | "dark";
  preference: ThemePreference;
  uiScale: UiScalePreference;
}

const ThemeContext = createContext<ThemeContextValue>({
  palette: LIGHT_PALETTE,
  resolvedScheme: "light",
  preference: "system",
  uiScale: "S",
});

interface ThemeProviderProps {
  preference: ThemePreference;
  uiScale?: UiScalePreference;
  children: React.ReactNode;
}

function getSystemScheme(): "light" | "dark" {
  if (typeof window === "undefined" || !window.matchMedia) {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function FlockThemeProvider({
  preference,
  uiScale = "S",
  children,
}: ThemeProviderProps) {
  const [systemScheme, setSystemScheme] = useState<"light" | "dark">(getSystemScheme);
  const resolvedUiScale = normalizeUiScalePreference(uiScale);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (e: MediaQueryListEvent) => {
      setSystemScheme(e.matches ? "dark" : "light");
    };
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  const resolvedScheme: "light" | "dark" =
    preference === "system" ? systemScheme : preference;

  const palette = resolvedScheme === "dark" ? DARK_PALETTE : LIGHT_PALETTE;

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.uiScale = resolvedUiScale;
    if (resolvedScheme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    document.body.style.backgroundColor = palette.background;
    document.body.style.color = palette.text;
  }, [resolvedScheme, resolvedUiScale, palette.background, palette.text]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      palette,
      resolvedScheme,
      preference,
      uiScale: resolvedUiScale,
    }),
    [palette, resolvedScheme, preference, resolvedUiScale]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useFlockTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
