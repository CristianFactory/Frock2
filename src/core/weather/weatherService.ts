import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import type { KeyValueStore } from "../database/flockRepository";
import type { SupportedLocale } from "../models";
import { AsyncStorage, isNativePlatformRuntime } from "../platform/webStorage";
import type { WeatherConditionKind } from "../../i18n/onboardingAndWeatherCopy";

export const WEATHER_STATE_STORAGE_KEY = "flock:weather_state:v1";
export const WEATHER_CACHE_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours
export const WEATHER_STALE_WARNING_MS = 12 * 60 * 60 * 1000; // 12 hours

export type WeatherDisplayMode = "auto" | "compact" | "expanded";
export type WeatherLocationMode = "auto" | "manual";

export interface WeatherLocation {
  name: string;
  region?: string;
  country?: string;
  latitude: number;
  longitude: number;
  mode: WeatherLocationMode;
}

export interface WeatherDailyItem {
  dateIso: string;
  condition: WeatherConditionKind;
  conditionText?: string;
  tempMinC: number;
  tempMaxC: number;
  rainProbabilityPercent: number;
}

export interface WeatherForecastData {
  providerId: "openweather" | "metno";
  providerAttribution: string;
  fetchedAt: string;
  latitude: number;
  longitude: number;
  locationName: string;
  currentTempC: number;
  condition: WeatherConditionKind;
  conditionText: string;
  todayMinC: number;
  todayMaxC: number;
  rainProbabilityPercent: number;
  windSpeedKmh: number;
  daily: WeatherDailyItem[];
}

export interface PersistedWeatherState {
  version: 1;
  location: WeatherLocation | null;
  forecast: WeatherForecastData | null;
  displayMode: WeatherDisplayMode;
}

export type WeatherErrorCode =
  | "WEATHER_OFFLINE"
  | "WEATHER_API_KEY_REQUIRED"
  | "WEATHER_NETWORK_ERROR"
  | "WEATHER_INVALID_RESPONSE"
  | "WEATHER_LOCATION_DENIED"
  | "WEATHER_LOCATION_UNAVAILABLE";

export class WeatherServiceError extends Error {
  readonly code: WeatherErrorCode;

  constructor(code: WeatherErrorCode, message: string) {
    super(message);
    this.name = "WeatherServiceError";
    this.code = code;
  }
}

export interface HttpResponseLike {
  status: number;
  data: unknown;
}

export interface WeatherServiceDeps {
  httpGet: (url: string, headers?: Record<string, string>) => Promise<HttpResponseLike>;
  getCoords: () => Promise<{ latitude: number; longitude: number }>;
  isOnline: () => boolean;
  isNativePlatform: () => boolean;
  getApiKey: () => string;
  now: () => number;
}

export interface WeatherFetchResult {
  forecast: WeatherForecastData | null;
  source: "network" | "cache" | "offline_cache" | "stale_fallback" | "unconfigured" | "error";
  isStale: boolean;
  errorCode?: WeatherErrorCode;
}

export const DEFAULT_WEATHER_STATE: PersistedWeatherState = {
  version: 1,
  location: null,
  forecast: null,
  displayMode: "auto",
};

function readConfiguredOpenWeatherKey(): string {
  try {
    const raw = import.meta.env.VITE_OPENWEATHER_API_KEY;
    return typeof raw === "string" ? raw.trim() : "";
  } catch {
    return "";
  }
}

