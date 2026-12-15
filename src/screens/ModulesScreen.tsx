import {
  Award,
  BarChart2,
  Bell,
  Box,
  ChevronRight,
  ClipboardList,
  Coins,
  Database,
  Egg,
  Heart,
  Home,
  Leaf,
  Receipt,
  Settings,
  SlidersHorizontal,
  Sprout,
} from "lucide-react";
import React from "react";
import { HenMiniSilhouette } from "../components/brand/FlockArtwork";
import {
  FlockBrandDivider,
  FlockLogoSlot,
  FlockModuleBanner,
  FlockNestMotif,
} from "../components/brand/FlockBrandSystem";
import { AppHeader } from "../components/ui/AppHeader";
import { Card } from "../components/ui/Card";
import { ScreenContainer } from "../components/ui/ScreenContainer";
import { SectionHeader } from "../components/ui/SectionHeader";
import { useAppRouter } from "../core/navigation/RouterContext";
import { useFlockApp } from "../core/state/FlockAppContext";
import { getCollectionCopy } from "../i18n/collectionCopy";
import { useTranslation } from "../i18n/I18nProvider";
import { getUiCopy } from "../i18n/uiCopy";
import { useFlockTheme } from "../theme/ThemeProvider";

interface ModulesScreenProps {
  onOpenCustomize?: () => void;
}

