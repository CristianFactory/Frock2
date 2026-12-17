import {
  AlertTriangle,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  MapPin,
  RefreshCw,
  Sun,
  Wind,
} from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import type { DashboardCardSize, SupportedLocale } from "../../core/models";
import {
  DEFAULT_WEATHER_STATE,
  formatWeatherRelativeDay,
  formatWeatherUpdatedTime,
  weatherService,
  type PersistedWeatherState,
  type WeatherFetchResult,
  type WeatherService,
} from "../../core/weather/weatherService";
import {
  getOnboardingAndWeatherCopy,
  type WeatherConditionKind,
} from "../../i18n/onboardingAndWeatherCopy";
import type { FlockPalette } from "../../theme/tokens";
import { Card } from "../ui/Card";
import { WeatherLocationModal } from "./WeatherLocationModal";

interface WeatherModuleCardProps {
  cardSize: DashboardCardSize;
  palette: FlockPalette;
  locale: SupportedLocale;
  service?: WeatherService;
}

export function WeatherConditionIcon({
  condition,
  size = 20,
  color,
}: {
  condition: WeatherConditionKind;
  size?: number;
  color: string;
}) {
  switch (condition) {
    case "clear":
      return <Sun size={size} color={color} strokeWidth={2.2} />;
    case "partly_cloudy":
      return <CloudSun size={size} color={color} strokeWidth={2.2} />;
    case "cloudy":
      return <Cloud size={size} color={color} strokeWidth={2.2} />;
    case "rain":
    case "heavy_rain":
      return <CloudRain size={size} color={color} strokeWidth={2.2} />;
    case "storm":
      return <CloudLightning size={size} color={color} strokeWidth={2.2} />;
    case "snow":
      return <CloudSnow size={size} color={color} strokeWidth={2.2} />;
    case "fog":
      return <CloudFog size={size} color={color} strokeWidth={2.2} />;
  }
}

