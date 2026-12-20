import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  moveDashboardModule,
  reorderDashboardModule,
  resetDashboardLayout,
  resolveDashboardComposition,
  setDashboardCardSize,
  toggleDashboardModule,
} from "../../dashboard/dashboardLayout";
import { KeyValueEggRepository } from "../../database/eggRepository";
import { KeyValueFlockRepository, type KeyValueStore } from "../../database/flockRepository";
import { WebFlockStorage } from "../../database/flockStorage";
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_DASHBOARD_LAYOUT,
  type SupportedLocale,
} from "../../models/settings";
import { getOnboardingAndWeatherCopy } from "../../../i18n/onboardingAndWeatherCopy";
import {
  WEATHER_CACHE_TTL_MS,
  WEATHER_STALE_WARNING_MS,
  WeatherService,
  WeatherServiceError,
} from "../weatherService";

function createMemoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    async getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    async setItem(key: string, value: string) {
      data.set(key, value);
    },
  };
}

function makeOwmCurrentFixture(temp = 21.6) {
  return {
    name: "Segovia",
    main: { temp, temp_min: 18.2, temp_max: 24.4 },
    weather: [{ id: 801, description: "algo de nubes" }],
    wind: { speed: 4.5 },
  };
}

function makeOwmForecastFixture(baseUnixSec: number) {
  const list = [];
  // Today + next 4 days at 12:00 UTC
  for (let d = 0; d <= 4; d += 1) {
    list.push({
      dt: baseUnixSec + d * 86400,
      main: { temp: 18 + d, temp_min: 10 + d, temp_max: 23 + d },
      weather: [{ id: d === 2 ? 500 : 800, description: d === 2 ? "lluvia ligera" : "despejado" }],
      pop: d === 2 ? 0.65 : 0.1,
    });
  }
  return {
    city: { timezone: 3600, name: "Segovia" },
    list,
  };
}

function makeMetNoFixture(baseIsoDateMs: number) {
  const timeseries = [];
  for (let d = 0; d <= 4; d += 1) {
    const iso = new Date(baseIsoDateMs + d * 86400 * 1000).toISOString();
    timeseries.push({
      time: iso,
      data: {
        instant: {
          details: { air_temperature: 17.4 + d, wind_speed: 3.2 },
        },
        next_1_hours: {
          summary: { symbol_code: d === 1 ? "rain" : "clearsky_day" },
          details: { precipitation_amount: d === 1 ? 1.8 : 0 },
        },
        next_6_hours: {
          summary: { symbol_code: d === 1 ? "rain" : "fair_day" },
          details: {
            air_temperature_min: 11 + d,
            air_temperature_max: 22 + d,
            precipitation_amount: d === 1 ? 2.1 : 0,
            probability_of_precipitation: d === 1 ? 75 : 5,
          },
        },
      },
    });
  }
  return { properties: { timeseries } };
}