export function ModulesScreen({ onOpenCustomize }: ModulesScreenProps) {
  const { palette, resolvedScheme } = useFlockTheme();
  const { t, locale } = useTranslation();
  const { navigate } = useAppRouter();
  const { settings } = useFlockApp();
  const copy = getUiCopy(locale);
  const collectionCopy = getCollectionCopy(locale);

  const primaryMenuItems = [
    {
      key: "collection",
      route: "/collection",
      label: collectionCopy.navTitle,
      description: collectionCopy.navSubtitle,
      icon: Award,
    },
    {
      key: "health",
      route: "/health",
      label: copy.modules.healthCare,
      description: t.modules.items.health.description,
      icon: Heart,
    },
    {
      key: "feed",
      route: "/feed",
      label: copy.modules.feedWater,
      description: t.modules.items.feed.description,
      icon: Leaf,
    },
    {
      key: "inventory",
      route: "/eggs?segment=stock",
      label: copy.modules.inventory,
      description: t.modules.items.eggs.description,
      icon: Box,
    },
    {
      key: "stats",
      route: "/stats",
      label: copy.modules.stats,
      description: t.modules.items.stats.description,
      icon: BarChart2,
    },
    {
      key: "reminders",
      route: "/reminders",
      label: copy.modules.reminders,
      description: t.modules.items.reminders.description,
      icon: Bell,
    },
    {
      key: "settings",
      route: "/settings",
      label: copy.modules.settings,
      description: t.modules.items.settings.description,
      icon: Settings,
    },
    {
      key: "backups",
      route: "/settings#backup",
      label: copy.modules.backups,
      description: t.backup.sectionTitle,
      icon: Database,
    },
  ];

  const farmShortcuts = [
    {
      key: "coops",
      route: "/coops?segment=coops",
      label: t.flock.coopsSegment,
      icon: <Home size={18} color={palette.primaryMid} />,
    },
    {
      key: "hens",
      route: "/coops?segment=hens",
      label: t.flock.hensSegment,
      icon: <HenMiniSilhouette size={20} color={palette.primaryMid} />,
    },
    {
      key: "eggs",
      route: "/eggs",
      label: copy.eggs.headerTitle,
      icon: <Egg size={18} color={palette.primaryMid} />,
    },
    {
      key: "sales",
      route: "/economy?segment=sales",
      label: t.economy.segments.sales,
      icon: <Coins size={18} color={palette.primaryMid} />,
    },
    {
      key: "expenses",
      route: "/economy?segment=expenses",
      label: t.economy.segments.expenses,
      icon: <Receipt size={18} color={palette.primaryMid} />,
    },
    {
      key: "orders",
      route: "/economy?segment=orders",
      label: t.economy.segments.orders,
      icon: <ClipboardList size={18} color={palette.primaryMid} />,
    },
  ];

  return (
    <div className="flex flex-col min-h-full">
      <AppHeader title={t.modules.title} leftAction="back" />

      <ScreenContainer>
        <FlockModuleBanner
          title={t.modules.title}
          subtitle={copy.moduleSubtitles.modules}
          rightSlot={<FlockLogoSlot size={42} />}
        />

        {/* Clean Module List matching Reference Drawer / Modules Screen */}
        <Card className="p-0 overflow-hidden">
          <div className="flex flex-col">
            {onOpenCustomize ? (
              <button
                type="button"
                onClick={onOpenCustomize}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-85 active:scale-[0.99] transition-all"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: palette.primarySoft }}
                  >
                    <SlidersHorizontal size={20} strokeWidth={1.9} color={palette.primaryMid} />
                  </div>
                  <div className="min-w-0">
                    <div
                      className="text-[15px] font-bold truncate"
                      style={{ color: palette.text }}
                    >
                      {copy.dashboard.customization.customizeButton}
                    </div>
                    <div
                      className="text-xs truncate mt-0.5"
                      style={{ color: palette.textMuted }}
                    >
                      {copy.dashboard.customization.modalSubtitle}
                    </div>
                  </div>
                </div>
                <ChevronRight size={18} color={palette.textMuted} className="shrink-0" />
              </button>
            ) : null}
            {primaryMenuItems.map((item, idx) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => navigate(item.route)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-85 active:scale-[0.99] transition-all"
                  style={
                    idx > 0 || onOpenCustomize
                      ? { borderTop: `1px solid ${palette.border}` }
                      : undefined
                  }
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: palette.primarySoft }}
                    >
                      <Icon size={20} strokeWidth={1.9} color={palette.primaryMid} />
                    </div>
                    <div className="min-w-0">
                      <div
                        className="text-[15px] font-bold truncate"
                        style={{ color: palette.text }}
                      >
                        {item.label}
                      </div>
                      <div
                        className="text-xs truncate mt-0.5"
                        style={{ color: palette.textMuted }}
                      >
                        {item.description}
                      </div>
                    </div>
                  </div>
                  <ChevronRight size={18} color={palette.textMuted} className="shrink-0" />
                </button>
              );
            })}
          </div>
        </Card>

        <FlockBrandDivider />

        {/* Quick Farm Shortcuts */}
        <div className="flex flex-col gap-2">
          <SectionHeader title={copy.modules.coreTitle} />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {farmShortcuts.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => navigate(item.route)}
                className="text-left cursor-pointer active:scale-[0.98] transition-transform"
              >
                <Card className="py-3 px-3.5">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                      style={{ backgroundColor: palette.primarySoft }}
                    >
                      {item.icon}
                    </div>
                    <span
                      className="text-[13px] font-bold truncate"
                      style={{ color: palette.text }}
                    >
                      {item.label}
                    </span>
                  </div>
                </Card>
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Sage Motto Banner */}
        <Card variant="accent" className="relative overflow-hidden">
          <FlockNestMotif
            className="pointer-events-none absolute -right-3 -bottom-2 w-28 h-auto"
            opacity={resolvedScheme === "dark" ? 0.16 : 0.13}
          />
          <div className="relative z-10 flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
              style={{ backgroundColor: palette.surface }}
            >
              <Sprout size={19} color={palette.primaryMid} />
            </div>
            <p
              className="text-sm font-bold leading-snug"
              style={{ color: palette.primary }}
            >
              {settings.brandTagline?.trim() || copy.modules.motto}
            </p>
          </div>
        </Card>
      </ScreenContainer>
    </div>
  );
}
