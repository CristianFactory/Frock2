import type { SupportedLocale } from "../models";

export interface AvailableEggsBreakdown {
  units: number;
  fullDozens: number;
  remainderUnits: number;
  decimalDozens: number;
  bannerTitle: string;
  unitsLabel: string;
  dozensLabel: string;
  todayLabel: string;
  goTodayLabel: string;
}

const BANNER_TITLES: Record<SupportedLocale, string> = {
  es: "Huevos disponibles",
  en: "Available eggs",
  fr: "Œufs disponibles",
  eu: "Arrautza erabilgarriak",
  pt: "Ovos disponíveis",
};

const TODAY_LABELS: Record<SupportedLocale, string> = {
  es: "Hoy",
  en: "Today",
  fr: "Aujourd'hui",
  eu: "Gaur",
  pt: "Hoje",
};

const GO_TODAY_LABELS: Record<SupportedLocale, string> = {
  es: "Ir a hoy",
  en: "Go to today",
  fr: "Aller à aujourd'hui",
  eu: "Joan gaurkora",
  pt: "Ir para hoje",
};

function formatUnitsLabel(units: number, locale: SupportedLocale): string {
  switch (locale) {
    case "en":
      return `${units} ${units === 1 ? "unit" : "units"}`;
    case "fr":
      return `${units} ${units === 1 ? "unité" : "unités"}`;
    case "eu":
      return `${units} unitate`;
    case "pt":
      return `${units} ${units === 1 ? "unidade" : "unidades"}`;
    case "es":
    default:
      return `${units} ${units === 1 ? "unidad" : "unidades"}`;
  }
}

function formatDozensLabel(
  units: number,
  fullDozens: number,
  remainder: number,
  locale: SupportedLocale
): string {
  switch (locale) {
    case "en": {
      if (units === 0) return "0 dozens";
      const eggWord = remainder === 1 ? "egg" : "eggs";
      if (fullDozens === 0) return `0 dozens · ${remainder} ${eggWord}`;
      const dozWord = fullDozens === 1 ? "dozen" : "dozens";
      if (remainder === 0) return `${fullDozens} ${dozWord}`;
      return `${fullDozens} ${dozWord} & ${remainder} ${eggWord}`;
    }
    case "fr": {
      if (units === 0) return "0 douzaine";
      const eggWord = remainder === 1 ? "œuf" : "œufs";
      if (fullDozens === 0) return `0 douzaine · ${remainder} ${eggWord}`;
      const dozWord = fullDozens === 1 ? "douzaine" : "douzaines";
      if (remainder === 0) return `${fullDozens} ${dozWord}`;
      return `${fullDozens} ${dozWord} et ${remainder} ${eggWord}`;
    }
    case "eu": {
      if (units === 0) return "0 dozena";
      if (fullDozens === 0) return `0 dozena · ${remainder} arrautza`;
      if (remainder === 0) return `${fullDozens} dozena`;
      return `${fullDozens} dozena eta ${remainder} arrautza`;
    }
    case "pt": {
      if (units === 0) return "0 dúzias";
      const eggWord = remainder === 1 ? "ovo" : "ovos";
      if (fullDozens === 0) return `0 dúzias · ${remainder} ${eggWord}`;
      const dozWord = fullDozens === 1 ? "dúzia" : "dúzias";
      if (remainder === 0) return `${fullDozens} ${dozWord}`;
      return `${fullDozens} ${dozWord} e ${remainder} ${eggWord}`;
    }
    case "es":
    default: {
      if (units === 0) return "0 docenas";
      const eggWord = remainder === 1 ? "huevo" : "huevos";
      if (fullDozens === 0) return `0 docenas · ${remainder} ${eggWord}`;
      const dozWord = fullDozens === 1 ? "docena" : "docenas";
      if (remainder === 0) return `${fullDozens} ${dozWord}`;
      return `${fullDozens} ${dozWord} y ${remainder} ${eggWord}`;
    }
  }
}

export function formatAvailableEggsBreakdown(
  availableEggs: number,
  locale: SupportedLocale
): AvailableEggsBreakdown {
  const safeUnits = Number.isFinite(availableEggs)
    ? Math.max(0, Math.floor(availableEggs))
    : 0;
  const fullDozens = Math.floor(safeUnits / 12);
  const remainderUnits = safeUnits % 12;
  const decimalDozens = Math.round((safeUnits / 12) * 10) / 10;

  return {
    units: safeUnits,
    fullDozens,
    remainderUnits,
    decimalDozens,
    bannerTitle: BANNER_TITLES[locale] ?? BANNER_TITLES.es,
    unitsLabel: formatUnitsLabel(safeUnits, locale),
    dozensLabel: formatDozensLabel(safeUnits, fullDozens, remainderUnits, locale),
    todayLabel: TODAY_LABELS[locale] ?? TODAY_LABELS.es,
    goTodayLabel: GO_TODAY_LABELS[locale] ?? GO_TODAY_LABELS.es,
  };
}