export function WeatherModuleCard({
  cardSize,
  palette,
  locale,
  service = weatherService,
}: WeatherModuleCardProps) {
  const weatherCopy = getOnboardingAndWeatherCopy(locale).weather;

  const [weatherState, setWeatherState] = useState<PersistedWeatherState>(DEFAULT_WEATHER_STATE);
  const [fetchResult, setFetchResult] = useState<WeatherFetchResult | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  const loadWeather = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) {
        setRefreshing(true);
      }
      try {
        const current = await service.getState();
        setWeatherState(current);
        if (!current.location) {
          setFetchResult({ forecast: null, source: "unconfigured", isStale: false });
          return;
        }
        const res = await service.getForecastForDashboard(locale, { forceRefresh });
        setFetchResult(res);
      } finally {
        setHydrated(true);
        setRefreshing(false);
      }
    },
    [locale, service]
  );

  useEffect(() => {
    void loadWeather(false);
    const unsub = service.subscribe((next) => {
      setWeatherState(next);
    });
    return () => {
      unsub();
    };
  }, [loadWeather, service]);

  const effectiveSize: DashboardCardSize =
    weatherState.displayMode === "compact"
      ? "compact"
      : weatherState.displayMode === "expanded"
        ? "large"
        : cardSize;
  const isCompact = effectiveSize === "compact";

  const activeForecast = fetchResult?.forecast ?? weatherState.forecast;
  const activeLocation = weatherState.location;

  const locationSubtitle = activeLocation
    ? [activeLocation.name, activeLocation.region].filter(Boolean).join(", ")
    : "";

  const statusNotice =
    fetchResult?.source === "offline_cache"
      ? weatherCopy.offlineUsingCache
      : fetchResult?.isStale
        ? weatherCopy.staleWarning
        : null;

  const modalNode = (
    <WeatherLocationModal
      visible={locationModalOpen}
      locale={locale}
      currentLocation={activeLocation}
      onLocationSelected={async () => {
        await loadWeather(true);
      }}
      onClose={() => setLocationModalOpen(false)}
      service={service}
    />
  );

  // Initial lightweight skeleton before storage resolves
  if (!hydrated) {
    return (
      <>
        <Card className="p-4 flex items-center gap-3 h-full min-h-[84px]">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: palette.primarySoft }}
          >
            <CloudSun size={18} color={palette.primary} />
          </div>
          <div className="text-xs font-bold" style={{ color: palette.textMuted }}>
            {weatherCopy.moduleTitle}
          </div>
        </Card>
        {modalNode}
      </>
    );
  }

  // State 1: Location not configured yet (respects privacy & never asks permissions unprompted)
  if (!activeLocation) {
    if (isCompact) {
      return (
        <>
          <Card className="p-3.5 flex items-center justify-between gap-3 h-full">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: palette.primarySoft }}
              >
                <CloudSun size={18} color={palette.primary} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
                  {weatherCopy.moduleTitle}
                </div>
                <div className="text-[11px] truncate" style={{ color: palette.textSecondary }}>
                  {weatherCopy.setupTitle}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              data-testid="weather-setup-open-modal"
              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer shrink-0"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              {weatherCopy.chooseManualCityCta}
            </button>
          </Card>
          {modalNode}
        </>
      );
    }

    return (
      <>
        <Card className="p-4 flex flex-col justify-between gap-3 h-full">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: palette.primarySoft }}
            >
              <CloudSun size={17} color={palette.primary} strokeWidth={2.2} />
            </div>
            <span className="text-sm font-extrabold tracking-tight" style={{ color: palette.text }}>
              {weatherCopy.moduleTitle}
            </span>
          </div>

          <div
            className="rounded-xl border p-3 flex flex-col gap-1"
            style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
          >
            <div className="text-xs font-extrabold" style={{ color: palette.text }}>
              {weatherCopy.setupTitle}
            </div>
            <p className="text-xs leading-relaxed" style={{ color: palette.textSecondary }}>
              {weatherCopy.setupBody}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              data-testid="weather-setup-auto-btn"
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-transform"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              <MapPin size={14} />
              <span>{weatherCopy.useAutoLocationCta}</span>
            </button>
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              data-testid="weather-setup-manual-btn"
              className="min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-transform"
              style={{
                backgroundColor: palette.surface,
                borderColor: palette.border,
                color: palette.primary,
              }}
            >
              <span>{weatherCopy.chooseManualCityCta}</span>
            </button>
          </div>
        </Card>
        {modalNode}
      </>
    );
  }

  // State 2: Location set, but no forecast available (missing web key, offline without cache, or API error)
  if (!activeForecast) {
    const errCode = fetchResult?.errorCode;
    const isMissingKey = errCode === "WEATHER_API_KEY_REQUIRED";
    const isOffline = errCode === "WEATHER_OFFLINE";
    const errDetail = isMissingKey
      ? weatherCopy.missingKeyNotice
      : isOffline
        ? weatherCopy.offlineNoCache
        : weatherCopy.fetchErrorFallback;

    return (
      <>
        <Card className="p-4 flex flex-col justify-between gap-3 h-full">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: palette.warningSoft }}
              >
                <AlertTriangle size={16} color={palette.warning} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold truncate" style={{ color: palette.text }}>
                  {weatherCopy.moduleTitle}
                </div>
                <div className="text-[11px] font-medium truncate" style={{ color: palette.textMuted }}>
                  {locationSubtitle}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="text-xs font-bold cursor-pointer shrink-0"
              style={{ color: palette.primary }}
            >
              {weatherCopy.changeLocationCta}
            </button>
          </div>

          <div
            className="rounded-xl border p-3 flex flex-col gap-1"
            style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
          >
            <div className="text-xs font-extrabold" style={{ color: palette.text }}>
              {weatherCopy.fetchErrorTitle}
            </div>
            <p className="text-xs leading-relaxed" style={{ color: palette.textSecondary }}>
              {errDetail}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadWeather(true)}
              disabled={refreshing}
              className="min-h-[44px] flex-1 px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              <span>{refreshing ? weatherCopy.refreshingLabel : weatherCopy.retryCta}</span>
            </button>
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-extrabold cursor-pointer"
              style={{
                backgroundColor: palette.surface,
                borderColor: palette.border,
                color: palette.text,
              }}
            >
              {weatherCopy.changeLocationCta}
            </button>
          </div>
        </Card>
        {modalNode}
      </>
    );
  }

  // State 3: Forecast loaded (live network OR fresh cache OR offline cache fallback)
  const conditionDescription =
    activeForecast.conditionText || weatherCopy.conditions[activeForecast.condition];
  const updatedText = formatWeatherUpdatedTime(activeForecast.fetchedAt, locale);

  if (isCompact) {
    return (
      <>
        <Card className="p-3.5 flex flex-col justify-between gap-2 h-full">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: palette.primarySoft }}
              >
                <WeatherConditionIcon
                  condition={activeForecast.condition}
                  size={21}
                  color={palette.primary}
                />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="text-xl font-extrabold tabular-nums leading-none"
                    style={{ color: palette.text }}
                  >
                    {activeForecast.currentTempC}°C
                  </span>
                  <span className="text-xs font-extrabold truncate" style={{ color: palette.primary }}>
                    {activeForecast.locationName || locationSubtitle}
                  </span>
                </div>

                <div
                  className="text-[11px] font-medium truncate mt-0.5 tabular-nums"
                  style={{ color: palette.textSecondary }}
                >
                  {conditionDescription} · {weatherCopy.maxTempLabel} {activeForecast.todayMaxC}° /{" "}
                  {weatherCopy.minTempLabel} {activeForecast.todayMinC}° · {weatherCopy.rainProbLabel}{" "}
                  {activeForecast.rainProbabilityPercent}%
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => void loadWeather(true)}
                disabled={refreshing}
                aria-label={weatherCopy.refreshCta}
                className="min-w-[38px] min-h-[38px] rounded-lg border flex items-center justify-center cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: palette.surfaceMuted,
                  borderColor: palette.border,
                  color: palette.primaryMid,
                }}
              >
                <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
              </button>
              <button
                type="button"
                onClick={() => setLocationModalOpen(true)}
                aria-label={weatherCopy.changeLocationCta}
                className="min-w-[38px] min-h-[38px] rounded-lg border flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: palette.surfaceMuted,
                  borderColor: palette.border,
                  color: palette.textSecondary,
                }}
              >
                <MapPin size={15} />
              </button>
            </div>
          </div>

          {statusNotice ? (
            <div
              className="text-[10px] font-bold truncate"
              style={{ color: palette.warning }}
            >
              {statusNotice}
            </div>
          ) : null}
        </Card>
        {modalNode}
      </>
    );
  }

  return (
    <>
      <Card className="p-4 flex flex-col justify-between gap-3 h-full">
        {/* Top bar */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: palette.primarySoft }}
            >
              <WeatherConditionIcon
                condition={activeForecast.condition}
                size={19}
                color={palette.primary}
              />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold tracking-tight truncate" style={{ color: palette.text }}>
                {weatherCopy.moduleTitle}
              </div>
              <div className="text-[11px] font-semibold truncate" style={{ color: palette.textSecondary }}>
                {activeForecast.locationName || locationSubtitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              data-testid="weather-change-location-btn"
              className="min-h-[36px] px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              style={{
                backgroundColor: palette.surfaceMuted,
                borderColor: palette.border,
                color: palette.textSecondary,
              }}
            >
              <MapPin size={12} color={palette.primaryMid} />
              <span>{weatherCopy.changeLocationCta}</span>
            </button>

            <button
              type="button"
              onClick={() => void loadWeather(true)}
              disabled={refreshing}
              aria-label={weatherCopy.refreshCta}
              data-testid="weather-refresh-btn"
              className="min-w-[36px] min-h-[36px] rounded-lg border flex items-center justify-center cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: palette.surfaceMuted,
                borderColor: palette.border,
                color: palette.primary,
              }}
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* Offline / stale notice if applicable */}
        {statusNotice ? (
          <div
            className="rounded-xl border px-3 py-1.5 flex items-center gap-2 text-[11px] font-bold"
            style={{
              backgroundColor: palette.warningSoft,
              borderColor: palette.warning,
              color: palette.text,
            }}
          >
            <AlertTriangle size={13} color={palette.warning} className="shrink-0" />
            <span className="truncate">{statusNotice}</span>
          </div>
        ) : null}

        {/* Current Conditions Hero + Metrics */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-baseline gap-2.5">
            <span
              className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-none tabular-nums"
              style={{ color: palette.text }}
            >
              {activeForecast.currentTempC}°C
            </span>
            <span className="text-xs sm:text-sm font-bold" style={{ color: palette.textSecondary }}>
              {conditionDescription}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
            <span
              className="px-2.5 py-1 rounded-lg border"
              style={{
                backgroundColor: palette.surfaceMuted,
                borderColor: palette.border,
                color: palette.text,
              }}
            >
              {weatherCopy.maxTempLabel} {activeForecast.todayMaxC}° · {weatherCopy.minTempLabel}{" "}
              {activeForecast.todayMinC}°
            </span>
            <span
              className="px-2.5 py-1 rounded-lg border inline-flex items-center gap-1"
              style={{
                backgroundColor: palette.primarySoft,
                borderColor: palette.crestBorder,
                color: palette.primary,
              }}
            >
              <Droplets size={12} />
              <span>{activeForecast.rainProbabilityPercent}%</span>
            </span>
            <span
              className="px-2.5 py-1 rounded-lg border inline-flex items-center gap-1"
              style={{
                backgroundColor: palette.surfaceMuted,
                borderColor: palette.border,
                color: palette.textSecondary,
              }}
            >
              <Wind size={12} />
              <span>{activeForecast.windSpeedKmh} km/h</span>
            </span>
          </div>
        </div>

        {/* Multi-day Forecast Strip */}
        {activeForecast.daily.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <div className="text-[11px] font-bold" style={{ color: palette.textMuted }}>
              {weatherCopy.upcomingDaysTitle}
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5">
              {activeForecast.daily.slice(0, 5).map((day) => (
                <div
                  key={day.dateIso}
                  className="rounded-xl border px-2 py-2 flex flex-col items-center text-center gap-1"
                  style={{
                    backgroundColor: palette.surfaceMuted,
                    borderColor: palette.border,
                  }}
                >
                  <span className="text-[11px] font-extrabold" style={{ color: palette.textSecondary }}>
                    {formatWeatherRelativeDay(day.dateIso, locale)}
                  </span>
                  <WeatherConditionIcon
                    condition={day.condition}
                    size={16}
                    color={palette.primaryMid}
                  />
                  <span className="text-[11px] font-extrabold tabular-nums" style={{ color: palette.text }}>
                    {day.tempMaxC}° / {day.tempMinC}°
                  </span>
                  <span
                    className="text-[10px] font-semibold inline-flex items-center gap-0.5 tabular-nums"
                    style={{ color: palette.primary }}
                  >
                    <Droplets size={10} />
                    <span>{day.rainProbabilityPercent}%</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Footer attribution + last updated */}
        <div
          className="flex items-center justify-between gap-2 text-[10px] font-medium flex-wrap pt-0.5"
          style={{ color: palette.textMuted }}
        >
          <span>{weatherCopy.lastUpdatedLabel(updatedText)}</span>
          <span>{weatherCopy.attributionLabel(activeForecast.providerAttribution)}</span>
        </div>
      </Card>
      {modalNode}
    </>
  );
}