async function defaultHttpGet(
  url: string,
  headers?: Record<string, string>
): Promise<HttpResponseLike> {
  if (isNativePlatformRuntime()) {
    const res = await CapacitorHttp.get({
      url,
      headers: headers ?? {},
      connectTimeout: 10000,
      readTimeout: 10000,
    });
    return { status: res.status, data: res.data };
  }

  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 10000) : null;
  try {
    const response = await fetch(url, {
      method: "GET",
      headers,
      signal: controller?.signal,
    });
    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    return { status: response.status, data };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function defaultGetCoords(): Promise<{ latitude: number; longitude: number }> {
  if (isNativePlatformRuntime()) {
    try {
      const perms = await Geolocation.checkPermissions();
      const granted =
        perms.coarseLocation === "granted" || perms.location === "granted";
      if (!granted) {
        const req = await Geolocation.requestPermissions({
          permissions: ["coarseLocation"],
        });
        if (req.coarseLocation !== "granted" && req.location !== "granted") {
          throw new WeatherServiceError(
            "WEATHER_LOCATION_DENIED",
            "Approximate location permission denied"
          );
        }
      }
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: false,
        timeout: 12000,
        maximumAge: 600000,
      });
      return {
        latitude: roundCoord(pos.coords.latitude),
        longitude: roundCoord(pos.coords.longitude),
      };
    } catch (err) {
      if (err instanceof WeatherServiceError) throw err;
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      if (msg.includes("denied") || msg.includes("permission")) {
        throw new WeatherServiceError("WEATHER_LOCATION_DENIED", msg);
      }
      throw new WeatherServiceError(
        "WEATHER_LOCATION_UNAVAILABLE",
        msg || "Unable to retrieve approximate device location"
      );
    }
  }

  if (typeof navigator === "undefined" || !navigator.geolocation) {
    throw new WeatherServiceError(
      "WEATHER_LOCATION_UNAVAILABLE",
      "Browser geolocation unavailable"
    );
  }

  return await new Promise<{ latitude: number; longitude: number }>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: roundCoord(pos.coords.latitude),
          longitude: roundCoord(pos.coords.longitude),
        }),
      (geoErr) => {
        if (geoErr.code === 1) {
          reject(
            new WeatherServiceError(
              "WEATHER_LOCATION_DENIED",
              geoErr.message || "Location permission denied"
            )
          );
          return;
        }
        reject(
          new WeatherServiceError(
            "WEATHER_LOCATION_UNAVAILABLE",
            geoErr.message || "Location unavailable"
          )
        );
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 600000,
      }
    );
  });
}

function defaultIsOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  if (typeof navigator.onLine === "boolean") return navigator.onLine;
  return true;
}

export function roundCoord(val: number): number {
  return Math.round(val * 1000) / 1000;
}

export function coordsMatch(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number }
): boolean {
  return (
    Math.abs(a.latitude - b.latitude) <= 0.03 &&
    Math.abs(a.longitude - b.longitude) <= 0.03
  );
}

export function isForecastFresh(
  forecast: WeatherForecastData | null | undefined,
  location: WeatherLocation | null | undefined,
  nowMs: number,
  ttlMs: number = WEATHER_CACHE_TTL_MS
): boolean {
  if (!forecast || !location) return false;
  if (!coordsMatch(forecast, location)) return false;
  const fetchedMs = Date.parse(forecast.fetchedAt);
  if (!Number.isFinite(fetchedMs)) return false;
  return nowMs - fetchedMs < ttlMs && nowMs >= fetchedMs - 60_000;
}

export function isForecastStale(
  forecast: WeatherForecastData | null | undefined,
  nowMs: number,
  staleMs: number = WEATHER_STALE_WARNING_MS
): boolean {
  if (!forecast) return false;
  const fetchedMs = Date.parse(forecast.fetchedAt);
  if (!Number.isFinite(fetchedMs)) return true;
  return nowMs - fetchedMs >= staleMs;
}

function mapOpenWeatherCodeToKind(code: number): WeatherConditionKind {
  if (code >= 200 && code < 300) return "storm";
  if (code >= 300 && code < 502) return "rain";
  if (code >= 502 && code < 600) return "heavy_rain";
  if (code >= 600 && code < 700) return "snow";
  if (code >= 700 && code < 800) return "fog";
  if (code === 800) return "clear";
  if (code === 801 || code === 802) return "partly_cloudy";
  return "cloudy";
}

