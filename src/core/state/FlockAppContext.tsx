import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { normalizeCollectionReminderConfig } from "../collection/weeklyChallenge";
import { normalizeDashboardLayout } from "../dashboard/dashboardLayout";
import { flockStorage } from "../database/flockStorage";
import {
  DEFAULT_APP_SETTINGS,
  normalizeUiScalePreference,
  type AppSettings,
  type DashboardSummary,
} from "../models";

interface FlockAppContextValue {
  ready: boolean;
  settings: AppSettings;
  summary: DashboardSummary | null;
  welcomeGuideReplayOpen: boolean;
  openWelcomeGuideReplay: () => void;
  closeWelcomeGuideReplay: () => void;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  setDemoDataEnabled: (enabled: boolean) => Promise<void>;
  refreshSummary: () => Promise<void>;
}

const FlockAppContext = createContext<FlockAppContextValue>({
  ready: false,
  settings: DEFAULT_APP_SETTINGS,
  summary: null,
  welcomeGuideReplayOpen: false,
  openWelcomeGuideReplay: () => {},
  closeWelcomeGuideReplay: () => {},
  updateSettings: async () => {},
  setDemoDataEnabled: async () => {},
  refreshSummary: async () => {},
});

export function FlockAppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [welcomeGuideReplayOpen, setWelcomeGuideReplayOpen] = useState(false);

  const openWelcomeGuideReplay = useCallback(() => {
    setWelcomeGuideReplayOpen(true);
  }, []);

  const closeWelcomeGuideReplay = useCallback(() => {
    setWelcomeGuideReplayOpen(false);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await flockStorage.init();
        const loadedSettings = await flockStorage.getSettings();
        const loadedSummary = await flockStorage.getDashboardSummary(loadedSettings);
        if (active) {
          setSettings(loadedSettings);
          setSummary(loadedSummary);
          setReady(true);
        }
      } catch {
        if (active) {
          setReady(true);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const refreshSummary = useCallback(async () => {
    const latestSettings = await flockStorage.getSettings();
    setSettings(latestSettings);
    const nextSummary = await flockStorage.getDashboardSummary(latestSettings);
    setSummary(nextSummary);
  }, []);

  const updateSettings = useCallback(
    async (partial: Partial<AppSettings>) => {
      const next: AppSettings = {
        ...settings,
        ...partial,
        eggPricing: {
          ...settings.eggPricing,
          ...(partial.eggPricing ?? {}),
        },
        dailyEggReminder: {
          ...settings.dailyEggReminder,
          ...(partial.dailyEggReminder ?? {}),
        },
        collectionReminder: normalizeCollectionReminderConfig(
          partial.collectionReminder
            ? {
                ...settings.collectionReminder,
                ...partial.collectionReminder,
              }
            : settings.collectionReminder
        ),
        dashboardLayout: normalizeDashboardLayout(
          partial.dashboardLayout
            ? {
                ...settings.dashboardLayout,
                ...partial.dashboardLayout,
              }
            : settings.dashboardLayout
        ),
        uiScale: normalizeUiScalePreference(partial.uiScale ?? settings.uiScale),
      };
      setSettings(next);
      await flockStorage.saveSettings(next);
      const nextSummary = await flockStorage.getDashboardSummary(next);
      setSummary(nextSummary);
    },
    [settings]
  );

  const setDemoDataEnabled = useCallback(
    async (enabled: boolean) => {
      await flockStorage.setDemoDataEnabled(enabled);
      await updateSettings({ demoDataEnabled: enabled });
    },
    [updateSettings]
  );

  return (
    <FlockAppContext.Provider
      value={{
        ready,
        settings,
        summary,
        welcomeGuideReplayOpen,
        openWelcomeGuideReplay,
        closeWelcomeGuideReplay,
        updateSettings,
        setDemoDataEnabled,
        refreshSummary,
      }}
    >
      {children}
    </FlockAppContext.Provider>
  );
}

export function useFlockApp(): FlockAppContextValue {
  return useContext(FlockAppContext);
}
