import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SupportedLocale } from "../../models";
import { formatAvailableEggsBreakdown } from "../eggFormatting";

describe("Available eggs breakdown (units & dozens)", () => {
  it("formats zero, partial dozens, exact dozens, and mixed units across all locales", () => {
    const esZero = formatAvailableEggsBreakdown(0, "es");
    assert.equal(esZero.units, 0);
    assert.equal(esZero.unitsLabel, "0 unidades");
    assert.equal(esZero.dozensLabel, "0 docenas");

    const esOne = formatAvailableEggsBreakdown(1, "es");
    assert.equal(esOne.unitsLabel, "1 unidad");
    assert.equal(esOne.dozensLabel, "0 docenas · 1 huevo");

    const esDozen = formatAvailableEggsBreakdown(12, "es");
    assert.equal(esDozen.unitsLabel, "12 unidades");
    assert.equal(esDozen.dozensLabel, "1 docena");

    const esMixed = formatAvailableEggsBreakdown(28, "es");
    assert.equal(esMixed.unitsLabel, "28 unidades");
    assert.equal(esMixed.dozensLabel, "2 docenas y 4 huevos");
    assert.equal(esMixed.fullDozens, 2);
    assert.equal(esMixed.remainderUnits, 4);

    const locales: SupportedLocale[] = ["es", "en", "fr", "eu", "pt"];
    for (const locale of locales) {
      const res = formatAvailableEggsBreakdown(25, locale);
      assert.ok(res.bannerTitle.length > 0);
      assert.ok(res.unitsLabel.includes("25"));
      assert.ok(res.dozensLabel.includes("2"));
      assert.ok(res.dozensLabel.includes("1"));
      assert.ok(res.todayLabel.length > 0);
      assert.ok(res.goTodayLabel.length > 0);
    }
  });
});
