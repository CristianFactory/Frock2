import {
  Award,
  BarChart2,
  Bell,
  Box,
  Database,
  Heart,
  HelpCircle,
  Info,
  Leaf,
  Settings,
  SlidersHorizontal,
  Sprout,
  X,
} from "lucide-react";
import React, { useState } from "react";
import type { SupportedLocale } from "../../core/models";
import { useAppRouter } from "../../core/navigation/RouterContext";
import { isNativeAndroidRuntime } from "../../core/platform/webStorage";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { useTranslation } from "../../i18n/I18nProvider";
import { getUiCopy } from "../../i18n/uiCopy";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FlockHenLogo } from "../brand/FlockArtwork";
import { FlockLogoSlot } from "../brand/FlockBrandSystem";
import { PWAInstallButton } from "../pwa/PWAInstallUI";
import { ModalSheet } from "../ui/ModalSheet";

interface ModulesDrawerProps {
  open: boolean;
  onClose: () => void;
  onOpenCustomize?: () => void;
}

const DRAWER_COPY: Record<
  SupportedLocale,
  {
    modulesHeading: string;
    healthCare: string;
    feedWater: string;
    inventory: string;
    stats: string;
    reminders: string;
    settings: string;
    backups: string;
    collection: string;
    about: string;
    help: string;
    motto: string;
    aboutText: string;
    helpText: string;
    close: string;
  }
> = {
  es: {
    modulesHeading: "Módulos",
    healthCare: "Salud y cuidados",
    feedWater: "Alimentación y agua",
    inventory: "Inventario",
    stats: "Estadísticas",
    reminders: "Recordatorios",
    settings: "Ajustes",
    backups: "Copias de seguridad",
    collection: "Mi colección",
    about: "Acerca de OILOAK",
    help: "Ayuda",
    motto: "Cuidado natural, vida saludable",
    aboutText:
      "OILOAK es tu herramienta integral y 100% local para gestionar gallineros, producción de huevos, sanidad, alimentación y economía de la granja.",
    helpText:
      "Usa la barra inferior para moverte entre Inicio, Gallinas, Producción, Economía y Módulos. Todas tus anotaciones se guardan localmente y puedes exportar copias JSON o CSV desde Copias de seguridad.",
    close: "Cerrar",
  },
  en: {
    modulesHeading: "Modules",
    healthCare: "Health & Care",
    feedWater: "Feed & Water",
    inventory: "Inventory",
    stats: "Statistics",
    reminders: "Reminders",
    settings: "Settings",
    backups: "Backups",
    collection: "My Collection",
    about: "About OILOAK",
    help: "Help",
    motto: "Natural care, healthy flock",
    aboutText:
      "OILOAK is your offline-first companion to manage coops, egg production, flock health, feed supplies, and farm finances.",
    helpText:
      "Use the bottom bar to switch between Home, Hens, Production, Economy, and Modules. All data stays stored locally and can be backed up to JSON or CSV.",
    close: "Close",
  },
  fr: {
    modulesHeading: "Modules",
    healthCare: "Santé et soins",
    feedWater: "Alimentation et eau",
    inventory: "Inventaire",
    stats: "Statistiques",
    reminders: "Rappels",
    settings: "Paramètres",
    backups: "Sauvegardes",
    collection: "Ma collection",
    about: "À propos d'OILOAK",
    help: "Aide",
    motto: "Soins naturels, vie saine",
    aboutText:
      "OILOAK est votre outil complet et local pour gérer vos poulaillers, la ponte, la santé, l'alimentation et l'économie de votre élevage.",
    helpText:
      "Utilisez la barre inférieure pour naviguer entre Accueil, Poules, Production, Économie et Modules. Vos données restent locales et exportables en JSON ou CSV.",
    close: "Fermer",
  },
  eu: {
    modulesHeading: "Moduluak",
    healthCare: "Osasuna eta zaintza",
    feedWater: "Elikadura eta ura",
    inventory: "Inbentarioa",
    stats: "Estatistikak",
    reminders: "Abisuak",
    settings: "Ezarpenak",
    backups: "Segurtasun kopiak",
    collection: "Nire bilduma",
    about: "OILOAKi buruz",
    help: "Laguntza",
    motto: "Zainketa naturala, bizitza osasuntsua",
    aboutText:
      "OILOAK oilategiak, arrautzen ekoizpena, osasuna, elikadura eta baserriko ekonomia tokian bertan kudeatzeko tresna osoa da.",
    helpText:
      "Erabili beheko barra Hasiera, Oiloak, Ekoizpena, Ekonomia eta Moduluen artean mugitzeko. Datu guztiak tokian gordetzen dira eta JSON edo CSV formatuan esporta daitezke.",
    close: "Itxi",
  },
  pt: {
    modulesHeading: "Módulos",
    healthCare: "Saúde e cuidados",
    feedWater: "Alimentação e água",
    inventory: "Inventário",
    stats: "Estatísticas",
    reminders: "Lembretes",
    settings: "Definições",
    backups: "Cópias de segurança",
    collection: "A minha coleção",
    about: "Sobre o OILOAK",
    help: "Ajuda",
    motto: "Cuidado natural, vida saudável",
    aboutText:
      "OILOAK é a sua ferramenta completa e 100% local para gerir galinheiros, produção de ovos, saúde, alimentação e economia da quinta.",
    helpText:
      "Use a barra inferior para navegar entre Início, Galinhas, Produção, Economia e Módulos. Tudo é guardado localmente e pode exportar cópias JSON ou CSV.",
    close: "Fechar",
  },
};

