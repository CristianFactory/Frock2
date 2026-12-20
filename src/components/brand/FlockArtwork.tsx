import React from "react";
import { useFlockTheme } from "../../theme/ThemeProvider";

export type FlockMarkVariant = "standalone" | "appIcon";
export type FlockMarkTone = "auto" | "light" | "dark" | "monochromeDark" | "monochromeLight";

/**
 * Definitive OILOAK brand isotipo (Concepto 04 · Símbolo Original):
 * - Plump hen silhouette with transparent negative-space egg nestled symmetrically
 *   between two upward-cradling leaves.
 * - Uses compound evenodd paths so cutouts (egg, eye, leaf veins) remain genuinely
 *   transparent across cream, forest-green, and dark surfaces.
 */
export const FLOCK_HEN_PATH =
  "M 46.5 72.5 C 37.5 70.5 29.5 66.5 25.5 59.5 C 22.5 54.2 21.8 49.5 23.6 46.5 C 20.5 44.2 20.2 39.2 23.8 37.2 C 21.6 33.8 23.2 29.5 27.6 31.2 C 32.8 33.2 37.5 44.5 48.2 44.8 C 58.6 45.1 64.5 38.6 66.8 29.6 C 67.4 26.8 65.2 24.0 66.2 21.4 C 67.3 18.6 70.6 18.4 72.1 20.6 C 72.8 17.3 76.6 16.5 78.6 19.6 C 80.2 17.4 83.8 18.2 84.1 21.6 C 86.9 23.1 88.8 26.1 88.7 29.2 L 96.2 32.6 C 93.8 34.4 91.2 35.1 88.8 35.2 C 89.8 37.9 88.4 41.3 85.8 41.7 C 87.6 44.5 89.2 48.2 89.3 52.4 C 89.5 61.8 83.8 69.8 73.5 72.5 C 72.6 61.6 67.4 51.2 60.0 51.2 C 52.6 51.2 47.4 61.6 46.5 72.5 Z M 81.8 28.4 m -2.1 0 a 2.1 2.1 0 1 0 4.2 0 a 2.1 2.1 0 1 0 -4.2 0 Z";

export const FLOCK_LEAF_LEFT_PATH =
  "M 18.2 65.4 C 28.8 68.4 39.2 72.2 46.4 77.6 C 51.4 82.4 55.6 91.6 58.1 104.2 C 35.8 101.2 19.2 86.4 18.2 65.4 Z M 28.2 74.6 C 39.2 80.6 48.2 88.8 54.4 98.4 C 55.0 99.4 56.4 98.7 55.9 97.6 C 49.5 87.6 40.3 79.2 29.1 73.3 C 28.0 72.7 27.2 74.0 28.2 74.6 Z";

export const FLOCK_LEAF_RIGHT_PATH =
  "M 101.8 65.4 C 91.2 68.4 80.8 72.2 73.6 77.6 C 68.6 82.4 64.4 91.6 61.9 104.2 C 84.2 101.2 100.8 86.4 101.8 65.4 Z M 91.8 74.6 C 80.8 80.6 71.8 88.8 65.6 98.4 C 65.0 99.4 63.6 98.7 64.1 97.6 C 70.5 87.6 79.7 79.2 90.9 73.3 C 92.0 72.7 92.8 74.0 91.8 74.6 Z";