describe("OILOAK Interactive Welcome Guide & Modular Weather", () => {
  it("1. Shows Welcome Guide only on first launch and persists completion/skip across restarts without altering farm data", async () => {
    const store = createMemoryStore();
    const storage1 = new WebFlockStorage(store);
    const flock = new KeyValueFlockRepository(store);
    const eggs = new KeyValueEggRepository(store);

    const initialSettings = await storage1.getSettings();
    assert.equal(initialSettings.welcomeGuideCompleted, false);

    // Seed real farm data before completing welcome guide / replay
    const coop = await flock.createCoop({
      name: "Gallinero Norte",
      capacity: 15,
      managementMode: "group",
    });
    await eggs.createCollection({
      collectedAt: "2026-12-16",
      quantity: 12,
      coopId: coop.id,
    });

    // Completing OR skipping persists welcomeGuideCompleted = true
    await storage1.saveSettings({
      ...initialSettings,
      locale: "es",
      welcomeGuideCompleted: true,
    });

    // Simulated restart reading from persistent storage
    const storage2 = new WebFlockStorage(store);
    const relaunchedSettings = await storage2.getSettings();
    assert.equal(relaunchedSettings.welcomeGuideCompleted, true);
    assert.equal(relaunchedSettings.locale, "es");

    // Verify existing farm records remain completely untouched
    assert.equal((await flock.listCoops(false)).length, 1);
    assert.equal((await eggs.listCollections({ includeDemo: false })).length, 1);
  });

  it("2. Provides all 9 localized Welcome Guide screens & weather UI copy in all 5 languages", () => {
    const locales: SupportedLocale[] = ["es", "en", "fr", "eu", "pt"];
    const expectedIds = [
      "welcome",
      "eggs",
      "hens",
      "sales",
      "weather",
      "modules",
      "display_size",
      "collection",
      "start",
    ];

    for (const loc of locales) {
      const copy = getOnboardingAndWeatherCopy(loc);
      assert.equal(copy.welcome.slides.length, 9);
      assert.deepEqual(
        copy.welcome.slides.map((s) => s.id),
        expectedIds
      );
      for (const slide of copy.welcome.slides) {
        assert.ok(slide.title.length > 0, `${loc}.${slide.id}.title`);
        assert.ok(slide.description.length > 0, `${loc}.${slide.id}.description`);
        assert.ok(slide.bullets.length >= 2, `${loc}.${slide.id}.bullets`);
      }
      assert.ok(copy.welcome.skipCta.length > 0);
      assert.ok(copy.welcome.startCta.length > 0);
      assert.ok(copy.welcome.settingsOpenButton.length > 0);
      assert.ok(copy.weather.moduleTitle.length > 0);
      assert.ok(copy.weather.locationModal.autoExplanation.length > 0);
    }
  });

  it("3. Supports modular Weather customization (toggle, reorder, compact/expanded display, mandatory collection untouched)", async () => {
    const store = createMemoryStore();
    const weather = new WeatherService(store);

    // Initially displayMode = "auto" and weather is visible in simple layout
    const initialComposition = resolveDashboardComposition(DEFAULT_DASHBOARD_LAYOUT);
    assert.ok(initialComposition.customizableModules.includes("weather"));
    assert.deepEqual(initialComposition.mandatorySections, [
      "weekly_challenge",
      "chicken_collection",
    ]);

    // Hide weather -> only user-selected modules remain, mandatory showcase remains intact
    const hidden = toggleDashboardModule(DEFAULT_DASHBOARD_LAYOUT, "weather").config;
    assert.equal(resolveDashboardComposition(hidden).customizableModules.includes("weather"), false);
    assert.deepEqual(resolveDashboardComposition(hidden).mandatorySections, [
      "weekly_challenge",
      "chicken_collection",
    ]);

    // Reorder weather up/down and set compact vs expanded display
    const movedUp = moveDashboardModule(DEFAULT_DASHBOARD_LAYOUT, "weather", "up");
    assert.equal(movedUp.order[0], "weather");

    const draggedDown = reorderDashboardModule(movedUp, "weather", "my_hens");
    assert.ok(draggedDown.order.indexOf("weather") > draggedDown.order.indexOf("egg_collection"));

    const compactPanel = setDashboardCardSize(draggedDown, "compact");
    assert.equal(compactPanel.cardSize, "compact");

    await weather.setDisplayMode("expanded");
    assert.equal((await weather.getState()).displayMode, "expanded");
    await weather.setDisplayMode("compact");
    assert.equal((await weather.getState()).displayMode, "compact");

    // Resetting layout brings weather back in simple defaults
    const restored = resetDashboardLayout();
    assert.ok(resolveDashboardComposition(restored).customizableModules.includes("weather"));
  });

  it("4. Caches forecast for 3 hours, deduplicates concurrent fetches, and refreshes on manual forceRefresh", async () => {
    const store = createMemoryStore();
    let clockMs = Date.parse("2026-12-16T10:00:00Z");
    let httpCallCount = 0;

    const service = new WeatherService(store, {
      isOnline: () => true,
      isNativePlatform: () => false,
      getApiKey: () => "test-owm-key",
      now: () => clockMs,
      httpGet: async (url) => {
        httpCallCount += 1;
        if (url.includes("/data/2.5/weather")) {
          return { status: 200, data: makeOwmCurrentFixture(21.5) };
        }
        if (url.includes("/data/2.5/forecast")) {
          return { status: 200, data: makeOwmForecastFixture(Math.floor(clockMs / 1000)) };
        }
        return { status: 404, data: null };
      },
    });

    await service.setManualLocation({
      name: "Segovia",
      country: "ES",
      latitude: 40.9429,
      longitude: -4.1088,
    });

    // Two concurrent fetches -> deduplicated into 1 parallel round (2 HTTP calls: weather + forecast)
    const [resA, resB] = await Promise.all([
      service.getForecastForDashboard("es"),
      service.getForecastForDashboard("es"),
    ]);
    assert.equal(resA.source, "network");
    assert.equal(resB.source, "network");
    assert.equal(resA.forecast?.currentTempC, 22);
    assert.equal(resA.forecast?.locationName, "Segovia");
    assert.equal(resA.forecast?.daily.length, 4);
    assert.equal(httpCallCount, 2);

    // Within 3-hour TTL (e.g. +1 hour) -> served strictly from cache without network
    clockMs += 60 * 60 * 1000;
    const cachedRes = await service.getForecastForDashboard("es");
    assert.equal(cachedRes.source, "cache");
    assert.equal(cachedRes.isStale, false);
    assert.equal(httpCallCount, 2);

    // Manual forceRefresh bypasses TTL cleanly
    const refreshed = await service.getForecastForDashboard("es", { forceRefresh: true });
    assert.equal(refreshed.source, "network");
    assert.equal(httpCallCount, 4);

    // Advance past 3h TTL -> refreshes automatically from network
    clockMs += WEATHER_CACHE_TTL_MS + 1000;
    const expiredRes = await service.getForecastForDashboard("es");
    assert.equal(expiredRes.source, "network");
    assert.equal(httpCallCount, 6);
  });

  it("5. Handles offline mode, stale cache warnings (>12h), API errors, and zero-key Android fallback safely", async () => {
    const store = createMemoryStore();
    let online = true;
    let clockMs = Date.parse("2026-12-16T08:00:00Z");
    let failNextNetwork = false;

    const nativeService = new WeatherService(store, {
      isOnline: () => online,
      isNativePlatform: () => true,
      getApiKey: () => "",
      now: () => clockMs,
      httpGet: async (url) => {
        if (failNextNetwork) {
          return { status: 503, data: { message: "unavailable" } };
        }
        if (url.includes("api.met.no/weatherapi/locationforecast")) {
          return { status: 200, data: makeMetNoFixture(clockMs) };
        }
        return { status: 404, data: null };
      },
    });

    await nativeService.setManualLocation({
      name: "Bilbao",
      latitude: 43.263,
      longitude: -2.935,
    });

    // Native Android works without an API key via MET Norway (CC BY 4.0)
    const metRes = await nativeService.getForecastForDashboard("es");
    assert.equal(metRes.source, "network");
    assert.equal(metRes.forecast?.providerId, "metno");
    assert.equal(metRes.forecast?.providerAttribution, "MET Norway (CC BY 4.0)");
    assert.equal(metRes.forecast?.todayMaxC, 22);
    assert.equal(metRes.forecast?.daily.length, 4);

    // Go offline 14h later -> returns cached forecast marked stale without throwing
    clockMs += WEATHER_STALE_WARNING_MS + 2 * 60 * 60 * 1000;
    online = false;
    const offlineCached = await nativeService.getForecastForDashboard("es");
    assert.equal(offlineCached.source, "offline_cache");
    assert.equal(offlineCached.errorCode, "WEATHER_OFFLINE");
    assert.equal(offlineCached.isStale, true);
    assert.ok(offlineCached.forecast);

    // Back online, HTTP 503 -> preserves stale fallback instead of crashing
    online = true;
    failNextNetwork = true;
    const errFallback = await nativeService.getForecastForDashboard("es");
    assert.equal(errFallback.source, "stale_fallback");
    assert.equal(errFallback.errorCode, "WEATHER_NETWORK_ERROR");
    assert.ok(errFallback.forecast);

    // Web without API key and without cache -> explicit WEATHER_API_KEY_REQUIRED, never fake data
    const webNoKey = new WeatherService(createMemoryStore(), {
      isOnline: () => true,
      isNativePlatform: () => false,
      getApiKey: () => "",
      now: () => clockMs,
    });
    await webNoKey.setManualLocation({ name: "Madrid", latitude: 40.416, longitude: -3.703 });
    const webRes = await webNoKey.getForecastForDashboard("es");
    assert.equal(webRes.source, "error");
    assert.equal(webRes.errorCode, "WEATHER_API_KEY_REQUIRED");
    assert.equal(webRes.forecast, null);
  });

  it("6. Respects geolocation denial without crashing and resolves both auto and manual locality search", async () => {
    const store = createMemoryStore();
    let allowGeo = false;

    const service = new WeatherService(store, {
      isOnline: () => true,
      isNativePlatform: () => false,
      getApiKey: () => "test-owm-key",
      getCoords: async () => {
        if (!allowGeo) {
          throw new WeatherServiceError("WEATHER_LOCATION_DENIED", "Permission denied");
        }
        return { latitude: 40.417, longitude: -3.704 };
      },
      httpGet: async (url) => {
        if (url.includes("/geo/1.0/reverse")) {
          return {
            status: 200,
            data: [{ name: "Madrid", state: "Comunidad de Madrid", country: "ES" }],
          };
        }
        if (url.includes("/geo/1.0/direct")) {
          return {
            status: 200,
            data: [
              { name: "Toledo", state: "Castilla-La Mancha", country: "ES", lat: 39.8628, lon: -4.0273 },
            ],
          };
        }
        return { status: 404, data: null };
      },
    });

    // Denied permission throws structured WEATHER_LOCATION_DENIED and stores nothing prematurely
    await assert.rejects(
      () => service.detectAutoLocation("es"),
      (err: unknown) => err instanceof WeatherServiceError && err.code === "WEATHER_LOCATION_DENIED"
    );
    assert.equal((await service.getState()).location, null);

    // Manual search still works seamlessly after location denial
    const matches = await service.searchLocations("Toledo", "es");
    assert.equal(matches.length, 1);
    assert.equal(matches[0].name, "Toledo");
    await service.setManualLocation(matches[0]);
    assert.equal((await service.getState()).location?.mode, "manual");
    assert.equal((await service.getState()).location?.name, "Toledo");

    // Granting location later resolves approximate area cleanly
    allowGeo = true;
    const detected = await service.detectAutoLocation("es");
    assert.equal(detected.mode, "auto");
    assert.equal(detected.name, "Madrid");
    assert.equal((await service.getState()).location?.name, "Madrid");
  });
});
