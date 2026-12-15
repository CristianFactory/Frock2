export interface FlockPalette {
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  surfaceWarm: string;
  border: string;
  borderStrong: string;
  primary: string;
  primaryMid: string;
  primaryDeep: string;
  primarySoft: string;
  accent: string;
  accentSoft: string;
  headerBg: string;
  headerText: string;
  heroCardBg: string;
  heroCardText: string;
  crestBg: string;
  crestBorder: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  onPrimary: string;
  gold: string;
  goldSoft: string;
  barStart: string;
  barEnd: string;
  cardShadow: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
}

export const LIGHT_PALETTE: FlockPalette = {
  background: "#FAF8F4",
  surface: "#FFFFFF",
  surfaceElevated: "#FFFFFF",
  surfaceMuted: "#F2EFE7",
  surfaceWarm: "#F7F3EA",
  border: "#E5DFD3",
  borderStrong: "#D6CEBF",
  primary: "#1B4D3E",
  primaryMid: "#287A59",
  primaryDeep: "#143B2F",
  primarySoft: "#E8F2EC",
  accent: "#42B883",
  accentSoft: "#E6F4ED",
  headerBg: "#1B4D3E",
  headerText: "#FAF8F4",
  heroCardBg: "#1B4D3E",
  heroCardText: "#FAF8F4",
  crestBg: "#F4EFE4",
  crestBorder: "#C8DEC9",
  text: "#22332B",
  textSecondary: "#4B5D54",
  textMuted: "#73857C",
  onPrimary: "#FAF8F4",
  gold: "#D98E1F",
  goldSoft: "#FCF1DB",
  barStart: "#8FD06B",
  barEnd: "#42B883",
  cardShadow: "0 2px 10px rgba(27, 77, 62, 0.045)",
  warning: "#C97D12",
  warningSoft: "#FDF2DC",
  danger: "#C64236",
  dangerSoft: "#FCECEB",
  success: "#267856",
  successSoft: "#E6F4ED",
};

export const DARK_PALETTE: FlockPalette = {
  background: "#0E1814",
  surface: "#16261F",
  surfaceElevated: "#1C3028",
  surfaceMuted: "#1C2F27",
  surfaceWarm: "#192A23",
  border: "#263F35",
  borderStrong: "#315144",
  primary: "#42B883",
  primaryMid: "#39A674",
  primaryDeep: "#153D30",
  primarySoft: "#1A352A",
  accent: "#42B883",
  accentSoft: "#1A352A",
  headerBg: "#122A21",
  headerText: "#F4F6F1",
  heroCardBg: "#153B2E",
  heroCardText: "#FAF8F4",
  crestBg: "#1D382D",
  crestBorder: "#2E5A47",
  text: "#F3F1EA",
  textSecondary: "#C1CEC8",
  textMuted: "#879B92",
  onPrimary: "#0A1812",
  gold: "#F1AE3D",
  goldSoft: "#322713",
  barStart: "#6ECF78",
  barEnd: "#3E9B63",
  cardShadow: "0 4px 14px rgba(0, 0, 0, 0.28)",
  warning: "#E6A93C",
  warningSoft: "#332712",
  danger: "#EC6E62",
  dangerSoft: "#381B18",
  success: "#42B883",
  successSoft: "#1A352A",
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 999,
} as const;