export function FlockOfficialMark({
  size = 96,
  variant = "standalone",
  tone = "auto",
  className = "",
}: {
  size?: number;
  variant?: FlockMarkVariant;
  tone?: FlockMarkTone;
  className?: string;
}) {
  const { resolvedScheme } = useFlockTheme();

  const resolvedTone: Exclude<FlockMarkTone, "auto"> =
    tone === "auto" ? (resolvedScheme === "dark" ? "dark" : "light") : tone;

  if (variant === "appIcon") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <rect x="0" y="0" width="120" height="120" rx="28" fill="#1B4D3E" />
        <g transform="translate(12, 12) scale(0.8)">
          <path d={FLOCK_HEN_PATH} fill="#FAF8F4" fillRule="evenodd" />
          <path d={FLOCK_LEAF_LEFT_PATH} fill="#42B883" fillRule="evenodd" />
          <path d={FLOCK_LEAF_RIGHT_PATH} fill="#42B883" fillRule="evenodd" />
        </g>
      </svg>
    );
  }

  let henColor = "#1B4D3E";
  let leafColor = "#42B883";

  if (resolvedTone === "dark") {
    henColor = "#FAF8F4";
    leafColor = "#42B883";
  } else if (resolvedTone === "monochromeDark") {
    henColor = "#1B4D3E";
    leafColor = "#1B4D3E";
  } else if (resolvedTone === "monochromeLight") {
    henColor = "#FAF8F4";
    leafColor = "#FAF8F4";
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="14 14 92 94"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d={FLOCK_HEN_PATH} fill={henColor} fillRule="evenodd" />
      <path d={FLOCK_LEAF_LEFT_PATH} fill={leafColor} fillRule="evenodd" />
      <path d={FLOCK_LEAF_RIGHT_PATH} fill={leafColor} fillRule="evenodd" />
    </svg>
  );
}

export function FlockHenLogo({
  size = 96,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <FlockOfficialMark
      size={size}
      variant="standalone"
      tone="auto"
      className={className}
    />
  );
}


