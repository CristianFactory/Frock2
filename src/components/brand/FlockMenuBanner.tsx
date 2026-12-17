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

const BANNER_STYLES: Record<FlockMenuBannerVariant, BannerPaletteStyle> = {
  inicio: {
    bg: "#F6F7F1",
    border: "#BFD4C7",
    titleColor: "#1B4D3E",
    subtitleColor: "#2E3E37",
    imageSrc: inicioArt,
    shadow: "0 4px 16px rgba(27, 77, 62, 0.08)",
  },
  gallinas: {
    bg: "#1F4E3A",
    border: "#184130",
    titleColor: "#FAF8F4",
    subtitleColor: "#DCEAE2",
    imageSrc: gallinasArt,
    shadow: "0 6px 18px rgba(20, 58, 43, 0.22)",
  },
  produccion: {
    bg: "#F9F5EC",
    border: "#1B4D3E",
    titleColor: "#1B4D3E",
    subtitleColor: "#2E3E37",
    imageSrc: produccionArt,
    shadow: "0 4px 14px rgba(27, 77, 62, 0.08)",
  },
  economia: {
    bg: "#1F4E3A",
    border: "#184130",
    titleColor: "#FAF8F4",
    subtitleColor: "#E4C47A",
    imageSrc: economiaArt,
    shadow: "0 6px 18px rgba(20, 58, 43, 0.22)",
  },
  coleccion: {
    bg: "#F6E6D7",
    border: "#D4A78B",
    titleColor: "#1B4D3E",
    subtitleColor: "#333C38",
    imageSrc: coleccionArt,
    shadow: "0 4px 14px rgba(176, 126, 94, 0.14)",
  },
  modulos: {
    bg: "#E1EDE3",
    border: "#9EBFAB",
    titleColor: "#1B4D3E",
    subtitleColor: "#2D3D36",
    imageSrc: modulosArt,
    shadow: "0 4px 14px rgba(27, 77, 62, 0.10)",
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
