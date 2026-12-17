import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  MapPin,
  Navigation,
  Search,
} from "lucide-react";
import React, { useEffect, useState } from "react";
import type { SupportedLocale } from "../../core/models";
import {
  WeatherServiceError,
  weatherService,
  type WeatherLocation,
  type WeatherService,
} from "../../core/weather/weatherService";
import { getOnboardingAndWeatherCopy } from "../../i18n/onboardingAndWeatherCopy";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { FormField, ModalSheet, useInputStyle } from "../ui/ModalSheet";

interface WeatherLocationModalProps {
  visible: boolean;
  locale: SupportedLocale;
  currentLocation: WeatherLocation | null;
  onLocationSelected: () => Promise<void> | void;
  onClose: () => void;
  service?: WeatherService;
}

export function WeatherLocationModal({
  visible,
  locale,
  currentLocation,
  onLocationSelected,
  onClose,
  service = weatherService,
}: WeatherLocationModalProps) {
  const { palette } = useFlockTheme();
  const inputStyle = useInputStyle();
  const weatherCopy = getOnboardingAndWeatherCopy(locale).weather;
  const locCopy = weatherCopy.locationModal;

  const [locating, setLocating] = useState(false);
  const [autoNotice, setAutoNotice] = useState<string | null>(null);
  const [autoDenied, setAutoDenied] = useState(false);

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<WeatherLocation[]>([]);
  const [searchFeedback, setSearchFeedback] = useState<string | null>(null);
  const [searchSearched, setSearchSearched] = useState(false);

  const [coordsOpen, setCoordsOpen] = useState(false);
  const [manualName, setManualName] = useState("");
  const [manualLat, setManualLat] = useState("");
  const [manualLon, setManualLon] = useState("");
  const [coordsError, setCoordsError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) {
      setLocating(false);
      setAutoNotice(null);
      setAutoDenied(false);
      setSearchFeedback(null);
      setCoordsError(null);
      return;
    }
    if (currentLocation?.mode === "manual") {
      setManualName(currentLocation.name);
      setManualLat(String(currentLocation.latitude));
      setManualLon(String(currentLocation.longitude));
    }
  }, [currentLocation, visible]);

  const handleRequestAuto = async () => {
    setLocating(true);
    setAutoNotice(null);
    setAutoDenied(false);
    try {
      await service.detectAutoLocation(locale);
      await onLocationSelected();
      onClose();
    } catch (err) {
      if (err instanceof WeatherServiceError) {
        if (err.code === "WEATHER_LOCATION_DENIED") {
          setAutoDenied(true);
          setAutoNotice(locCopy.permissionDeniedNotice);
        } else if (err.code === "WEATHER_OFFLINE") {
          setAutoNotice(weatherCopy.offlineNoCache);
        } else {
          setAutoNotice(weatherCopy.fetchErrorFallback);
        }
      } else {
        setAutoNotice(weatherCopy.fetchErrorFallback);
      }
    } finally {
      setLocating(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    setSearching(true);
    setSearchFeedback(null);
    setSearchSearched(false);
    try {
      const results = await service.searchLocations(trimmed, locale);
      setSearchResults(results);
      setSearchSearched(true);
    } catch (err) {
      setSearchResults([]);
      if (err instanceof WeatherServiceError) {
        if (err.code === "WEATHER_API_KEY_REQUIRED") {
          setSearchFeedback(locCopy.searchRequiresKeyNote);
          setCoordsOpen(true);
        } else if (err.code === "WEATHER_OFFLINE") {
          setSearchFeedback(weatherCopy.offlineNoCache);
        } else {
          setSearchFeedback(weatherCopy.fetchErrorFallback);
        }
      } else {
        setSearchFeedback(weatherCopy.fetchErrorFallback);
      }
    } finally {
      setSearching(false);
    }
  };

  const handlePickResult = async (item: WeatherLocation) => {
    setSaving(true);
    try {
      await service.setManualLocation({
        name: item.name,
        region: item.region,
        country: item.country,
        latitude: item.latitude,
        longitude: item.longitude,
      });
      await onLocationSelected();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveManualCoords = async (e: React.FormEvent) => {
    e.preventDefault();
    setCoordsError(null);
    const trimmedName = manualName.trim();
    const lat = Number.parseFloat(manualLat.replace(",", "."));
    const lon = Number.parseFloat(manualLon.replace(",", "."));
    if (
      !trimmedName ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      setCoordsError(locCopy.invalidCoordsError);
      return;
    }
    setSaving(true);
    try {
      await service.setManualLocation({
        name: trimmedName,
        latitude: lat,
        longitude: lon,
      });
      await onLocationSelected();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      title={locCopy.title}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-extrabold cursor-pointer"
          style={{
            backgroundColor: palette.primary,
            color: palette.onPrimary,
          }}
        >
          {locCopy.doneCta}
        </button>
      }
    >
      {/* Active location pill */}
      {currentLocation ? (
        <div
          className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2"
          style={{
            backgroundColor: palette.primarySoft,
            borderColor: palette.crestBorder,
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <MapPin size={15} color={palette.primary} className="shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-bold" style={{ color: palette.primary }}>
                {locCopy.activeLocationLabel}
              </div>
              <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
                {currentLocation.name}
                {currentLocation.region || currentLocation.country
                  ? ` · ${[currentLocation.region, currentLocation.country]
                      .filter(Boolean)
                      .join(", ")}`
                  : ""}
              </div>
            </div>
          </div>
          <span
            className="text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0"
            style={{
              backgroundColor: palette.surface,
              color: palette.primary,
            }}
          >
            {currentLocation.mode === "auto" ? locCopy.autoTag : locCopy.manualTag}
          </span>
        </div>
      ) : null}

      {/* Section 1: Automatic Approximate Location (Explicit pre-permission notice) */}
      <div
        className="rounded-2xl border p-3.5 flex flex-col gap-2.5"
        style={{
          backgroundColor: palette.surfaceMuted,
          borderColor: palette.border,
        }}
      >
        <div className="flex items-center gap-2">
          <Navigation size={15} color={palette.primaryMid} className="shrink-0" />
          <span className="text-xs font-extrabold" style={{ color: palette.text }}>
            {locCopy.autoSectionTitle}
          </span>
        </div>

        <p className="text-xs leading-relaxed" style={{ color: palette.textSecondary }}>
          {locCopy.autoExplanation}
        </p>

        {autoNotice ? (
          <div
            role="alert"
            className="rounded-xl border px-3 py-2 text-xs font-semibold flex items-start gap-2"
            style={{
              backgroundColor: autoDenied ? palette.warningSoft : palette.dangerSoft,
              borderColor: autoDenied ? palette.warning : palette.danger,
              color: palette.text,
            }}
          >
            <AlertCircle
              size={15}
              color={autoDenied ? palette.warning : palette.danger}
              className="shrink-0 mt-0.5"
            />
            <span>{autoNotice}</span>
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => void handleRequestAuto()}
          disabled={locating || saving}
          data-testid="weather-detect-auto-btn"
          className="min-h-[44px] w-full px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.98] transition-transform"
          style={{
            backgroundColor: palette.primary,
            color: palette.onPrimary,
          }}
        >
          {locating ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              <span>{locCopy.locatingLabel}</span>
            </>
          ) : (
            <>
              <Navigation size={15} />
              <span>{locCopy.requestAutoCta}</span>
            </>
          )}
        </button>
      </div>

      {/* Section 2: Manual City / Town Search */}
      <div
        className="rounded-2xl border p-3.5 flex flex-col gap-2.5"
        style={{
          backgroundColor: palette.surfaceMuted,
          borderColor: palette.border,
        }}
      >
        <div className="flex items-center gap-2">
          <Search size={15} color={palette.primaryMid} className="shrink-0" />
          <span className="text-xs font-extrabold" style={{ color: palette.text }}>
            {locCopy.manualSectionTitle}
          </span>
        </div>

        <form onSubmit={(e) => void handleSearch(e)} className="flex items-center gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={locCopy.searchPlaceholder}
            className="flex-1 min-h-[44px] rounded-xl border px-3 py-2 text-sm outline-none"
            style={inputStyle}
          />
          <button
            type="submit"
            disabled={searching || query.trim().length < 2}
            className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50 shrink-0"
            style={{
              backgroundColor: palette.primary,
              color: palette.onPrimary,
            }}
          >
            {searching ? locCopy.searchingLabel : locCopy.searchButton}
          </button>
        </form>

        {searchFeedback ? (
          <div
            className="rounded-xl border px-3 py-2 text-xs leading-relaxed"
            style={{
              backgroundColor: palette.surface,
              borderColor: palette.border,
              color: palette.textSecondary,
            }}
          >
            {searchFeedback}
          </div>
        ) : null}

        {searchResults.length > 0 ? (
          <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
            {searchResults.map((item, idx) => {
              const subtitle = [item.region, item.country].filter(Boolean).join(", ");
              const selected =
                currentLocation &&
                currentLocation.name === item.name &&
                Math.abs(currentLocation.latitude - item.latitude) < 0.02 &&
                Math.abs(currentLocation.longitude - item.longitude) < 0.02;
              return (
                <button
                  key={`${item.name}-${item.latitude}-${item.longitude}-${idx}`}
                  type="button"
                  disabled={saving}
                  onClick={() => void handlePickResult(item)}
                  className="min-h-[44px] w-full rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                  style={{
                    backgroundColor: selected ? palette.primarySoft : palette.surface,
                    borderColor: selected ? palette.primary : palette.border,
                  }}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
                      {item.name}
                    </div>
                    {subtitle ? (
                      <div className="text-[11px] truncate" style={{ color: palette.textMuted }}>
                        {subtitle}
                      </div>
                    ) : null}
                  </div>
                  {selected ? (
                    <Check size={15} color={palette.primary} className="shrink-0" />
                  ) : (
                    <MapPin size={14} color={palette.textMuted} className="shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        ) : searchSearched ? (
          <p className="text-xs" style={{ color: palette.textMuted }}>
            {locCopy.noResults}
          </p>
        ) : null}

        {/* Section 3: Collapsible Manual Coordinates Fallback */}
        <button
          type="button"
          onClick={() => setCoordsOpen((prev) => !prev)}
          className="self-start inline-flex items-center gap-1.5 text-xs font-bold py-1 cursor-pointer"
          style={{ color: palette.primary }}
        >
          {coordsOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          <span>{locCopy.manualCoordsToggle}</span>
        </button>

        {coordsOpen ? (
          <form
            onSubmit={(e) => void handleSaveManualCoords(e)}
            className="rounded-xl border p-3 flex flex-col gap-2.5"
            style={{ backgroundColor: palette.surface, borderColor: palette.border }}
          >
            <div className="text-xs font-extrabold" style={{ color: palette.text }}>
              {locCopy.manualCoordsTitle}
            </div>

            <FormField label={locCopy.manualLocalityLabel}>
              <input
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder={locCopy.searchPlaceholder}
                className="min-h-[42px] rounded-xl border px-3 py-2 text-sm outline-none"
                style={inputStyle}
              />
            </FormField>

            <div className="grid grid-cols-2 gap-2">
              <FormField label={locCopy.manualLatLabel}>
                <input
                  type="text"
                  inputMode="decimal"
                  value={manualLat}
                  onChange={(e) => setManualLat(e.target.value)}
                  placeholder="40.95"
                  className="min-h-[42px] rounded-xl border px-3 py-2 text-sm outline-none tabular-nums"
                  style={inputStyle}
                />
              </FormField>

              <FormField label={locCopy.manualLonLabel}>
                <input
                  type="text"
                  inputMode="decimal"
                  value={manualLon}
                  onChange={(e) => setManualLon(e.target.value)}
                  placeholder="-4.12"
                  className="min-h-[42px] rounded-xl border px-3 py-2 text-sm outline-none tabular-nums"
                  style={inputStyle}
                />
              </FormField>
            </div>

            {coordsError ? (
              <p className="text-xs font-semibold" style={{ color: palette.danger }}>
                {coordsError}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={saving}
              data-testid="weather-save-manual-coords"
              className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer self-start"
              style={{
                backgroundColor: palette.primary,
                color: palette.onPrimary,
              }}
            >
              {locCopy.saveManualCoordsCta}
            </button>
          </form>
        ) : null}
      </div>
    </ModalSheet>
  );
}
