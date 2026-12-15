import React, { createContext, useContext, useMemo } from "react";
import type { SupportedLocale } from "../core/models";
import { en } from "./locales/en";
import { es } from "./locales/es";
import { eu } from "./locales/eu";
import { fr } from "./locales/fr";
import { pt } from "./locales/pt";
import type { TranslationDictionary } from "./types";

const DICTIONARIES: Record<SupportedLocale, TranslationDictionary> = {
  es,
  fr,
  en,
  eu,
  pt,
};

export const SUPPORTED_LANGUAGES: { code: SupportedLocale; nativeName: string }[] = [
  { code: "es", nativeName: "Español" },
  { code: "fr", nativeName: "Français" },
  { code: "en", nativeName: "English" },
  { code: "eu", nativeName: "Euskara" },
  { code: "pt", nativeName: "Português" },
];

interface I18nContextValue {
  locale: SupportedLocale;
  t: TranslationDictionary;
}

const I18nContext = createContext<I18nContextValue>({
  locale: "es",
  t: es,
});

interface I18nProviderProps {
  locale: SupportedLocale;
  children: React.ReactNode;
}

export function I18nProvider({ locale, children }: I18nProviderProps) {
  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      t: DICTIONARIES[locale] ?? es,
    }),
    [locale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useTranslation(): I18nContextValue {
  return useContext(I18nContext);
}
