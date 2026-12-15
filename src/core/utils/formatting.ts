import type { CurrencyCode, SupportedLocale } from "../models";

const LOCALE_MAP: Record<SupportedLocale, string> = {
  es: "es-ES",
  fr: "fr-FR",
  en: "en-IE",
  eu: "eu-ES",
  pt: "pt-PT",
};

export function formatCents(
  cents: number,
  locale: SupportedLocale = "es",
  currency: CurrencyCode = "EUR"
): string {
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat(LOCALE_MAP[locale], {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2).replace(".", ",")} ${currency}`;
  }
}

export function formatDateShort(isoDate: string, locale: SupportedLocale = "es"): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  try {
    return new Intl.DateTimeFormat(LOCALE_MAP[locale], {
      day: "2-digit",
      month: "short",
    }).format(parsed);
  } catch {
    return isoDate;
  }
}
