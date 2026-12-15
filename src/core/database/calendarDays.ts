import type { SupportedLocale } from "../models";
import { localIsoDateOffset } from "./eggRepository";

export interface ConsecutiveCalendarDay {
  iso: string;
  year: number;
  monthIndex: number;
  dayNumber: number;
  weekdayIndex: number; // 0 = Sunday .. 6 = Saturday
  weekdayShort: string;
  weekdayLong: string;
  fullLabel: string; // e.g. "Lunes 1"
  isToday: boolean;
  isYesterday: boolean;
  isFuture: boolean;
}

const INTL_LOCALE_MAP: Record<SupportedLocale, string> = {
  es: "es-ES",
  fr: "fr-FR",
  en: "en-US",
  eu: "eu-ES",
  pt: "pt-PT",
};

const WEEKDAY_LONG_BY_LOCALE: Record<SupportedLocale, readonly string[]> = {
  es: ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  fr: ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"],
  eu: ["Igandea", "Astelehena", "Asteartea", "Asteazkena", "Osteguna", "Ostirala", "Larunbata"],
  pt: ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"],
};

const WEEKDAY_SHORT_BY_LOCALE: Record<SupportedLocale, readonly string[]> = {
  es: ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  fr: ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"],
  eu: ["Ig", "Al", "Ar", "Az", "Og", "Or", "Lr"],
  pt: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
};

function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatIsoDate(year: number, monthIndex: number, day: number): string {
  const d = new Date(year, monthIndex, day);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

export function parseIsoDateParts(
  isoDate: string
): { year: number; monthIndex: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  if (!Number.isFinite(year) || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const d = new Date(year, month - 1, day);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return { year, monthIndex: month - 1, day };
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function shiftYearMonth(
  year: number,
  monthIndex: number,
  deltaMonths: number
): { year: number; monthIndex: number } {
  const d = new Date(year, monthIndex + deltaMonths, 1);
  return {
    year: d.getFullYear(),
    monthIndex: d.getMonth(),
  };
}

export function formatMonthYearTitle(
  year: number,
  monthIndex: number,
  locale: SupportedLocale
): string {
  const d = new Date(year, monthIndex, 1);
  try {
    const raw = new Intl.DateTimeFormat(INTL_LOCALE_MAP[locale] ?? "es-ES", {
      month: "long",
      year: "numeric",
    }).format(d);
    return capitalize(raw);
  } catch {
    return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
  }
}

export function formatConsecutiveDayLabel(
  isoDate: string,
  locale: SupportedLocale
): string {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return isoDate;
  const d = new Date(parts.year, parts.monthIndex, parts.day);
  const weekdayLong = WEEKDAY_LONG_BY_LOCALE[locale]?.[d.getDay()] ?? "";
  return weekdayLong ? `${weekdayLong} ${parts.day}` : String(parts.day);
}

export function buildConsecutiveMonthDays(params: {
  year: number;
  monthIndex: number;
  locale: SupportedLocale;
  todayIso?: string;
  maxIsoDate?: string;
}): ConsecutiveCalendarDay[] {
  const { year, monthIndex, locale } = params;
  const todayIso = params.todayIso ?? localIsoDateOffset(0);
  const todayParts = parseIsoDateParts(todayIso);
  const yesterdayIso = todayParts
    ? formatIsoDate(todayParts.year, todayParts.monthIndex, todayParts.day - 1)
    : localIsoDateOffset(-1);
  const maxIsoDate = params.maxIsoDate;

  const daysInMonth = getDaysInMonth(year, monthIndex);
  const weekdaysLong = WEEKDAY_LONG_BY_LOCALE[locale] ?? WEEKDAY_LONG_BY_LOCALE.es;
  const weekdaysShort = WEEKDAY_SHORT_BY_LOCALE[locale] ?? WEEKDAY_SHORT_BY_LOCALE.es;

  const days: ConsecutiveCalendarDay[] = [];
  for (let dayNumber = 1; dayNumber <= daysInMonth; dayNumber++) {
    const localDate = new Date(year, monthIndex, dayNumber);
    const weekdayIndex = localDate.getDay();
    const iso = formatIsoDate(year, monthIndex, dayNumber);
    const weekdayLong = weekdaysLong[weekdayIndex] ?? "";
    const weekdayShort = weekdaysShort[weekdayIndex] ?? "";

    days.push({
      iso,
      year,
      monthIndex,
      dayNumber,
      weekdayIndex,
      weekdayShort,
      weekdayLong,
      fullLabel: weekdayLong ? `${weekdayLong} ${dayNumber}` : String(dayNumber),
      isToday: iso === todayIso,
      isYesterday: iso === yesterdayIso,
      isFuture: Boolean(maxIsoDate && iso > maxIsoDate),
    });
  }

  return days;
}

const WEEKDAY_SINGLE_ES = ["D", "L", "M", "X", "J", "V", "S"];

export function formatWeekdaySingleChar(
  isoDate: string,
  locale: SupportedLocale
): string {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return isoDate.slice(8, 10);
  const d = new Date(parts.year, parts.monthIndex, parts.day, 12, 0, 0, 0);
  if (locale === "es") {
    return WEEKDAY_SINGLE_ES[d.getDay()] ?? String(parts.day);
  }
  try {
    return new Intl.DateTimeFormat(INTL_LOCALE_MAP[locale] ?? "es-ES", {
      weekday: "narrow",
    })
      .format(d)
      .toUpperCase();
  } catch {
    return String(parts.day);
  }
}

export function formatCalendarWeekRangeLabel(
  weekStartIso: string,
  weekEndIso: string,
  locale: SupportedLocale
): string {
  const start = parseIsoDateParts(weekStartIso);
  const end = parseIsoDateParts(weekEndIso);
  if (!start || !end) return `${weekStartIso} – ${weekEndIso}`;

  const d1 = new Date(start.year, start.monthIndex, start.day, 12, 0, 0, 0);
  const d2 = new Date(end.year, end.monthIndex, end.day, 12, 0, 0, 0);
  const intl = INTL_LOCALE_MAP[locale] ?? "es-ES";
  try {
    const m1 = new Intl.DateTimeFormat(intl, { month: "short" }).format(d1);
    const m2 = new Intl.DateTimeFormat(intl, { month: "short" }).format(d2);
    if (start.monthIndex === end.monthIndex && start.year === end.year) {
      return `${start.day} – ${end.day} ${m2}`;
    }
    return `${start.day} ${m1} – ${end.day} ${m2}`;
  } catch {
    return `${weekStartIso} – ${weekEndIso}`;
  }
}