export function ModulesDrawer({ open, onClose, onOpenCustomize }: ModulesDrawerProps) {
  const { palette } = useFlockTheme();
  const { locale } = useTranslation();
  const { navigate } = useAppRouter();
  const { settings } = useFlockApp();
  const [infoModal, setInfoModal] = useState<"about" | "help" | null>(null);

  const copy = DRAWER_COPY[locale] ?? DRAWER_COPY.es;
  const uiCopy = getUiCopy(locale);
  const brandTagline = settings.brandTagline?.trim() || uiCopy.brand.defaultTagline;

  const go = (dest: string) => {
    onClose();
    navigate(dest);
  };

  const primaryItems = [
    { label: copy.collection, route: "/collection", icon: Award },
    { label: copy.healthCare, route: "/health", icon: Heart },
    { label: copy.feedWater, route: "/feed", icon: Leaf },
    { label: copy.inventory, route: "/eggs?segment=stock", icon: Box },
    { label: copy.stats, route: "/stats", icon: BarChart2 },
    { label: copy.reminders, route: "/reminders", icon: Bell },
    { label: copy.settings, route: "/settings", icon: Settings },
    { label: copy.backups, route: "/settings#backup", icon: Database },
  ];

  return (
    <>
      {open ? (
        <div className="fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px] transition-opacity"
            aria-hidden="true"
          />

          {/* Cream / Dark Drawer Panel */}
          <aside
            className={`relative z-10 w-[84%] max-w-[320px] h-full flex flex-col justify-between pt-safe shadow-2xl overflow-y-auto ${
              isNativeAndroidRuntime() ? "flock-native-bottom-nav" : "pb-safe"
            }`}
            style={{
              backgroundColor: palette.background,
              color: palette.text,
            }}
            aria-label={copy.modulesHeading}
          >
            <div className="p-5 flex flex-col gap-5">
              {/* Top Brand Row */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <FlockLogoSlot size={44} />
                  <div className="min-w-0">
                    <div
                      className="font-brand text-[21px] font-bold tracking-[0.04em] leading-none"
                      style={{ color: palette.primary }}
                    >
                      OILOAK
                    </div>
                    <div className="text-[11px] font-medium mt-1 truncate" style={{ color: palette.textMuted }}>
                      {settings.farmName?.trim() || brandTagline}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={copy.close}
                  className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer hover:opacity-75"
                  style={{ color: palette.textSecondary }}
                >
                  <X size={20} />
                </button>
              </div>

              {/* Primary Modules List */}
              <div className="flex flex-col gap-1">
                <div
                  className="text-xs font-bold px-2 mb-1.5"
                  style={{ color: palette.textMuted }}
                >
                  {copy.modulesHeading}
                </div>
                {onOpenCustomize ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCustomize();
                    }}
                    className="flex items-center gap-3.5 px-2.5 py-2.5 rounded-xl text-left font-semibold text-[15px] cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                    style={{ color: palette.text }}
                  >
                    <SlidersHorizontal size={20} strokeWidth={1.85} color={palette.primaryMid} />
                    <span>{uiCopy.dashboard.customization.customizeButton}</span>
                  </button>
                ) : null}
                {primaryItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.route}
                      type="button"
                      onClick={() => go(item.route)}
                      className="flex items-center gap-3.5 px-2.5 py-2.5 rounded-xl text-left font-semibold text-[15px] cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                      style={{ color: palette.text }}
                    >
                      <Icon size={20} strokeWidth={1.85} color={palette.primaryMid} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="h-px" style={{ backgroundColor: palette.border }} />

              {/* Secondary Links */}
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setInfoModal("about");
                  }}
                  className="flex items-center gap-3.5 px-2.5 py-2 rounded-xl text-left font-medium text-[14px] cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                  style={{ color: palette.textSecondary }}
                >
                  <Info size={19} strokeWidth={1.8} color={palette.primaryMid} />
                  <span>{copy.about}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setInfoModal("help");
                  }}
                  className="flex items-center gap-3.5 px-2.5 py-2 rounded-xl text-left font-medium text-[14px] cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
                  style={{ color: palette.textSecondary }}
                >
                  <HelpCircle size={19} strokeWidth={1.8} color={palette.primaryMid} />
                  <span>{copy.help}</span>
                </button>
                <PWAInstallButton variant="drawerRow" />
              </div>
            </div>

            {/* Bottom Sage Motto Card */}
            <div className="p-5 pt-2">
              <div
                className="rounded-2xl p-3.5 flex items-center gap-3 border"
                style={{ backgroundColor: palette.primarySoft, borderColor: palette.crestBorder }}
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: palette.surface }}
                >
                  <Sprout size={20} color={palette.primaryMid} />
                </div>
                <span
                  className="text-[13px] font-bold leading-snug"
                  style={{ color: palette.primary }}
                >
                  {brandTagline}
                </span>
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      <ModalSheet
        visible={infoModal !== null}
        title={infoModal === "about" ? copy.about : copy.help}
        onClose={() => setInfoModal(null)}
        footer={
          <button
            type="button"
            onClick={() => setInfoModal(null)}
            className="px-5 py-2 rounded-full text-sm font-bold cursor-pointer"
            style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
          >
            {copy.close}
          </button>
        }
      >
        <div className="flex flex-col items-center text-center gap-3 py-2">
          <FlockHenLogo size={68} />
          <div className="text-lg font-extrabold tracking-wide" style={{ color: palette.primary }}>
            OILOAK
          </div>
          <p className="text-sm leading-relaxed" style={{ color: palette.textSecondary }}>
            {infoModal === "about" ? copy.aboutText : copy.helpText}
          </p>
        </div>
      </ModalSheet>
    </>
  );
}