export function FlockSplashLandscape() {
  const { resolvedScheme } = useFlockTheme();
  const isDark = resolvedScheme === "dark";

  const sunOuter = isDark ? "#33543E" : "#F5DF9D";
  const sunInner = isDark ? "#4B7653" : "#F8E9B8";
  const hillFar = isDark ? "#183328" : "#D6E8BE";
  const hillMid = isDark ? "#1C3F30" : "#B5D687";
  const hillNear = isDark ? "#204A38" : "#7BB54B";
  const meadowFront = isDark ? "#143526" : "#5B9E3B";
  const treeDark = isDark ? "#183F2D" : "#3E7D44";
  const treeMid = isDark ? "#23573D" : "#5DA14E";
  const treeLight = isDark ? "#2C6A4A" : "#80BD59";
  const coopWood = isDark ? "#5F432C" : "#9E6D43";
  const coopWoodDark = isDark ? "#432E1E" : "#754C29";
  const coopRoof = isDark ? "#342419" : "#613C20";
  const fenceColor = isDark ? "#4A3A2C" : "#8F7454";
  const henSilhouette = isDark ? "#0C1D15" : "#184637";

  return (
    <svg
      viewBox="0 0 420 310"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full block"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      {/* Horizon glow */}
      <circle cx="215" cy="148" r="95" fill={sunOuter} opacity="0.55" />
      <circle cx="215" cy="150" r="64" fill={sunInner} opacity="0.85" />

      {/* Far hills */}
      <path
        d="M-10 198C48 162 118 158 178 176C245 196 318 156 430 175V310H-10V198Z"
        fill={hillFar}
      />

      {/* Mid hills */}
      <path
        d="M-10 212C70 182 145 192 222 184C302 176 355 186 430 205V310H-10V212Z"
        fill={hillMid}
      />

      {/* Left forest pine & rounded trees */}
      <g>
        <rect x="34" y="138" width="8" height="48" rx="3" fill={coopWoodDark} />
        <path d="M38 56L10 120H66L38 56Z" fill={treeDark} />
        <path d="M38 82L6 146H70L38 82Z" fill={treeMid} />
        <circle cx="88" cy="146" r="24" fill={treeLight} />
        <circle cx="104" cy="156" r="18" fill={treeMid} />
        <rect x="85" y="160" width="6" height="28" fill={coopWoodDark} />
      </g>

      {/* Right trees */}
      <g>
        <circle cx="382" cy="118" r="36" fill={treeDark} />
        <circle cx="352" cy="134" r="28" fill={treeMid} />
        <circle cx="398" cy="146" r="24" fill={treeLight} />
        <rect x="372" y="142" width="10" height="44" rx="3" fill={coopWoodDark} />
      </g>

      {/* Pasture fence */}
      <g stroke={fenceColor} strokeWidth="3.5" strokeLinecap="round">
        <line x1="12" y1="186" x2="218" y2="186" />
        <line x1="12" y1="198" x2="218" y2="198" />
        <line x1="20" y1="176" x2="20" y2="212" />
        <line x1="56" y1="176" x2="56" y2="212" />
        <line x1="92" y1="176" x2="92" y2="212" />
        <line x1="128" y1="176" x2="128" y2="212" />
        <line x1="164" y1="176" x2="164" y2="212" />
        <line x1="200" y1="176" x2="200" y2="212" />
      </g>

      {/* Elevated wooden chicken coop */}
      <g>
        {/* Stilts */}
        <rect x="242" y="182" width="7" height="32" fill={coopWoodDark} />
        <rect x="330" y="182" width="7" height="32" fill={coopWoodDark} />
        <rect x="268" y="184" width="6" height="26" fill={coopWoodDark} />
        {/* Ramp */}
        <path d="M274 185L255 215H268L285 185H274Z" fill={coopWood} />
        {/* Coop body */}
        <rect x="238" y="138" width="104" height="50" rx="3" fill={coopWood} />
        {/* Side nesting box */}
        <rect x="340" y="156" width="16" height="28" rx="2" fill={coopWoodDark} />
        {/* Pitched roof */}
        <path d="M226 142L290 105L354 142H226Z" fill={coopRoof} />
        {/* Coop door & window */}
        <rect x="266" y="156" width="22" height="32" rx="3" fill={coopWoodDark} />
        <rect x="302" y="152" width="22" height="18" rx="2" fill={isDark ? "#284B3C" : "#FCE6A6"} />
        <line x1="313" y1="152" x2="313" y2="170" stroke={coopWoodDark} strokeWidth="2" />
        <line x1="302" y1="161" x2="324" y2="161" stroke={coopWoodDark} strokeWidth="2" />
      </g>

      {/* Near sloped pasture */}
      <path
        d="M-10 228C88 202 185 210 278 220C342 227 386 218 430 206V310H-10V228Z"
        fill={hillNear}
      />

      {/* Foreground meadow arc */}
      <path
        d="M-10 264C90 236 215 240 325 256C372 263 404 256 430 248V310H-10V264Z"
        fill={meadowFront}
      />

      {/* Grass tufts */}
      <g stroke={isDark ? "#2F6C4C" : "#3E8432"} strokeWidth="2.4" strokeLinecap="round">
        <path d="M28 282L23 271M28 282L29 268M28 282L34 273" />
        <path d="M352 276L347 265M352 276L353 262M352 276L358 267" />
        <path d="M236 284L232 274M236 284L238 271M236 284L243 276" />
      </g>

      {/* Small foraging hen left */}
      <path
        d="M66 254C66 247 72 243 79 244C82 240 87 240 88 244L93 246L88 248C88 253 84 257 78 258V264M73 257V264"
        fill={henSilhouette}
        stroke={henSilhouette}
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Mother hen foreground silhouette */}
      <g transform="translate(115, 198)">
        <path
          d="M58 76C58 76 59 69 60 66C68 63 75 56 79 44C83 34 81 21 75 13C77 9 75 5 72 4C71 1 68 0 65 2C63 0 59 1 58 4C54 4 51 8 52 13C52 19 50 24 44 26C34 29 22 24 14 14C12 16 11 20 13 24C9 24 6 27 7 30C4 32 3 36 7 39C5 42 6 46 11 48C14 58 23 65 35 68L33 76H27C25.5 76 25.5 79 27 79H37C38.5 79 39 77 38.5 76L40 69C44.5 69.5 49 69.5 53.5 69L53 76H48C46.5 76 46.5 79 48 79H59C60.5 79 61 76 59 76H58Z"
          fill={henSilhouette}
        />
        <path d="M77 12L85 14.5L77.5 18Z" fill={henSilhouette} />
      </g>

      {/* Two baby chicks */}
      <g fill={henSilhouette}>
        <circle cx="268" cy="264" r="6.5" />
        <circle cx="274" cy="257" r="4.5" />
        <path d="M278 256L282 257.5L278 259Z" />
        <line x1="266" y1="270" x2="265" y2="276" stroke={henSilhouette} strokeWidth="1.8" />
        <line x1="270" y1="270" x2="271" y2="276" stroke={henSilhouette} strokeWidth="1.8" />

        <circle cx="318" cy="266" r="6" />
        <circle cx="323" cy="259.5" r="4.2" />
        <path d="M327 258.5L331 260L327 261.5Z" />
        <line x1="316" y1="271" x2="315" y2="277" stroke={henSilhouette} strokeWidth="1.8" />
        <line x1="320" y1="271" x2="321" y2="277" stroke={henSilhouette} strokeWidth="1.8" />
      </g>
    </svg>
  );
}

