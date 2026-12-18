import React from "react";
import coleccionArt from "../../assets/banners/coleccion.jpg";
import economiaArt from "../../assets/banners/economia.jpg";
import gallinasArt from "../../assets/banners/gallinas.jpg";
import inicioArt from "../../assets/banners/inicio.jpg";
import modulosArt from "../../assets/banners/modulos.jpg";
import produccionArt from "../../assets/banners/produccion.jpg";
import type { SupportedLocale } from "../../core/models";
import {
  getMenuBannerCopy,
  type FlockMenuBannerVariant,
} from "../../i18n/menuBannerCopy";

interface BannerPaletteStyle {
  bg: string;
  border: string;
  titleColor: string;
  subtitleColor: string;
  imageSrc: string;
  shadow: string;
}

const UNIFIED_BANNER_PALETTE: Omit<BannerPaletteStyle, "imageSrc"> = {
  bg: "#F9F5EC",
  border: "#D8D0BE",
  titleColor: "#1B4D3E",
  subtitleColor: "#3D4942",
  shadow: "0 4px 14px rgba(27, 77, 62, 0.08)",
};

const BANNER_STYLES: Record<FlockMenuBannerVariant, BannerPaletteStyle> = {
  inicio: {
    ...UNIFIED_BANNER_PALETTE,
    imageSrc: inicioArt,
  },
  gallinas: {
    ...UNIFIED_BANNER_PALETTE,
    imageSrc: gallinasArt,
  },
  produccion: {
    ...UNIFIED_BANNER_PALETTE,
    imageSrc: produccionArt,
  },
  economia: {
    ...UNIFIED_BANNER_PALETTE,
    imageSrc: economiaArt,
  },
  coleccion: {
    ...UNIFIED_BANNER_PALETTE,
    imageSrc: coleccionArt,
  },
  modulos: {
    ...UNIFIED_BANNER_PALETTE,
    imageSrc: modulosArt,
  },
};

export interface FlockMenuBannerProps {
  variant: FlockMenuBannerVariant;
  locale: SupportedLocale;
  titleOverride?: string;
  subtitleOverride?: string;
  eyebrow?: React.ReactNode;
  rightBadge?: React.ReactNode;
  children?: React.ReactNode;
}

export function FlockMenuBanner({
  variant,
  locale,
  titleOverride,
  subtitleOverride,
  eyebrow,
  rightBadge,
  children,
}: FlockMenuBannerProps) {
  const styleCfg = BANNER_STYLES[variant];
  const text = getMenuBannerCopy(locale, variant);
  const title = titleOverride?.trim() || text.title;
  const subtitle = subtitleOverride?.trim() || text.subtitle;

  return (
    <section
      className="relative overflow-hidden rounded-[20px] transition-colors"
      style={{
        backgroundColor: styleCfg.bg,
        border: `1.5px solid ${styleCfg.border}`,
        boxShadow: styleCfg.shadow,
      }}
    >
      {/* Top Illustrated Row */}
      <div
        className={`relative flex items-center justify-between ${
          variant === "inicio"
            ? "min-h-[78px] sm:min-h-[94px]"
            : "min-h-[84px] sm:min-h-[104px]"
        }`}
      >
        {/* Copy Column */}
        <div
          className={`relative z-10 flex-1 min-w-0 px-3.5 py-2.5 sm:px-4.5 sm:py-3 ${
            variant === "inicio"
              ? "pr-[112px] sm:pr-[160px] md:pr-[186px]"
              : "pr-[132px] sm:pr-[200px] md:pr-[236px]"
          }`}
        >
          {eyebrow ? <div className="mb-0.5">{eyebrow}</div> : null}

          <div className="flex items-center gap-2 flex-wrap">
            <h2
              className="text-[15.5px] sm:text-[18.5px] font-extrabold tracking-tight leading-tight text-pretty"
              style={{ color: styleCfg.titleColor }}
            >
              {title}
            </h2>
            {rightBadge}
          </div>

          <p
            className="text-[11px] sm:text-[12.5px] font-medium leading-snug mt-0.5 text-pretty"
            style={{ color: styleCfg.subtitleColor }}
          >
            {subtitle}
          </p>
        </div>

        {/* Right Vignette Illustration seamlessly blended with card surface */}
        <div
          className={`pointer-events-none select-none absolute right-1 top-0 bottom-0 flex items-center justify-end overflow-hidden ${
            variant === "inicio"
              ? "w-[106px] sm:w-[152px] md:w-[178px]"
              : "w-[126px] sm:w-[194px] md:w-[228px]"
          }`}
          aria-hidden="true"
        >
          <img
            src={styleCfg.imageSrc}
            alt=""
            className="w-full h-full object-contain object-right"
          />
          {/* Left feather blend to prevent any crisp seam without touching artwork */}
          <div
            className="absolute inset-y-0 left-0 w-2"
            style={{
              background: `linear-gradient(to right, ${styleCfg.bg} 0%, transparent 100%)`,
            }}
          />
        </div>
      </div>

      {/* Optional Footer Slot (e.g. Collection progress bar & counters) */}
      {children ? (
        <div
          className="relative z-10 px-4 pb-3.5 pt-2.5 sm:px-5 sm:pb-4 border-t"
          style={{ borderColor: `${styleCfg.border}55` }}
        >
          {children}
        </div>
      ) : null}
    </section>
  );
}
