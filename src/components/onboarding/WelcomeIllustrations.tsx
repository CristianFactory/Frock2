import React from "react";
import type { UiScalePreference } from "../../core/models";
import type { WelcomeSlideId } from "../../i18n/onboardingAndWeatherCopy";
import { useFlockTheme } from "../../theme/ThemeProvider";
import {
  FlockOfficialMark,
  FlockSplashLandscape,
  GoldenEggVector,
  HenMiniSilhouette,
  StackedCoinsVector,
} from "../brand/FlockArtwork";

const PREVIEW_SCALE_RATIO: Record<UiScalePreference, number> = {
  S: 1,
  M: 1.08,
  L: 1.15,
  XL: 1.24,
};

export function WelcomeSlideIllustration({
  slideId,
  activeUiScale = "S",
}: {
  slideId: WelcomeSlideId;
  activeUiScale?: UiScalePreference;
}) {
  const { palette, resolvedScheme } = useFlockTheme();
  const isDark = resolvedScheme === "dark";

  if (slideId === "welcome") {
    return (
      <div
        className="relative w-full max-w-[320px] aspect-[4/3] rounded-3xl overflow-hidden border shadow-sm mx-auto"
        style={{
          backgroundColor: isDark ? "#132920" : "#EDF5E4",
          borderColor: palette.border,
        }}
      >
        <FlockSplashLandscape />
        <div
          className="absolute top-3 left-3 w-11 h-11 rounded-2xl flex items-center justify-center shadow-sm border"
          style={{
            backgroundColor: "#FAF8F4",
            borderColor: "rgba(27, 77, 62, 0.14)",
          }}
        >
          <FlockOfficialMark size={30} tone="monochromeDark" />
        </div>
      </div>
    );
  }

  if (slideId === "eggs") {
    return (
      <div
        className="relative w-full max-w-[320px] aspect-[4/3] rounded-3xl overflow-hidden border flex items-center justify-center p-5 mx-auto"
        style={{
          backgroundColor: isDark ? "#132920" : "#F3F8F1",
          borderColor: palette.border,
        }}
      >
        <svg viewBox="0 0 260 190" fill="none" className="w-full h-full" aria-hidden="true">
          <circle cx="130" cy="94" r="76" fill={isDark ? "#1B3B2D" : "#E3F1E5"} />
          {/* Woven Nest Basket */}
          <path
            d="M46 112 C52 152, 208 152, 214 112 Z"
            fill="#C79658"
            stroke="#8B5E2E"
            strokeWidth="3"
          />
          <ellipse cx="130" cy="112" rx="84" ry="18" fill="#DFB273" stroke="#8B5E2E" strokeWidth="3" />
          {/* Hay Strands */}
          <path
            d="M68 110 Q96 98 122 110 Q154 100 190 112"
            stroke="#E9C77B"
            strokeWidth="4"
            strokeLinecap="round"
          />
          {/* Three Eggs in Nest */}
          <path
            d="M92 64 C78 64, 68 86, 68 102 C68 115, 79 122, 92 122 C105 122, 116 115, 116 102 C116 86, 106 64, 92 64 Z"
            fill="#F7D08A"
            stroke="#C98A3A"
            strokeWidth="2.2"
          />
          <path
            d="M166 66 C152 66, 142 87, 142 102 C142 115, 153 122, 166 122 C179 122, 190 115, 190 102 C190 87, 180 66, 166 66 Z"
            fill="#FBE8C8"
            stroke="#C99B63"
            strokeWidth="2.2"
          />
          <path
            d="M130 50 C114 50, 102 75, 102 94 C102 110, 114 119, 130 119 C146 119, 158 110, 158 94 C158 75, 146 50, 130 50 Z"
            fill="#ECA44D"
            stroke="#B66E1D"
            strokeWidth="2.5"
          />
          <ellipse cx="121" cy="72" rx="4" ry="8" transform="rotate(-18 121 72)" fill="#FFF5DF" opacity="0.65" />
          {/* Botanical Badge */}
          <circle cx="204" cy="48" r="20" fill="#1B4D3E" />
          <path
            d="M196 48 L202 54 L214 41"
            stroke="#42B883"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }

  if (slideId === "hens") {
    return (
      <div
        className="relative w-full max-w-[320px] aspect-[4/3] rounded-3xl overflow-hidden border flex items-center justify-center p-5 mx-auto"
        style={{
          backgroundColor: isDark ? "#132920" : "#EDF6EE",
          borderColor: palette.border,
        }}
      >
        <svg viewBox="0 0 260 190" fill="none" className="w-full h-full" aria-hidden="true">
          <circle cx="130" cy="96" r="76" fill={isDark ? "#1D4232" : "#DCEFE2"} />
          {/* Pasture Base */}
          <ellipse cx="130" cy="152" rx="86" ry="15" fill="#42B883" opacity="0.32" />
          {/* Coop House */}
          <rect x="48" y="84" width="90" height="58" rx="6" fill="#9E6D43" />
          <path d="M36 88 L93 48 L150 88 Z" fill="#1B4D3E" />
          <rect x="66" y="104" width="24" height="38" rx="4" fill="#5D3D22" />
          <rect x="102" y="102" width="20" height="18" rx="3" fill="#FCE6A6" />
          {/* Drinker / Water Drop Card */}
          <circle cx="196" cy="58" r="20" fill="#42B883" />
          <path
            d="M196 44 C196 44, 185 56, 185 63 C185 69, 190 73, 196 73 C202 73, 207 69, 207 63 C207 56, 196 44, 196 44 Z"
            fill="#FAF8F4"
          />
          {/* Foreground Hen */}
          <g transform="translate(132, 82) scale(1.75)">
            <HenMiniSilhouette size={38} color="#1B4D3E" />
          </g>
        </svg>
      </div>
    );
  }

  if (slideId === "sales") {
    return (
      <div
        className="relative w-full max-w-[320px] aspect-[4/3] rounded-3xl overflow-hidden border flex items-center justify-center p-5 mx-auto"
        style={{
          backgroundColor: isDark ? "#132920" : "#F6F4EA",
          borderColor: palette.border,
        }}
      >
        <div className="relative flex flex-col items-center justify-center gap-3">
          <div
            className="rounded-2xl border px-5 py-4 shadow-sm flex items-center gap-4"
            style={{ backgroundColor: palette.surface, borderColor: palette.border }}
          >
            <div className="grid grid-cols-3 gap-1.5">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className="w-8 h-9 rounded-lg flex items-center justify-center"
                  style={{ backgroundColor: palette.surfaceMuted }}
                >
                  <GoldenEggVector size={24} />
                </div>
              ))}
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <StackedCoinsVector size={42} />
              <span
                className="text-[11px] font-extrabold px-2 py-0.5 rounded-full"
                style={{ backgroundColor: palette.primarySoft, color: palette.primary }}
              >
                OILOAK
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (slideId === "weather") {
    return (
      <div
        className="relative w-full max-w-[320px] aspect-[4/3] rounded-3xl overflow-hidden border flex items-center justify-center p-5 mx-auto"
        style={{
          backgroundColor: isDark ? "#132920" : "#EAF4F1",
          borderColor: palette.border,
        }}
      >
        <svg viewBox="0 0 260 190" fill="none" className="w-full h-full" aria-hidden="true">
          <circle cx="130" cy="96" r="76" fill={isDark ? "#1D4232" : "#D9EFE8"} />
          {/* Sun */}
          <circle cx="164" cy="70" r="28" fill="#F5B841" />
          <g stroke="#F5B841" strokeWidth="3.5" strokeLinecap="round">
            <line x1="164" y1="28" x2="164" y2="35" />
            <line x1="194" y1="40" x2="189" y2="45" />
            <line x1="206" y1="70" x2="199" y2="70" />
            <line x1="134" y1="40" x2="139" y2="45" />
          </g>
          {/* Soft Cloud */}
          <path
            d="M78 120 H164 C176 120, 185 111, 185 100 C185 89, 177 81, 166 80 C161 63, 145 52, 127 52 C106 52, 90 67, 88 86 C75 88, 66 98, 66 109 C66 115, 71 120, 78 120 Z"
            fill="#FAF8F4"
            stroke="#1B4D3E"
            strokeWidth="2.8"
          />
          {/* Gentle Raindrops */}
          <line x1="94" y1="132" x2="88" y2="148" stroke="#42B883" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="124" y1="132" x2="118" y2="148" stroke="#42B883" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="154" y1="132" x2="148" y2="148" stroke="#42B883" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (slideId === "modules") {
    const tiles = [
      { active: true, accent: "#ECA44D", kind: "egg" as const },
      { active: true, accent: "#1B4D3E", kind: "hen" as const },
      { active: true, accent: "#42B883", kind: "weather" as const },
      { active: false, accent: "#94A3B8", kind: "coins" as const },
    ];
    return (
      <div
        className="relative w-full max-w-[320px] aspect-[4/3] rounded-3xl overflow-hidden border flex flex-col items-center justify-center gap-3 p-4 mx-auto"
        style={{
          backgroundColor: isDark ? "#132920" : "#EDF5EE",
          borderColor: palette.border,
        }}
      >
        <div
          className="w-full max-w-[238px] rounded-2xl border p-3 shadow-sm flex flex-col gap-2"
          style={{
            backgroundColor: palette.surface,
            borderColor: palette.border,
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            {tiles.map((tile, idx) => (
              <div
                key={idx}
                className="rounded-xl border p-2 flex flex-col justify-between gap-2"
                style={{
                  backgroundColor: tile.active
                    ? isDark
                      ? "#1A382B"
                      : "#F4F9F5"
                    : palette.surfaceMuted,
                  borderColor: tile.active
                    ? "rgba(66, 184, 131, 0.45)"
                    : palette.border,
                  opacity: tile.active ? 1 : 0.62,
                }}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: tile.active ? palette.primarySoft : palette.background,
                    }}
                  >
                    {tile.kind === "egg" ? (
                      <GoldenEggVector size={16} />
                    ) : tile.kind === "hen" ? (
                      <HenMiniSilhouette size={16} color={isDark ? "#E7F4ED" : "#1B4D3E"} />
                    ) : tile.kind === "weather" ? (
                      <span
                        className="w-3 h-3 rounded-full block"
                        style={{ backgroundColor: "#F5B841" }}
                      />
                    ) : (
                      <StackedCoinsVector size={16} />
                    )}
                  </span>
                  <span
                    className="w-7 h-4 rounded-full p-0.5 flex items-center"
                    style={{
                      backgroundColor: tile.active ? "#42B883" : palette.border,
                      justifyContent: tile.active ? "flex-end" : "flex-start",
                    }}
                  >
                    <span className="w-3 h-3 rounded-full bg-white shadow-xs block" />
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span
                    className="h-1.5 rounded-full block w-3/4"
                    style={{ backgroundColor: tile.active ? tile.accent : palette.textMuted, opacity: 0.55 }}
                  />
                  <span
                    className="h-1.5 rounded-full block w-1/2"
                    style={{ backgroundColor: palette.border }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div
            className="pt-1.5 border-t flex items-center justify-around"
            style={{ borderColor: palette.border }}
          >
            {[0, 1, 2, 3].map((dot) => (
              <span
                key={dot}
                className="w-5 h-5 rounded-lg flex items-center justify-center"
                style={{
                  backgroundColor: dot === 3 ? palette.primary : palette.surfaceMuted,
                  color: dot === 3 ? "#FAF8F4" : palette.textMuted,
                }}
              >
                {dot === 3 ? (
                  <span className="text-[12px] font-extrabold leading-none">+</span>
                ) : (
                  <span
                    className="w-2 h-2 rounded-full block"
                    style={{ backgroundColor: "currentColor", opacity: 0.45 }}
                  />
                )}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (slideId === "display_size") {
    const ratio = PREVIEW_SCALE_RATIO[activeUiScale] ?? 1;
    return (
      <div
        className="relative w-full max-w-[320px] aspect-[4/3] rounded-3xl overflow-hidden border flex items-center justify-center gap-3 p-4 mx-auto"
        style={{
          backgroundColor: isDark ? "#132920" : "#F3F7F2",
          borderColor: palette.border,
        }}
      >
        <div
          className="w-full max-w-[230px] rounded-[22px] border-2 shadow-sm overflow-hidden flex flex-col"
          style={{
            backgroundColor: palette.surface,
            borderColor: "#1B4D3E",
          }}
        >
          <div
            className="px-3 py-2 flex items-center justify-between"
            style={{ backgroundColor: "#1B4D3E" }}
          >
            <span className="font-brand text-[11px] font-extrabold tracking-[0.06em] text-[#FAF8F4]">
              OILOAK
            </span>
            <span
              className="px-2 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums"
              style={{ backgroundColor: "#42B883", color: "#102A20" }}
            >
              {activeUiScale}
            </span>
          </div>

          <div className="p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="rounded-xl flex items-center justify-center shrink-0 transition-all duration-200"
                  style={{
                    width: `${Math.round(30 * ratio)}px`,
                    height: `${Math.round(30 * ratio)}px`,
                    backgroundColor: palette.primarySoft,
                  }}
                >
                  <GoldenEggVector size={Math.round(18 * ratio)} />
                </span>
                <div className="flex flex-col gap-1">
                  <span
                    className="font-brand font-extrabold leading-none transition-all duration-200"
                    style={{
                      fontSize: `${Math.round(17 * ratio)}px`,
                      color: palette.text,
                    }}
                  >
                    Aa
                  </span>
                  <span
                    className="rounded-full block transition-all duration-200"
                    style={{
                      height: `${Math.round(5 * ratio)}px`,
                      width: `${Math.round(52 * ratio)}px`,
                      backgroundColor: palette.border,
                    }}
                  />
                </div>
              </div>
              <span
                className="rounded-xl flex items-center justify-center font-extrabold shrink-0 transition-all duration-200"
                style={{
                  backgroundColor: palette.primary,
                  color: palette.onPrimary,
                  height: `${Math.round(24 * ratio)}px`,
                  paddingInline: `${Math.round(10 * ratio)}px`,
                  fontSize: `${Math.round(10 * ratio)}px`,
                }}
              >
                +
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <span
                className="rounded-lg block transition-all duration-200"
                style={{
                  height: `${Math.round(18 * ratio)}px`,
                  backgroundColor: isDark ? "#1E3F31" : "#E5F2E8",
                }}
              />
              <span
                className="rounded-lg block transition-all duration-200"
                style={{
                  height: `${Math.round(18 * ratio)}px`,
                  backgroundColor: palette.surfaceMuted,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (slideId === "collection") {
    return (
      <div
        className="relative w-full max-w-[320px] aspect-[4/3] rounded-3xl overflow-hidden border flex items-center justify-center p-4 mx-auto"
        style={{
          backgroundColor: isDark ? "#132920" : "#EEF6EF",
          borderColor: palette.border,
        }}
      >
        <div className="flex items-center justify-center gap-3">
          <div
            className="w-28 h-36 rounded-2xl border-2 p-2.5 flex flex-col justify-between shadow-sm -rotate-6"
            style={{ backgroundColor: "#1B4D3E", borderColor: "#42B883" }}
          >
            <div className="text-[10px] font-extrabold text-[#FAF8F4] opacity-85">OILOAK</div>
            <div className="flex items-center justify-center">
              <FlockOfficialMark size={54} tone="dark" />
            </div>
            <div className="h-2 rounded-full bg-[#42B883]/60 w-3/4 mx-auto" />
          </div>

          <div
            className="w-28 h-36 rounded-2xl border-2 p-2.5 flex flex-col justify-between shadow-md rotate-3"
            style={{ backgroundColor: "#FAF8F4", borderColor: "#D9A441" }}
          >
            <div className="flex items-center justify-between text-[10px] font-extrabold text-[#1B4D3E]">
              <span>50</span>
              <span className="text-[#42B883]">★</span>
            </div>
            <div className="flex items-center justify-center">
              <HenMiniSilhouette size={56} color="#1B4D3E" />
            </div>
            <div className="h-2 rounded-full bg-[#1B4D3E]/25 w-2/3 mx-auto" />
          </div>
        </div>
      </div>
    );
  }

  // start slide
  return (
    <div
      className="relative w-full max-w-[320px] aspect-[4/3] rounded-3xl overflow-hidden border flex flex-col items-center justify-center gap-3 p-5 mx-auto"
      style={{
        backgroundColor: "#1B4D3E",
        borderColor: "#42B883",
      }}
    >
      <div
        className="w-20 h-20 rounded-3xl flex items-center justify-center shadow-md"
        style={{ backgroundColor: "#FAF8F4" }}
      >
        <FlockOfficialMark size={58} tone="light" />
      </div>
      <div className="flex items-center gap-2 text-[#FAF8F4]">
        <span className="font-brand text-2xl font-extrabold tracking-[0.06em]">OILOAK</span>
        <span className="w-2.5 h-2.5 rounded-full bg-[#42B883]" />
      </div>
    </div>
  );
}
