/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Award,
  BarChart2,
  Bell,
  Box,
  Coins,
  Database,
  Egg,
  Heart,
  Home,
  LayoutGrid,
  Leaf,
  PlusSquare,
  Settings,
  SlidersHorizontal,
  Sprout,
} from "lucide-react";
import { App as CapacitorApp } from "@capacitor/app";
import { LocalNotifications } from "@capacitor/local-notifications";
import { SplashScreen as CapacitorSplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import React, { useEffect, useRef, useState } from "react";
import { HenMiniSilhouette } from "./components/brand/FlockArtwork";
import { FlockLogoSlot } from "./components/brand/FlockBrandSystem";
import { SplashScreen } from "./components/brand/SplashScreen";
import { DashboardCustomizeModal } from "./components/dashboard/DashboardCustomizeModal";
import { ModulesDrawer } from "./components/navigation/ModulesDrawer";
import { WelcomeGuideModal } from "./components/onboarding/WelcomeGuideModal";
import {
  OfflineIndicator,
  PWAInstallBanner,
  PWAInstallButton,
} from "./components/pwa/PWAInstallUI";
import {
  collectionRepository,
  type CollectionState,
} from "./core/collection/collectionRepository";
import {
  dispatchLocalCollectionNotification,
  evaluateCollectionReminder,
  markCollectionReminderNotified,
} from "./core/collection/weeklyChallenge";
import { rewardedAdService } from "./core/ads/rewardedAdService";
import { creditsRepository } from "./core/credits/creditsRepository";
import { normalizeDashboardLayout } from "./core/dashboard/dashboardLayout";
import { eggRepository, localIsoDateOffset } from "./core/database/eggRepository";
import type { SupportedLocale } from "./core/models";
import { RouterProvider, useAppRouter } from "./core/navigation/RouterContext";
import {
  syncNativeDailyEggNotifications,
  syncNativeWeeklyCollectionNotifications,
} from "./core/notifications/nativeNotificationScheduler";
import { isTodayProductionHandled } from "./core/notifications/notificationService";
import {
  isNativeAndroidRuntime,
  isNativePlatformRuntime,
} from "./core/platform/webStorage";
import { FlockAppProvider, useFlockApp } from "./core/state/FlockAppContext";
import { I18nProvider, useTranslation } from "./i18n/I18nProvider";
import { getCollectionCopy } from "./i18n/collectionCopy";
import { getUiCopy } from "./i18n/uiCopy";
import { BuyerDetailScreen } from "./screens/BuyerDetailScreen";
import { CollectionScreen } from "./screens/CollectionScreen";
import { CoopDetailScreen } from "./screens/CoopDetailScreen";
import { CoopsScreen } from "./screens/CoopsScreen";
import { DashboardScreen } from "./screens/DashboardScreen";
import { EconomyScreen } from "./screens/EconomyScreen";
import { EggsScreen } from "./screens/EggsScreen";
import { FeedScreen } from "./screens/FeedScreen";
import { HealthScreen } from "./screens/HealthScreen";
import { HenDetailScreen } from "./screens/HenDetailScreen";
import { ModulesScreen } from "./screens/ModulesScreen";
import { RemindersScreen } from "./screens/RemindersScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { StatsScreen } from "./screens/StatsScreen";
import { FlockThemeProvider, useFlockTheme } from "./theme/ThemeProvider";

const SHELL_LABELS: Record<
  SupportedLocale,
  {
    home: string;
    hens: string;
    production: string;
    economy: string;
    modules: string;
    healthCare: string;
    feedWater: string;
    inventory: string;
    stats: string;
    reminders: string;
    settings: string;
    backups: string;
    collection: string;
    motto: string;
  }
> = {
  es: {
    home: "Inicio",
    hens: "Gallinas",
    production: "Producción",
    economy: "Economía",
    modules: "Módulos",
    healthCare: "Salud y cuidados",
    feedWater: "Alimentación y agua",
    inventory: "Inventario",
    stats: "Estadísticas",
    reminders: "Recordatorios",
    settings: "Ajustes",
    backups: "Copias de seguridad",
    collection: "Mi colección",
    motto: "Cuidado natural, vida saludable",
  },
  en: {
    home: "Home",
    hens: "Hens",
    production: "Production",
    economy: "Economy",
    modules: "Modules",
    healthCare: "Health & Care",
    feedWater: "Feed & Water",
    inventory: "Inventory",
    stats: "Statistics",
    reminders: "Reminders",
    settings: "Settings",
    backups: "Backups",
    collection: "My Collection",
    motto: "Natural care, healthy flock",
  },
  fr: {
    home: "Accueil",
    hens: "Poules",
    production: "Production",
    economy: "Économie",
    modules: "Modules",
    healthCare: "Santé et soins",
    feedWater: "Alimentation et eau",
    inventory: "Inventaire",
    stats: "Statistiques",
    reminders: "Rappels",
    settings: "Paramètres",
    backups: "Sauvegardes",
    collection: "Ma collection",
    motto: "Soins naturels, vie saine",
  },
  eu: {
    home: "Hasiera",
    hens: "Oiloak",
    production: "Ekoizpena",
    economy: "Ekonomia",
    modules: "Moduluak",
    healthCare: "Osasuna eta zaintza",
    feedWater: "Elikadura eta ura",
    inventory: "Inbentarioa",
    stats: "Estatistikak",
    reminders: "Abisuak",
    settings: "Ezarpenak",
    backups: "Segurtasun kopiak",
    collection: "Nire bilduma",
    motto: "Zainketa naturala, bizitza osasuntsua",
  },
  pt: {
    home: "Início",
    hens: "Galinhas",
    production: "Produção",
    economy: "Economia",
    modules: "Módulos",
    healthCare: "Saúde e cuidados",
    feedWater: "Alimentação e água",
    inventory: "Inventário",
    stats: "Estatísticas",
    reminders: "Lembretes",
    settings: "Definições",
    backups: "Cópias de segurança",
    collection: "A minha coleção",
    motto: "Cuidado natural, vida saudável",
  },
};

function FlockAppShell() {
  const { palette } = useFlockTheme();
  const { locale } = useTranslation();
  const { route, params, history, navigate, goBack } = useAppRouter();
  const {
    settings,
    summary,
    welcomeGuideReplayOpen,
    closeWelcomeGuideReplay,
    updateSettings,
    refreshSummary,
  } = useFlockApp();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const showFirstLaunchWelcome = !settings.welcomeGuideCompleted;
  const welcomeGuideVisible = showFirstLaunchWelcome || welcomeGuideReplayOpen;

  const labels = SHELL_LABELS[locale] ?? SHELL_LABELS.es;
  const uiCopy = getUiCopy(locale);
  const collectionCopy = getCollectionCopy(locale);
  const collectionShortLabel = collectionCopy.navShortTitle;
  const brandTagline = settings.brandTagline?.trim() || uiCopy.brand.defaultTagline;
  const lastCollectionNotifKeyRef = useRef<string | null>(null);

  const navStateRef = useRef({
    route,
    historyLength: history.length,
    drawerOpen,
    customizeOpen,
  });
  navStateRef.current = {
    route,
    historyLength: history.length,
    drawerOpen,
    customizeOpen,
  };

  // Initialize Google Mobile Ads SDK once on startup and preload the rewarded video unit
  useEffect(() => {
    void rewardedAdService.initializeAndPreload();
  }, []);

  // Configure native Android StatusBar, Keyboard, Back button, App state & Notification tap routing
  useEffect(() => {
    if (!isNativePlatformRuntime()) return;

    let cancelled = false;
    const handles: { remove: () => Promise<void> }[] = [];

    if (isNativeAndroidRuntime()) {
      void StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
      void StatusBar.setBackgroundColor({ color: "#1B4D3E" }).catch(() => {});
      void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    }

    (async () => {
      try {
        const backHandle = await CapacitorApp.addListener("backButton", () => {
          const openModal = document.querySelector('[data-flock-modal="true"]');
          if (openModal) {
            window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
            return;
          }
          const state = navStateRef.current;
          if (state.customizeOpen) {
            setCustomizeOpen(false);
            return;
          }
          if (state.drawerOpen) {
            setDrawerOpen(false);
            return;
          }
          if (state.historyLength > 1) {
            goBack();
            return;
          }
          if (state.route !== "/") {
            navigate("/");
            return;
          }
          void CapacitorApp.minimizeApp();
        });
        if (!cancelled) handles.push(backHandle);
        else void backHandle.remove();
      } catch {
        // ignore if App plugin unavailable
      }

      try {
        const stateHandle = await CapacitorApp.addListener("appStateChange", ({ isActive }) => {
          if (isActive) {
            void refreshSummary();
            void rewardedAdService.preloadRewardedAd();
          }
        });
        if (!cancelled) handles.push(stateHandle);
        else void stateHandle.remove();
      } catch {
        // ignore
      }

      try {
        const notifHandle = await LocalNotifications.addListener(
          "localNotificationActionPerformed",
          (action) => {
            const targetRoute = action.notification?.extra?.route;
            if (typeof targetRoute === "string" && targetRoute.startsWith("/")) {
              navigate(targetRoute);
            }
          }
        );
        if (!cancelled) handles.push(notifHandle);
        else void notifHandle.remove();
      } catch {
        // ignore
      }
    })();

    return () => {
      cancelled = true;
      for (const h of handles) {
        void h.remove().catch(() => {});
      }
    };
  }, [goBack, navigate, refreshSummary]);

  // Synchronize native Android scheduled local notifications (daily eggs + Mon/Wed/Fri/Sun collection)
  useEffect(() => {
    if (!isNativePlatformRuntime()) return;
    let cancelled = false;

    const syncAllNativeSchedules = async () => {
      try {
        const [collections, colState, creditBalance] = await Promise.all([
          eggRepository.listCollections({ includeDemo: false }),
          collectionRepository.getState(),
          creditsRepository.getBalance(),
        ]);
        if (cancelled) return;
        const todayIso = localIsoDateOffset(0);
        const todayHandled = isTodayProductionHandled(collections, todayIso);

        await Promise.all([
          syncNativeDailyEggNotifications({
            config: settings.dailyEggReminder,
            todayHandled,
            title: uiCopy.dashboard.dailyReminder.title,
            body: uiCopy.dashboard.dailyReminder.subtitle,
          }),
          syncNativeWeeklyCollectionNotifications({
            config: settings.collectionReminder,
            collectionState: colState,
            creditBalance,
            title: `OILOAK · ${collectionCopy.weeklyChallenge.title}`,
            messages: collectionCopy.collectionReminders.messages,
          }),
        ]);
      } catch {
        // Non-blocking sync
      }
    };

    void syncAllNativeSchedules();
    const unsubCol = collectionRepository.subscribe(() => {
      void syncAllNativeSchedules();
    });
    const unsubCred = creditsRepository.subscribe(() => {
      void syncAllNativeSchedules();
    });

    return () => {
      cancelled = true;
      unsubCol();
      unsubCred();
    };
  }, [
    collectionCopy.collectionReminders.messages,
    collectionCopy.weeklyChallenge.title,
    settings.collectionReminder,
    settings.dailyEggReminder,
    summary,
    uiCopy.dashboard.dailyReminder.subtitle,
    uiCopy.dashboard.dailyReminder.title,
  ]);

  // Deduplicated foreground notification check when permission was already granted by user
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof Notification === "undefined" ||
      Notification.permission !== "granted"
    ) {
      return;
    }

    let cancelled = false;
    let latestState: CollectionState = { version: 1, unlocked: {}, badges: {} };
    let latestBalance = 0;

    const checkAndNotify = async () => {
      if (cancelled) return;
      const now = new Date();
      const evaluation = evaluateCollectionReminder(
        settings.collectionReminder,
        latestState,
        latestBalance,
        now
      );
      if (!evaluation.shouldFireBrowserNotification || !evaluation.slot) return;

      const dedupeKey = `${evaluation.todayIso}:${evaluation.slot}`;
      if (lastCollectionNotifKeyRef.current === dedupeKey) return;
      lastCollectionNotifKeyRef.current = dedupeKey;

      const title = `OILOAK · ${collectionCopy.weeklyChallenge.title}`;
      const body = collectionCopy.collectionReminders.messages[evaluation.slot];
      await updateSettings({
        collectionReminder: markCollectionReminderNotified(settings.collectionReminder, now),
      });
      await dispatchLocalCollectionNotification(
        title,
        body,
        `flock-weekly-collection-${evaluation.todayIso}`
      );
    };

    const bootstrap = async () => {
      const [colState, bal] = await Promise.all([
        collectionRepository.getState(),
        creditsRepository.getBalance(),
      ]);
      if (cancelled) return;
      latestState = colState;
      latestBalance = bal;
      await checkAndNotify();
    };

    bootstrap();

    const unsubCol = collectionRepository.subscribe((s) => {
      latestState = s;
      void checkAndNotify();
    });
    const unsubCred = creditsRepository.subscribe((s) => {
      latestBalance = s.balance;
      void checkAndNotify();
    });
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void checkAndNotify();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    const interval = setInterval(() => {
      void checkAndNotify();
    }, 60_000);

    return () => {
      cancelled = true;
      unsubCol();
      unsubCred();
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(interval);
    };
  }, [
    collectionCopy.collectionReminders.messages,
    collectionCopy.weeklyChallenge.title,
    settings.collectionReminder,
    updateSettings,
  ]);

  const isPrimaryTabActive = (tabPath: string) => {
    if (tabPath === "/") return route === "/";
    if (tabPath === "/coops") {
      return route.startsWith("/coops") || route.startsWith("/hens");
    }
    if (tabPath === "/eggs") return route === "/eggs";
    if (tabPath === "/collection") return route === "/collection";
    if (tabPath === "/economy") {
      return route === "/economy" || route.startsWith("/buyers");
    }
    if (tabPath === "/modules") {
      return (
        route === "/modules" ||
        route === "/health" ||
        route === "/feed" ||
        route === "/stats" ||
        route === "/reminders" ||
        route === "/settings"
      );
    }
    return route === tabPath;
  };

  const bottomTabs = [
    {
      path: "/",
      label: labels.home,
      renderIcon: (active: boolean, color: string) => (
        <Home size={23} color={color} strokeWidth={active ? 2.4 : 1.9} />
      ),
    },
    {
      path: "/coops",
      label: labels.hens,
      renderIcon: (_active: boolean, color: string) => (
        <HenMiniSilhouette size={24} color={color} />
      ),
    },
    {
      path: "/eggs",
      label: labels.production,
      renderIcon: (active: boolean, color: string) => (
        <Egg
          size={23}
          color={color}
          fill={active ? color : "none"}
          strokeWidth={active ? 2.1 : 1.9}
        />
      ),
    },
    {
      path: "/economy",
      label: labels.economy,
      renderIcon: (active: boolean, color: string) => (
        <Coins size={23} color={color} strokeWidth={active ? 2.4 : 1.9} />
      ),
    },
    {
      path: "/collection",
      label: collectionShortLabel,
      renderIcon: (active: boolean, color: string) => (
        <Award size={23} color={color} strokeWidth={active ? 2.4 : 1.9} />
      ),
    },
    {
      path: "/modules",
      label: labels.modules,
      renderIcon: (active: boolean, color: string) => (
        <PlusSquare size={23} color={color} strokeWidth={active ? 2.4 : 1.9} />
      ),
    },
  ];

  const desktopPrimary = [
    { path: "/", label: labels.home, icon: Home },
    { path: "/coops", label: labels.hens, icon: null },
    { path: "/eggs", label: labels.production, icon: Egg },
    { path: "/economy", label: labels.economy, icon: Coins },
    { path: "/collection", label: labels.collection, icon: Award },
    { path: "/modules", label: labels.modules, icon: LayoutGrid },
  ];

  const desktopModules = [
    { path: "/health", label: labels.healthCare, icon: Heart },
    { path: "/feed", label: labels.feedWater, icon: Leaf },
    { path: "/eggs?segment=stock", label: labels.inventory, icon: Box },
    { path: "/stats", label: labels.stats, icon: BarChart2 },
    { path: "/reminders", label: labels.reminders, icon: Bell },
    { path: "/settings", label: labels.settings, icon: Settings },
    { path: "/settings#backup", label: labels.backups, icon: Database },
  ];

  const renderScreen = () => {
    if (route === "/") return <DashboardScreen onOpenDrawer={() => setDrawerOpen(true)} />;
    if (route === "/coops") return <CoopsScreen />;
    if (route.startsWith("/coops/")) {
      const coopId = route.slice("/coops/".length);
      return <CoopDetailScreen coopId={coopId} />;
    }
    if (route.startsWith("/hens/")) {
      const henId = route.slice("/hens/".length);
      return <HenDetailScreen henId={henId} />;
    }
    if (route === "/eggs") return <EggsScreen />;
    if (route === "/collection") return <CollectionScreen />;
    if (route === "/health") return <HealthScreen />;
    if (route === "/feed") return <FeedScreen />;
    if (route === "/economy") return <EconomyScreen />;
    if (route.startsWith("/buyers/")) {
      const buyerId = route.slice("/buyers/".length);
      return <BuyerDetailScreen buyerId={buyerId} />;
    }
    if (route === "/stats") return <StatsScreen />;
    if (route === "/reminders") return <RemindersScreen />;
    if (route === "/modules") return <ModulesScreen onOpenCustomize={() => setCustomizeOpen(true)} />;
    if (route === "/settings") return <SettingsScreen />;
    return <DashboardScreen onOpenDrawer={() => setDrawerOpen(true)} />;
  };

  return (
    <div
      className="min-h-[100dvh] flex flex-col lg:flex-row transition-colors"
      style={{ backgroundColor: palette.background, color: palette.text }}
    >
      {/* Desktop Sidebar aligned to Modules Drawer visual design */}
      <aside
        className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r justify-between p-4 gap-4"
        style={{ backgroundColor: palette.surface, borderColor: palette.border }}
      >
        <div className="flex flex-col gap-4 overflow-y-auto">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-3 px-2 py-1.5 text-left cursor-pointer"
          >
            <FlockLogoSlot size={42} />
            <div className="min-w-0">
              <div
                className="font-brand text-[20px] font-bold tracking-[0.04em] leading-none"
                style={{ color: palette.primary }}
              >
                OILOAK
              </div>
              <div className="text-[11px] font-medium truncate mt-1" style={{ color: palette.textMuted }}>
                {settings.farmName?.trim() || brandTagline}
              </div>
            </div>
          </button>

          <nav className="flex flex-col gap-1">
            {desktopPrimary.map((item) => {
              const active =
                item.path === "/eggs"
                  ? route === "/eggs" && params.get("segment") !== "stock"
                  : item.path === "/modules"
                    ? route === "/modules"
                    : item.path === "/coops"
                      ? route.startsWith("/coops") || route.startsWith("/hens")
                      : item.path === "/economy"
                        ? route === "/economy" || route.startsWith("/buyers")
                        : route === item.path;
              const Icon = item.icon;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-left cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? palette.primarySoft : "transparent",
                    color: active ? palette.primary : palette.textSecondary,
                  }}
                >
                  {Icon ? (
                    <Icon size={18} color={active ? palette.primary : palette.primaryMid} />
                  ) : (
                    <HenMiniSilhouette
                      size={19}
                      color={active ? palette.primary : palette.primaryMid}
                    />
                  )}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="h-px" style={{ backgroundColor: palette.border }} />

          <div className="flex flex-col gap-1">
            <div className="text-[11px] font-bold px-3 pb-1" style={{ color: palette.textMuted }}>
              {labels.modules}
            </div>
            <button
              type="button"
              onClick={() => setCustomizeOpen(true)}
              className="flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-semibold text-left cursor-pointer transition-colors hover:bg-black/5 dark:hover:bg-white/5"
              style={{ color: palette.textSecondary }}
            >
              <SlidersHorizontal size={17} strokeWidth={1.85} color={palette.primaryMid} />
              <span className="truncate">{uiCopy.dashboard.customization.customizeButton}</span>
            </button>
            {desktopModules.map((item) => {
              const Icon = item.icon;
              const active =
                item.path === "/eggs?segment=stock"
                  ? route === "/eggs" && params.get("segment") === "stock"
                  : route === item.path.split("#")[0];
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className="flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-semibold text-left cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? palette.primarySoft : "transparent",
                    color: active ? palette.primary : palette.textSecondary,
                  }}
                >
                  <Icon size={17} strokeWidth={1.85} color={palette.primaryMid} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
            <PWAInstallButton variant="drawerRow" />
          </div>
        </div>

        <div
          className="rounded-2xl p-3 flex items-center gap-2.5 shrink-0 border"
          style={{ backgroundColor: palette.primarySoft, borderColor: palette.crestBorder }}
        >
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: palette.surface }}
          >
            <Sprout size={16} color={palette.primaryMid} />
          </div>
          <span className="text-xs font-bold leading-snug line-clamp-2" style={{ color: palette.primary }}>
            {brandTagline}
          </span>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 min-h-0">{renderScreen()}</main>

      {/* Mobile 6-Tab Bottom Bar with real env(safe-area-inset-bottom) */}
      <nav
        className={`lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t transition-colors ${isNativeAndroidRuntime() ? "flock-native-bottom-nav" : "pb-safe"}`}
        style={{
          backgroundColor: palette.surface,
          borderColor: palette.border,
          boxShadow: "0 -2px 12px rgba(27, 77, 62, 0.06)",
        }}
      >
        <div className="flock-bottom-nav-row grid grid-cols-6 items-center h-[54px] w-full max-w-2xl mx-auto px-1">
          {bottomTabs.map((tab) => {
            const active = isPrimaryTabActive(tab.path);
            const color = active ? palette.primary : palette.textMuted;
            return (
              <button
                key={tab.path}
                type="button"
                onClick={() => navigate(tab.path)}
                className="w-full min-w-0 min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-0.5 cursor-pointer transition-colors"
                style={{ color }}
              >
                <span className="w-6 h-6 flex items-center justify-center shrink-0">
                  {tab.renderIcon(active, color)}
                </span>
                <span
                  className={`flock-bottom-nav-label text-[10px] sm:text-[10.5px] tracking-tight leading-none truncate w-full text-center ${
                    active ? "font-extrabold" : "font-semibold"
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
      <PWAInstallBanner />
      <ModulesDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onOpenCustomize={() => setCustomizeOpen(true)}
      />
      <DashboardCustomizeModal
        visible={customizeOpen}
        layout={normalizeDashboardLayout(settings.dashboardLayout)}
        onChange={async (dashboardLayout) => {
          await updateSettings({ dashboardLayout });
        }}
        onClose={() => setCustomizeOpen(false)}
      />
      <WelcomeGuideModal
        visible={welcomeGuideVisible}
        mode={showFirstLaunchWelcome ? "first_launch" : "replay"}
        uiScale={settings.uiScale}
        onChangeUiScale={(uiScale) => updateSettings({ uiScale })}
        onComplete={async () => {
          if (showFirstLaunchWelcome) {
            await updateSettings({ welcomeGuideCompleted: true });
          }
          closeWelcomeGuideReplay();
        }}
        onSkip={async () => {
          if (showFirstLaunchWelcome) {
            await updateSettings({ welcomeGuideCompleted: true });
          }
          closeWelcomeGuideReplay();
        }}
      />
    </div>
  );
}

function ThemedRoot() {
  const { ready, settings } = useFlockApp();

  useEffect(() => {
    if (ready && isNativePlatformRuntime()) {
      void CapacitorSplashScreen.hide().catch(() => {});
    }
  }, [ready]);

  return (
    <I18nProvider locale={settings.locale}>
      <FlockThemeProvider preference={settings.theme} uiScale={settings.uiScale}>
        {!ready ? (
          <SplashScreen locale={settings.locale} />
        ) : (
          <RouterProvider>
            <FlockAppShell />
          </RouterProvider>
        )}
      </FlockThemeProvider>
    </I18nProvider>
  );
}

export default function App() {
  return (
    <FlockAppProvider>
      <ThemedRoot />
    </FlockAppProvider>
  );
}
