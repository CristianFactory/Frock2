import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildConsecutiveMonthDays,
  formatCalendarWeekRangeLabel,
  formatConsecutiveDayLabel,
  getDaysInMonth,
  shiftYearMonth,
} from "../calendarDays";
import {
  computeCalendarWeekProduction,
  computeProductionMetrics,
  getDayProductionStatus,
  KeyValueEggRepository,
} from "../eggRepository";
import { type KeyValueStore } from "../flockRepository";
import type { SupportedLocale } from "../../models";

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

describe("OILOAK Recogida Consecutive Calendar Dates", () => {
  it("1. Renders every single calendar day consecutively (1..N) across 28, 29, 30, and 31-day months without gaps", () => {
    const cases = [
      { year: 2025, monthIndex: 1, expectedDays: 28 }, // Feb 2025 (non-leap)
      { year: 2024, monthIndex: 1, expectedDays: 29 }, // Feb 2024 (leap)
      { year: 2026, monthIndex: 3, expectedDays: 30 }, // April 2026
      { year: 2026, monthIndex: 11, expectedDays: 31 }, // December 2026
    ];

    for (const c of cases) {
      assert.equal(getDaysInMonth(c.year, c.monthIndex), c.expectedDays);
      const days = buildConsecutiveMonthDays({
        year: c.year,
        monthIndex: c.monthIndex,
        locale: "es",
        todayIso: "2026-12-14",
        maxIsoDate: "2026-12-14",
      });

      assert.equal(days.length, c.expectedDays);
      for (let i = 0; i < days.length; i++) {
        assert.equal(days[i].dayNumber, i + 1, "Day numbers must increment by +1 with zero skips");
        assert.ok(days[i].weekdayShort.length > 0);
        assert.ok(days[i].weekdayLong.length > 0);
        assert.ok(days[i].fullLabel.includes(String(i + 1)));
        if (i > 0) {
          assert.ok(days[i].iso > days[i - 1].iso, "Dates must remain strictly chronological");
        }
      }
    }
  });

  it("2. Formats localized weekday + day number cleanly across es, en, fr, eu, pt", () => {
    const locales: SupportedLocale[] = ["es", "en", "fr", "eu", "pt"];
    // 2026-12-01 is Tuesday (Martes 1 in es)
    assert.equal(formatConsecutiveDayLabel("2026-12-01", "es"), "Martes 1");
    assert.equal(formatConsecutiveDayLabel("2026-12-01", "en"), "Tuesday 1");
    assert.equal(formatConsecutiveDayLabel("2026-12-01", "fr"), "Mardi 1");

    for (const loc of locales) {
      const days = buildConsecutiveMonthDays({
        year: 2026,
        monthIndex: 5, // June 2026 -> June 1 is Monday (Lunes 1)
        locale: loc,
      });
      assert.equal(days.length, 30);
      assert.equal(days[0].dayNumber, 1);
      assert.equal(days[29].dayNumber, 30);
      assert.ok(days[0].fullLabel.endsWith(" 1"));
    }
  });

  it("3. Switches months and crosses year boundaries cleanly without skipping or repeating days", () => {
    // Dec 2025 -> Jan 2026 -> Feb 2026
    const jan2026 = shiftYearMonth(2025, 11, 1);
    assert.deepEqual(jan2026, { year: 2026, monthIndex: 0 });

    const backToDec2025 = shiftYearMonth(2026, 0, -1);
    assert.deepEqual(backToDec2025, { year: 2025, monthIndex: 11 });

    // Check continuity across Dec 31 -> Jan 1
    const decDays = buildConsecutiveMonthDays({
      year: 2025,
      monthIndex: 11,
      locale: "es",
    });
    const janDays = buildConsecutiveMonthDays({
      year: 2026,
      monthIndex: 0,
      locale: "es",
    });
    assert.equal(decDays[decDays.length - 1].iso, "2025-12-31");
    assert.equal(janDays[0].iso, "2026-01-01");
  });

  it("4. Marks future days beyond maxIsoDate cleanly without omitting them from the consecutive sequence", () => {
    const decDays = buildConsecutiveMonthDays({
      year: 2026,
      monthIndex: 11,
      locale: "es",
      todayIso: "2026-12-14",
      maxIsoDate: "2026-12-14",
    });

    assert.equal(decDays.length, 31);
    assert.equal(decDays[12].isYesterday, true); // Dec 13
    assert.equal(decDays[13].isToday, true); // Dec 14
    assert.equal(decDays[13].isFuture, false);
    assert.equal(decDays[14].isFuture, true); // Dec 15
    assert.equal(decDays[30].dayNumber, 31);
  });

  it("5. Records eggs on previous selected dates while preserving all existing production records intact", async () => {
    const store = createMemoryStore();
    const repo = new KeyValueEggRepository(store);

    // Existing record on Dec 14
    await repo.createCollection({
      collectedAt: "2026-12-14",
      quantity: 12,
    });

    // Record forgotten eggs retroactively on consecutive earlier days Dec 5, Dec 6, Dec 7
    await repo.createCollection({ collectedAt: "2026-12-05", quantity: 8 });
    await repo.confirmZeroDay({ collectedAt: "2026-12-06" });
    await repo.createCollection({ collectedAt: "2026-12-07", quantity: 10 });

    const all = await repo.listCollections({ includeDemo: false });
    assert.equal(all.length, 4);
    assert.equal(getDayProductionStatus(all, "2026-12-14"), "recorded");
    assert.equal(getDayProductionStatus(all, "2026-12-05"), "recorded");
    assert.equal(getDayProductionStatus(all, "2026-12-06"), "zero_confirmed");
    assert.equal(getDayProductionStatus(all, "2026-12-07"), "recorded");
    assert.equal(getDayProductionStatus(all, "2026-12-08"), "unlogged");

    const metrics = computeProductionMetrics(all, [], [], new Date(2026, 11, 14, 12, 0, 0));
    assert.equal(metrics.today, 12);
    assert.equal(metrics.last7Days, 12);
    assert.equal(metrics.thisMonth, 30);
  });

  it("6. Starts egg production weeks on Monday, ends on Sunday, resets clean on Monday, and browses past weeks", async () => {
    const store = createMemoryStore();
    const repo = new KeyValueEggRepository(store);

    // Week A: Mon 2026-12-07 .. Sun 2026-12-13
    await repo.createCollection({ collectedAt: "2026-12-07", quantity: 10 }); // Monday
    await repo.createCollection({ collectedAt: "2026-12-13", quantity: 14 }); // Sunday

    // Week B: Mon 2026-12-14 .. Sun 2026-12-20
    await repo.createCollection({ collectedAt: "2026-12-14", quantity: 16 }); // Monday

    const all = await repo.listCollections({ includeDemo: false });

    // On Sunday 2026-12-13, current week (offset 0) is Mon Dec 7 -> Sun Dec 13
    const onSunday = computeCalendarWeekProduction(
      all,
      0,
      new Date(2026, 11, 13, 21, 0, 0)
    );
    assert.equal(onSunday.weekStartIso, "2026-12-07");
    assert.equal(onSunday.weekEndIso, "2026-12-13");
    assert.equal(onSunday.totalEggs, 24);
    assert.equal(onSunday.days.length, 7);
    assert.equal(onSunday.days[0].date, "2026-12-07");
    assert.equal(onSunday.days[0].total, 10);
    assert.equal(onSunday.days[6].date, "2026-12-13");
    assert.equal(onSunday.days[6].total, 14);

    // Next week starts Monday Dec 14 cleanly without carrying over Week A into Week B
    const onWednesdayEmpty = computeCalendarWeekProduction(
      all.filter((c) => c.collectedAt < "2026-12-14"),
      0,
      new Date(2026, 11, 16, 10, 0, 0)
    );
    assert.equal(onWednesdayEmpty.weekStartIso, "2026-12-14");
    assert.equal(onWednesdayEmpty.weekEndIso, "2026-12-20");
    assert.equal(onWednesdayEmpty.totalEggs, 0);
    assert.equal(onWednesdayEmpty.days[0].isFuture, false); // Mon
    assert.equal(onWednesdayEmpty.days[2].isToday, true); // Wed
    assert.equal(onWednesdayEmpty.days[3].isFuture, true); // Thu

    // With Dec 14 logged, current week has 16 and swiping back (-1) recovers Dec 7..13 (24 eggs)
    const onMonday = computeCalendarWeekProduction(
      all,
      0,
      new Date(2026, 11, 14, 12, 0, 0)
    );
    assert.equal(onMonday.weekStartIso, "2026-12-14");
    assert.equal(onMonday.totalEggs, 16);

    const prevWeek = computeCalendarWeekProduction(
      all,
      -1,
      new Date(2026, 11, 14, 12, 0, 0)
    );
    assert.equal(prevWeek.weekStartIso, "2026-12-07");
    assert.equal(prevWeek.weekEndIso, "2026-12-13");
    assert.equal(prevWeek.totalEggs, 24);

    // Cannot navigate into future weeks beyond offset 0
    const clampedForward = computeCalendarWeekProduction(
      all,
      2,
      new Date(2026, 11, 14, 12, 0, 0)
    );
    assert.equal(clampedForward.weekOffset, 0);
    assert.equal(clampedForward.weekStartIso, "2026-12-14");

    assert.ok(formatCalendarWeekRangeLabel("2026-12-14", "2026-12-20", "es").includes("14"));
  });
});
