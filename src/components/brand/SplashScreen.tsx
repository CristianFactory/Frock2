import React from "react";
import type { SupportedLocale } from "../../core/models";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FlockOfficialMark, FlockSplashLandscape } from "./FlockArtwork";

const SPLASH_COPY: Record<SupportedLocale, { tagline: string; loading: string }> = {
  es: { tagline: "Tu granja en el móvil", loading: "Cargando..." },
  fr: { tagline: "Votre ferme sur mobile", loading: "Chargement..." },
  en: { tagline: "Your farm in your pocket", loading: "Loading..." },
  eu: { tagline: "Zure baserria mugikorrean", loading: "Kargatzen..." },
  pt: { tagline: "A sua quinta no telemóvel", loading: "A carregar..." },
};

export function SplashScreen({ locale = "es" }: { locale?: SupportedLocale }) {
  const { palette, resolvedScheme } = useFlockTheme();
  const copy = SPLASH_COPY[locale] ?? SPLASH_COPY.es;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden"
      style={{
        backgroundColor: palette.background,
        color: palette.text,
      }}
    >
      {/* Top Safe-Area + Centered Official Concepto 04 Brand Lockup */}
      <div className="pt-safe flex-1 flex flex-col items-center justify-center px-6 pt-10 pb-4 text-center">
        <div className="flex flex-col items-center animate-flock-rise">
          <FlockOfficialMark
            size={126}
            variant="standalone"
            tone="auto"
            className="mb-1.5"
          />
          <h1
            className="font-brand text-4xl sm:text-5xl font-bold tracking-[0.06em] leading-none"
            style={{ color: resolvedScheme === "dark" ? "#FAF8F4" : "#1B4D3E" }}
          >
            OILOAK
          </h1>
          <p
            className="mt-2.5 text-base sm:text-lg font-semibold tracking-tight"
            style={{ color: palette.textSecondary }}
          >
            {copy.tagline}
          </p>
        </div>
      </div>

      {/* Bottom Illustrated Rural Landscape + Subtle Loader */}
      <div className="relative w-full h-[45vh] min-h-[245px] max-h-[415px] shrink-0">
        <FlockSplashLandscape />
        <div className="absolute inset-x-0 bottom-5 pb-safe flex flex-col items-center gap-2 pointer-events-none">
          <span
            className="text-xs font-semibold tracking-wide px-3.5 py-1 rounded-full backdrop-blur-sm"
            style={{
              color: "#FAF8F4",
              backgroundColor: "rgba(27, 77, 62, 0.52)",
            }}
          >
            {copy.loading}
          </span>
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="w-1.5 h-1.5 rounded-full bg-white/80 animate-pulse" />
            <span
              className="w-1.5 h-1.5 rounded-full bg-white/80 animate-pulse"
              style={{ animationDelay: "180ms" }}
            />
            <span
              className="w-1.5 h-1.5 rounded-full bg-white/80 animate-pulse"
              style={{ animationDelay: "360ms" }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