function mapMetNoSymbolToKind(symbolCode: string): WeatherConditionKind {
  const s = symbolCode.toLowerCase();
  if (s.includes("thunder")) return "storm";
  if (s.includes("heavyrain")) return "heavy_rain";
  if (s.includes("rain") || s.includes("sleet")) return "rain";
  if (s.includes("snow")) return "snow";
  if (s.includes("fog")) return "fog";
  if (s.includes("clearsky") || s.includes("fair")) return "clear";
  if (s.includes("partlycloudy")) return "partly_cloudy";
  return "cloudy";
}

function toOwmLang(locale: SupportedLocale): string {
  switch (locale) {
    case "es":
      return "es";
    case "fr":
      return "fr";
    case "pt":
      return "pt";
    case "eu":
      return "eu";
    default:
      return "en";
  }
}

function localDateKeyFromUnix(unixSeconds: number, tzOffsetSeconds: number): string {
  const d = new Date((unixSeconds + tzOffsetSeconds) * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function pickRepresentativeCondition(kinds: WeatherConditionKind[]): WeatherConditionKind {
  if (kinds.includes("storm")) return "storm";
  if (kinds.includes("heavy_rain")) return "heavy_rain";
  if (kinds.includes("snow")) return "snow";
  if (kinds.includes("rain")) return "rain";
  if (kinds.includes("fog")) return "fog";
  if (kinds.includes("partly_cloudy")) return "partly_cloudy";
  if (kinds.includes("cloudy")) return "cloudy";
  return "clear";
}

function capitalizeFirst(str: string): string {
  const trimmed = str.trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

interface OwmCurrentPayload {
  main?: { temp?: number; temp_min?: number; temp_max?: number };
  weather?: { id?: number; description?: string }[];
  wind?: { speed?: number };
  name?: string;
}

interface OwmForecastItem {
  dt?: number;
  main?: { temp?: number; temp_min?: number; temp_max?: number };
  weather?: { id?: number; description?: string }[];
  pop?: number;
}

interface OwmForecastPayload {
  city?: { timezone?: number; name?: string };
  list?: OwmForecastItem[];
}

export function parseOpenWeatherResponses(
  currentRaw: unknown,
  forecastRaw: unknown,
  location: WeatherLocation,
  nowMs: number
): WeatherForecastData {
  const current = currentRaw as OwmCurrentPayload | null;
  const forecast = forecastRaw as OwmForecastPayload | null;
  if (
    !current ||
    typeof current.main?.temp !== "number" ||
    !forecast ||
    !Array.isArray(forecast.list)
  ) {
    throw new WeatherServiceError(
      "WEATHER_INVALID_RESPONSE",
      "Incomplete weather response from OpenWeather"
    );
  }

  const tzOffset = typeof forecast.city?.timezone === "number" ? forecast.city.timezone : 0;
  const todayIso = localDateKeyFromUnix(Math.floor(nowMs / 1000), tzOffset);

  const grouped = new Map<
    string,
    {
      temps: number[];
      mins: number[];
      maxs: number[];
      pops: number[];
      kinds: WeatherConditionKind[];
      descriptions: string[];
    }
  >();

  for (const item of forecast.list) {
    if (typeof item.dt !== "number" || typeof item.main?.temp !== "number") continue;
    const dayKey = localDateKeyFromUnix(item.dt, tzOffset);
    const entry = grouped.get(dayKey) ?? {
      temps: [],
      mins: [],
      maxs: [],
      pops: [],
      kinds: [],
      descriptions: [],
    };
    entry.temps.push(item.main.temp);
    entry.mins.push(typeof item.main.temp_min === "number" ? item.main.temp_min : item.main.temp);
    entry.maxs.push(typeof item.main.temp_max === "number" ? item.main.temp_max : item.main.temp);
    entry.pops.push(typeof item.pop === "number" ? Math.round(item.pop * 100) : 0);
    const w0 = item.weather?.[0];
    entry.kinds.push(mapOpenWeatherCodeToKind(w0?.id ?? 800));
    if (w0?.description) entry.descriptions.push(capitalizeFirst(w0.description));
    grouped.set(dayKey, entry);
  }

  const todayGroup = grouped.get(todayIso);
  const currentTempC = Math.round(current.main.temp);
  const todayMinC = Math.round(
    todayGroup
      ? Math.min(current.main.temp_min ?? current.main.temp, ...todayGroup.mins)
      : current.main.temp_min ?? current.main.temp
  );
  const todayMaxC = Math.round(
    todayGroup
      ? Math.max(current.main.temp_max ?? current.main.temp, ...todayGroup.maxs)
      : current.main.temp_max ?? current.main.temp
  );
  const todayRainProb = todayGroup && todayGroup.pops.length > 0 ? Math.max(...todayGroup.pops) : 0;

  const upcomingDays: WeatherDailyItem[] = Array.from(grouped.entries())
    .filter(([dateKey]) => dateKey > todayIso)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, 5)
    .map(([dateIso, g]) => ({
      dateIso,
      condition: pickRepresentativeCondition(g.kinds),
      conditionText: g.descriptions[Math.floor(g.descriptions.length / 2)] ?? g.descriptions[0],
      tempMinC: Math.round(Math.min(...g.mins)),
      tempMaxC: Math.round(Math.max(...g.maxs)),
      rainProbabilityPercent: g.pops.length > 0 ? Math.max(...g.pops) : 0,
    }));

  const currentWeather = current.weather?.[0];
  const windMs = typeof current.wind?.speed === "number" ? current.wind.speed : 0;

  return {
    providerId: "openweather",
    providerAttribution: "OpenWeather (ODbL)",
    fetchedAt: new Date(nowMs).toISOString(),
    latitude: location.latitude,
    longitude: location.longitude,
    locationName: location.name || current.name || forecast.city?.name || "",
    currentTempC,
    condition: mapOpenWeatherCodeToKind(currentWeather?.id ?? 800),
    conditionText: capitalizeFirst(currentWeather?.description ?? ""),
    todayMinC,
    todayMaxC,
    rainProbabilityPercent: todayRainProb,
    windSpeedKmh: Math.round(windMs * 3.6),
    daily: upcomingDays,
  };
}

interface MetNoTimeseriesEntry {
  time?: string;
  data?: {
    instant?: {
      details?: {
        air_temperature?: number;
        wind_speed?: number;
      };
    };
    next_1_hours?: {
      summary?: { symbol_code?: string };
      details?: { precipitation_amount?: number; probability_of_precipitation?: number };
    };
    next_6_hours?: {
      summary?: { symbol_code?: string };
      details?: {
        air_temperature_min?: number;
        air_temperature_max?: number;
        precipitation_amount?: number;
        probability_of_precipitation?: number;
      };
    };
  };
}

export function parseMetNoResponse(
  raw: unknown,
  location: WeatherLocation,
  nowMs: number
): WeatherForecastData {
  const payload = raw as { properties?: { timeseries?: MetNoTimeseriesEntry[] } } | null;
  const series = payload?.properties?.timeseries;
  if (!Array.isArray(series) || series.length === 0) {
    throw new WeatherServiceError(
      "WEATHER_INVALID_RESPONSE",
      "Incomplete weather response from MET Norway"
    );
  }

  const first = series[0];
  const firstTemp = first?.data?.instant?.details?.air_temperature;
  if (typeof firstTemp !== "number") {
    throw new WeatherServiceError(
      "WEATHER_INVALID_RESPONSE",
      "Missing temperature in MET Norway response"
    );
  }

  const todayIso = new Date(nowMs).toISOString().slice(0, 10);
  const grouped = new Map<
    string,
    { mins: number[]; maxs: number[]; rainProbs: number[]; kinds: WeatherConditionKind[] }
  >();

  for (const item of series) {
    if (!item.time) continue;
    const dayKey = item.time.slice(0, 10);
    const instantTemp = item.data?.instant?.details?.air_temperature;
    const sixHours = item.data?.next_6_hours;
    const oneHour = item.data?.next_1_hours;

    const bucket = grouped.get(dayKey) ?? {
      mins: [],
      maxs: [],
      rainProbs: [],
      kinds: [],
    };
    if (typeof instantTemp === "number") {
      bucket.mins.push(instantTemp);
      bucket.maxs.push(instantTemp);
    }
    if (typeof sixHours?.details?.air_temperature_min === "number") {
      bucket.mins.push(sixHours.details.air_temperature_min);
    }
    if (typeof sixHours?.details?.air_temperature_max === "number") {
      bucket.maxs.push(sixHours.details.air_temperature_max);
    }
    const prob =
      sixHours?.details?.probability_of_precipitation ??
      oneHour?.details?.probability_of_precipitation;
    if (typeof prob === "number") {
      bucket.rainProbs.push(Math.round(prob));
    } else {
      const mm =
        sixHours?.details?.precipitation_amount ?? oneHour?.details?.precipitation_amount ?? 0;
      if (mm >= 1.5) bucket.rainProbs.push(80);
      else if (mm >= 0.3) bucket.rainProbs.push(55);
      else if (mm > 0) bucket.rainProbs.push(25);
      else bucket.rainProbs.push(0);
    }
    const sym = sixHours?.summary?.symbol_code ?? oneHour?.summary?.symbol_code ?? "cloudy";
    bucket.kinds.push(mapMetNoSymbolToKind(sym));
    grouped.set(dayKey, bucket);
  }

  const todayBucket = grouped.get(todayIso);
  const firstSym =
    first.data?.next_1_hours?.summary?.symbol_code ??
    first.data?.next_6_hours?.summary?.symbol_code ??
    "cloudy";
  const windMs = first.data?.instant?.details?.wind_speed ?? 0;

  const daily: WeatherDailyItem[] = Array.from(grouped.entries())
    .filter(([dateKey]) => dateKey > todayIso)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, 5)
    .map(([dateIso, b]) => ({
      dateIso,
      condition: pickRepresentativeCondition(b.kinds),
      tempMinC: b.mins.length > 0 ? Math.round(Math.min(...b.mins)) : Math.round(firstTemp),
      tempMaxC: b.maxs.length > 0 ? Math.round(Math.max(...b.maxs)) : Math.round(firstTemp),
      rainProbabilityPercent: b.rainProbs.length > 0 ? Math.max(...b.rainProbs) : 0,
    }));

  return {
    providerId: "metno",
    providerAttribution: "MET Norway (CC BY 4.0)",
    fetchedAt: new Date(nowMs).toISOString(),
    latitude: location.latitude,
    longitude: location.longitude,
    locationName: location.name,
    currentTempC: Math.round(firstTemp),
    condition: mapMetNoSymbolToKind(firstSym),
    conditionText: "",
    todayMinC:
      todayBucket && todayBucket.mins.length > 0
        ? Math.round(Math.min(...todayBucket.mins))
        : Math.round(firstTemp),
    todayMaxC:
      todayBucket && todayBucket.maxs.length > 0
        ? Math.round(Math.max(...todayBucket.maxs))
        : Math.round(firstTemp),
    rainProbabilityPercent:
      todayBucket && todayBucket.rainProbs.length > 0 ? Math.max(...todayBucket.rainProbs) : 0,
    windSpeedKmh: Math.round(windMs * 3.6),
    daily,
  };
}

export class WeatherService {
  private store: KeyValueStore;
  private deps: WeatherServiceDeps;
  private listeners = new Set<(state: PersistedWeatherState) => void>();
  private inFlightFetch: Promise<WeatherFetchResult> | null = null;

  constructor(store: KeyValueStore = AsyncStorage, deps?: Partial<WeatherServiceDeps>) {
    this.store = store;
    this.deps = {
      httpGet: deps?.httpGet ?? defaultHttpGet,
      getCoords: deps?.getCoords ?? defaultGetCoords,
      isOnline: deps?.isOnline ?? defaultIsOnline,
      isNativePlatform: deps?.isNativePlatform ?? isNativePlatformRuntime,
      getApiKey: deps?.getApiKey ?? readConfiguredOpenWeatherKey,
      now: deps?.now ?? (() => Date.now()),
    };
  }

  subscribe(listener: (state: PersistedWeatherState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(state: PersistedWeatherState): void {
    for (const listener of this.listeners) {
      listener(state);
    }
  }

  async getState(): Promise<PersistedWeatherState> {
    const raw = await this.store.getItem(WEATHER_STATE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_WEATHER_STATE };
    try {
      const parsed = JSON.parse(raw) as Partial<PersistedWeatherState>;
      const displayMode: WeatherDisplayMode =
        parsed.displayMode === "compact" ||
        parsed.displayMode === "expanded" ||
        parsed.displayMode === "auto"
          ? parsed.displayMode
          : "auto";
      return {
        version: 1,
        location: parsed.location ?? null,
        forecast: parsed.forecast ?? null,
        displayMode,
      };
    } catch {
      return { ...DEFAULT_WEATHER_STATE };
    }
  }

  private async saveState(state: PersistedWeatherState): Promise<PersistedWeatherState> {
    await this.store.setItem(WEATHER_STATE_STORAGE_KEY, JSON.stringify(state));
    this.emit(state);
    return state;
  }

  async setDisplayMode(displayMode: WeatherDisplayMode): Promise<PersistedWeatherState> {
    const current = await this.getState();
    return this.saveState({ ...current, displayMode });
  }

  async setManualLocation(
    location: Omit<WeatherLocation, "mode">
  ): Promise<PersistedWeatherState> {
    const current = await this.getState();
    const nextLoc: WeatherLocation = {
      ...location,
      latitude: roundCoord(location.latitude),
      longitude: roundCoord(location.longitude),
      mode: "manual",
    };
    const keepForecast =
      current.forecast && coordsMatch(current.forecast, nextLoc) ? current.forecast : null;
    return this.saveState({
      ...current,
      location: nextLoc,
      forecast: keepForecast,
    });
  }

  hasOpenWeatherKey(): boolean {
    return this.deps.getApiKey().length > 0;
  }

  canFetchLiveWeather(): boolean {
    return this.hasOpenWeatherKey() || this.deps.isNativePlatform();
  }

  async detectAutoLocation(locale: SupportedLocale): Promise<WeatherLocation> {
    if (!this.deps.isOnline()) {
      throw new WeatherServiceError(
        "WEATHER_OFFLINE",
        "Internet connection required to detect and resolve locality"
      );
    }
    const coords = await this.deps.getCoords();
    const nameInfo = await this.reverseGeocode(coords.latitude, coords.longitude, locale);
    const location: WeatherLocation = {
      name: nameInfo.name,
      region: nameInfo.region,
      country: nameInfo.country,
      latitude: coords.latitude,
      longitude: coords.longitude,
      mode: "auto",
    };
    const current = await this.getState();
    const keepForecast =
      current.forecast && coordsMatch(current.forecast, location) ? current.forecast : null;
    await this.saveState({
      ...current,
      location,
      forecast: keepForecast,
    });
    return location;
  }

  async reverseGeocode(
    latitude: number,
    longitude: number,
    locale: SupportedLocale
  ): Promise<{ name: string; region?: string; country?: string }> {
    const apiKey = this.deps.getApiKey();
    if (apiKey) {
      try {
        const res = await this.deps.httpGet(
          `https://api.openweathermap.org/geo/1.0/reverse?lat=${latitude}&lon=${longitude}&limit=1&appid=${encodeURIComponent(
            apiKey
          )}`
        );
        if (res.status >= 200 && res.status < 300 && Array.isArray(res.data) && res.data[0]) {
          const item = res.data[0] as {
            name?: string;
            state?: string;
            country?: string;
            local_names?: Record<string, string>;
          };
          const localized = item.local_names?.[locale] || item.name;
          if (localized) {
            return {
              name: localized,
              region: item.state,
              country: item.country,
            };
          }
        }
      } catch {
        // Fall through to BigDataCloud client reverse geocoder
      }
    }

    try {
      const bdcRes = await this.deps.httpGet(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=${toOwmLang(
          locale
        )}`
      );
      if (bdcRes.status >= 200 && bdcRes.status < 300 && bdcRes.data && typeof bdcRes.data === "object") {
        const d = bdcRes.data as {
          city?: string;
          locality?: string;
          principalSubdivision?: string;
          countryCode?: string;
        };
        const name = d.city || d.locality || d.principalSubdivision;
        if (name) {
          return {
            name,
            region: d.principalSubdivision,
            country: d.countryCode,
          };
        }
      }
    } catch {
      // Fallback safely to formatted approximate coordinates label
    }

    return {
      name: `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,
    };
  }

  async searchLocations(query: string, _locale: SupportedLocale): Promise<WeatherLocation[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) return [];
    if (!this.deps.isOnline()) {
      throw new WeatherServiceError("WEATHER_OFFLINE", "Offline");
    }
    const apiKey = this.deps.getApiKey();
    if (!apiKey) {
      throw new WeatherServiceError(
        "WEATHER_API_KEY_REQUIRED",
        "OpenWeather API key is required for locality search"
      );
    }

    const res = await this.deps.httpGet(
      `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(
        trimmed
      )}&limit=6&appid=${encodeURIComponent(apiKey)}`
    );
    if (res.status === 401 || res.status === 403) {
      throw new WeatherServiceError("WEATHER_API_KEY_REQUIRED", "Invalid API key");
    }
    if (res.status < 200 || res.status >= 300 || !Array.isArray(res.data)) {
      throw new WeatherServiceError("WEATHER_NETWORK_ERROR", "Locality search failed");
    }

    const dedup = new Set<string>();
    const results: WeatherLocation[] = [];
    for (const rawItem of res.data) {
      const item = rawItem as {
        name?: string;
        state?: string;
        country?: string;
        lat?: number;
        lon?: number;
      };
      if (
        typeof item.name !== "string" ||
        typeof item.lat !== "number" ||
        typeof item.lon !== "number"
      ) {
        continue;
      }
      const key = `${item.name}|${item.state ?? ""}|${item.country ?? ""}`;
      if (dedup.has(key)) continue;
      dedup.add(key);
      results.push({
        name: item.name,
        region: item.state,
        country: item.country,
        latitude: roundCoord(item.lat),
        longitude: roundCoord(item.lon),
        mode: "manual",
      });
    }
    return results;
  }

  async getForecastForDashboard(
    locale: SupportedLocale,
    options?: { forceRefresh?: boolean }
  ): Promise<WeatherFetchResult> {
    const nowMs = this.deps.now();
    const state = await this.getState();

    if (!state.location) {
      return {
        forecast: null,
        source: "unconfigured",
        isStale: false,
      };
    }

    const cached = state.forecast;
    const stale = isForecastStale(cached, nowMs);

    if (!options?.forceRefresh && isForecastFresh(cached, state.location, nowMs)) {
      return {
        forecast: cached,
        source: "cache",
        isStale: stale,
      };
    }

    if (!this.deps.isOnline()) {
      return {
        forecast: cached,
        source: "offline_cache",
        isStale: stale,
        errorCode: "WEATHER_OFFLINE",
      };
    }

    if (this.inFlightFetch) {
      return this.inFlightFetch;
    }

    this.inFlightFetch = this.fetchFromProvider(state.location, locale, cached, nowMs).finally(
      () => {
        this.inFlightFetch = null;
      }
    );

    return this.inFlightFetch;
  }

  private async fetchFromProvider(
    location: WeatherLocation,
    locale: SupportedLocale,
    cached: WeatherForecastData | null,
    nowMs: number
  ): Promise<WeatherFetchResult> {
    const apiKey = this.deps.getApiKey();
    const staleCached = isForecastStale(cached, nowMs);

    try {
      let freshForecast: WeatherForecastData | null = null;
      if (apiKey) {
        const lang = toOwmLang(locale);
        const [currentRes, forecastRes] = await Promise.all([
          this.deps.httpGet(
            `https://api.openweathermap.org/data/2.5/weather?lat=${location.latitude}&lon=${
              location.longitude
            }&units=metric&lang=${lang}&appid=${encodeURIComponent(apiKey)}`
          ),
          this.deps.httpGet(
            `https://api.openweathermap.org/data/2.5/forecast?lat=${location.latitude}&lon=${
              location.longitude
            }&units=metric&lang=${lang}&appid=${encodeURIComponent(apiKey)}`
          ),
        ]);

        const authRejected =
          currentRes.status === 401 ||
          currentRes.status === 403 ||
          forecastRes.status === 401 ||
          forecastRes.status === 403;

        if (authRejected) {
          if (!this.deps.isNativePlatform()) {
            throw new WeatherServiceError(
              "WEATHER_API_KEY_REQUIRED",
              "OpenWeather API key rejected"
            );
          }
        } else if (
          currentRes.status < 200 ||
          currentRes.status >= 300 ||
          forecastRes.status < 200 ||
          forecastRes.status >= 300
        ) {
          throw new WeatherServiceError(
            "WEATHER_NETWORK_ERROR",
            `Weather request failed (${currentRes.status}/${forecastRes.status})`
          );
        } else {
          freshForecast = parseOpenWeatherResponses(
            currentRes.data,
            forecastRes.data,
            location,
            nowMs
          );
        }
      }

      if (!freshForecast && this.deps.isNativePlatform()) {
        const res = await this.deps.httpGet(
          `https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${location.latitude.toFixed(
            4
          )}&lon=${location.longitude.toFixed(4)}`,
          {
            "User-Agent": "OILOAK/1.0 (https://app.oiloak.android; app.oiloak.android)",
          }
        );
        if (res.status < 200 || res.status >= 300) {
          throw new WeatherServiceError(
            "WEATHER_NETWORK_ERROR",
            `MET Norway request failed (${res.status})`
          );
        }
        freshForecast = parseMetNoResponse(res.data, location, nowMs);
      } else if (!freshForecast) {
        throw new WeatherServiceError(
          "WEATHER_API_KEY_REQUIRED",
          "Configure VITE_OPENWEATHER_API_KEY for web weather forecasts"
        );
      }

      const latestState = await this.getState();
      await this.saveState({
        ...latestState,
        forecast: freshForecast,
      });

      return {
        forecast: freshForecast,
        source: "network",
        isStale: false,
      };
    } catch (err) {
      const code =
        err instanceof WeatherServiceError ? err.code : "WEATHER_NETWORK_ERROR";
      if (cached) {
        return {
          forecast: cached,
          source: "stale_fallback",
          isStale: staleCached,
          errorCode: code,
        };
      }
      return {
        forecast: null,
        source: "error",
        isStale: false,
        errorCode: code,
      };
    }
  }
}

export const weatherService = new WeatherService(AsyncStorage);

export function formatWeatherRelativeDay(
  dateIso: string,
  locale: SupportedLocale
): string {
  try {
    const d = new Date(`${dateIso}T12:00:00Z`);
    const tag =
      locale === "es"
        ? "es-ES"
        : locale === "fr"
          ? "fr-FR"
          : locale === "eu"
            ? "eu-ES"
            : locale === "pt"
              ? "pt-PT"
              : "en-US";
    const label = new Intl.DateTimeFormat(tag, { weekday: "short", timeZone: "UTC" }).format(d);
    return capitalizeFirst(label.replace(/\.$/, ""));
  } catch {
    return dateIso.slice(5);
  }
}

export function formatWeatherUpdatedTime(
  isoString: string,
  locale: SupportedLocale
): string {
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return isoString;
    const tag =
      locale === "es"
        ? "es-ES"
        : locale === "fr"
          ? "fr-FR"
          : locale === "eu"
            ? "eu-ES"
            : locale === "pt"
              ? "pt-PT"
              : "en-US";
    return new Intl.DateTimeFormat(tag, {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return isoString.slice(0, 16);
  }
}

export function isAndroidNativeBuild(): boolean {
  try {
    return typeof window !== "undefined" && Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
  } catch {
    return false;
  }
}
