import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ThemePreference } from "../core/models";
import { DARK_PALETTE, LIGHT_PALETTE, type FlockPalette } from "./tokens";

interface ThemeContextValue {
  palette: FlockPalette;
  resolvedScheme: "light" | "dark";
  preference: ThemePreference;
}

const ThemeContext = createContext<ThemeContextValue>({
  palette: LIGHT_PALETTE,
  resolvedScheme: "light",
  preference: "system",
});

interface ThemeProviderProps {
  preference: ThemePreference;
  children: React.ReactNode;
}

function getSystemScheme(): "light" | "dark" {
  if (typeof window === "undefined" || !window.matchMedia) {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function FlockThemeProvider({ preference, children }: ThemeProviderProps) {
  const [systemScheme, setSystemScheme] = useState<"light" | "dark">(getSystemScheme);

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

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedScheme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    document.body.style.backgroundColor = palette.background;
    document.body.style.color = palette.text;
  }, [resolvedScheme, palette.background, palette.text]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      palette,
      resolvedScheme,
      preference,
    }),
    [palette, resolvedScheme, preference]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useFlockTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
