import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  DEFAULT_APP_SETTINGS,
  getUiScaleFactor,
  normalizeUiScalePreference,
  UI_SCALE_OPTIONS,
} from "../settings";
import { en } from "../../../i18n/locales/en";
import { es } from "../../../i18n/locales/es";
import { eu } from "../../../i18n/locales/eu";
import { fr } from "../../../i18n/locales/fr";
import { pt } from "../../../i18n/locales/pt";
import { WebFlockStorage } from "../../database/flockStorage";

describe("Global UI Scale System (S / M / L / XL)", () => {
  it("defines S (100%) as default and exposes exact four visual options", () => {
    assert.equal(DEFAULT_APP_SETTINGS.uiScale, "S");
    assert.deepEqual(
      UI_SCALE_OPTIONS.map((o) => ({ value: o.value, percent: o.percent, label: o.label })),
      [
        { value: "S", percent: 100, label: "S — 100 %" },
        { value: "M", percent: 110, label: "M — 110 %" },
        { value: "L", percent: 120, label: "L — 120 %" },
        { value: "XL", percent: 135, label: "XL — 135 %" },
      ]
    );
    assert.equal(getUiScaleFactor("S"), 1);
    assert.equal(getUiScaleFactor("M"), 1.1);
    assert.equal(getUiScaleFactor("L"), 1.2);
    assert.equal(getUiScaleFactor("XL"), 1.35);
  });

  it("normalizes unknown or legacy values safely back to S", () => {
    assert.equal(normalizeUiScalePreference("S"), "S");
    assert.equal(normalizeUiScalePreference("M"), "M");
    assert.equal(normalizeUiScalePreference("L"), "L");
    assert.equal(normalizeUiScalePreference("XL"), "XL");
    assert.equal(normalizeUiScalePreference(undefined), "S");
    assert.equal(normalizeUiScalePreference(null), "S");
    assert.equal(normalizeUiScalePreference("XXL"), "S");
    assert.equal(normalizeUiScalePreference("s"), "S");
    assert.equal(normalizeUiScalePreference(135), "S");
  });

  it("persists uiScale inside the existing flock:app_settings:v1 key and upgrades legacy settings cleanly", async () => {
    const map = new Map<string, string>();
    const store = {
      async getItem(key: string) {
        return map.has(key) ? map.get(key)! : null;
      },
      async setItem(key: string, value: string) {
        map.set(key, value);
      },
    };

    // Simulate legacy settings saved before uiScale existed
    map.set(
      "flock:app_settings:v1",
      JSON.stringify({ locale: "es", farmName: "Granja Sur" })
    );

    const storage = new WebFlockStorage(store);
    const loadedLegacy = await storage.getSettings();
    assert.equal(loadedLegacy.uiScale, "S");
    assert.equal(loadedLegacy.farmName, "Granja Sur");

    for (const scale of ["M", "L", "XL", "S"] as const) {
      await storage.saveSettings({ ...loadedLegacy, uiScale: scale });
      const reopened = await new WebFlockStorage(store).getSettings();
      assert.equal(reopened.uiScale, scale);
      assert.equal(map.has("flock:app_settings:v1"), true);
      assert.equal(map.size, 1);
    }
  });

  it("provides localized Tamaño de interfaz copy in all 5 supported languages", () => {
    assert.equal(es.settings.uiScaleSection, "Tamaño de interfaz");
    for (const pack of [es, en, fr, eu, pt]) {
      assert.ok(pack.settings.uiScaleSection.trim().length > 0);
      assert.ok(pack.settings.uiScaleHint.trim().length > 0);
      assert.ok(pack.settings.uiScaleDefaultTag.trim().length > 0);
      assert.ok(pack.settings.uiScaleActiveTag.trim().length > 0);
    }
  });

  it("uses centralized CSS variables without global transform scale and protects safe areas", () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), "src/index.css"), "utf8");
    for (const scale of ["S", "M", "L", "XL"]) {
      assert.ok(css.includes(`html[data-ui-scale="${scale}"]`), `missing selector for ${scale}`);
    }
    assert.ok(css.includes("font-size: calc(16px * var(--ui-scale-font))"));
    assert.ok(css.includes("overflow-x: clip"));
    assert.ok(css.includes("--safe-area-inset-bottom"));
    assert.ok(css.includes(".flock-native-bottom-nav"));
    assert.ok(css.includes("svg.lucide[width=\"18\"]"));
    assert.ok(css.includes(".text-\\[11px\\]"));
    assert.ok(css.includes(".min-h-\\[44px\\]"));
    const cssWithoutCommentsAndKeyframes = css
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/@keyframes\s+[^{]+\{[\s\S]*?\n\}/g, "");
    assert.ok(
      !cssWithoutCommentsAndKeyframes.includes("transform: scale("),
      "must not use global transform: scale()"
    );
  });
});