export function GoldenEggVector({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="eggGrad" x1="10" y1="4" x2="28" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F9C97B" />
          <stop offset="100%" stopColor="#DF8D38" />
        </linearGradient>
      </defs>
      <path
        d="M18 3C12 3 7 13.5 7 21.5C7 28.4 11.9 33 18 33C24.1 33 29 28.4 29 21.5C29 13.5 24 3 18 3Z"
        fill="url(#eggGrad)"
      />
      <ellipse
        cx="14"
        cy="13"
        rx="2.3"
        ry="4.2"
        transform="rotate(-18 14 13)"
        fill="#FFF5E0"
        opacity="0.55"
      />
    </svg>
  );
}

export function StackedCoinsVector({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 38 38" fill="none" aria-hidden="true">
      {/* Left tall stack */}
      <ellipse cx="14" cy="28" rx="9" ry="3.5" fill="#C97E12" />
      <rect x="5" y="23" width="18" height="5" fill="#E3971E" />
      <ellipse cx="14" cy="23" rx="9" ry="3.5" fill="#F8C253" />
      <rect x="5" y="18" width="18" height="5" fill="#E3971E" />
      <ellipse cx="14" cy="18" rx="9" ry="3.5" fill="#F8C253" />
      <rect x="5" y="13" width="18" height="5" fill="#E3971E" />
      <ellipse cx="14" cy="13" rx="9" ry="3.5" fill="#FCD374" />
      {/* Right front coin stack */}
      <ellipse cx="25" cy="30" rx="8.5" ry="3.2" fill="#B56E0C" />
      <rect x="16.5" y="25.5" width="17" height="4.5" fill="#DA8D18" />
      <ellipse cx="25" cy="25.5" rx="8.5" ry="3.2" fill="#F5B841" />
      <rect x="16.5" y="21" width="17" height="4.5" fill="#E3971E" />
      <ellipse cx="25" cy="21" rx="8.5" ry="3.2" fill="#FCD374" />
    </svg>
  );
}

export function HenMiniSilhouette({
  size = 28,
  color,
}: {
  size?: number;
  color?: string;
}) {
  const { palette } = useFlockTheme();
  const fill = color ?? palette.primary;
  return (
    <svg width={size} height={size} viewBox="2 1 32 32" fill="none" aria-hidden="true">
      <path
        d="M23.5 29V26.2C26.3 25 28.5 22.4 29.8 18.8C31.2 15.1 30.6 10.6 28.4 7.7C29 6.2 28.5 4.8 27.3 4.3C27.2 3.2 26.2 2.6 25.1 3.3C24.3 2.5 22.9 2.9 22.5 4C21.1 4 20.1 5.2 20.4 7C20.5 9.2 19.8 10.8 18 11.6C14.6 12.8 10.7 10.8 8.2 7.5C7.4 8.2 7.1 9.6 7.8 10.9C6.4 10.9 5.3 11.7 5.7 12.9C4.6 13.4 4.2 14.9 5.6 16C5 16.9 5.3 18.4 6.9 19.1C8 22.5 11.1 25.1 15.1 26.2L14.4 29H12.4C11.7 29 11.7 30.2 12.4 30.2H16.1C16.7 30.2 17 29.3 16.7 28.8L17.2 26.5C18.8 26.7 20.5 26.7 22 26.5L21.8 29H20C19.3 29 19.3 30.2 20 30.2H24.2C24.9 30.2 25.1 29 24.2 29H23.5Z"
        fill={fill}
      />
      <path d="M29 7L32.2 8L29.2 9.4Z" fill={fill} />
    </svg>
  );
}
