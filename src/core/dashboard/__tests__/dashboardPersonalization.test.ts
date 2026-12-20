import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { KeyValueBackupAdapter, validateBackupPayload } from "../../backup/backupService";
import { KeyValueEconomyRepository } from "../../database/economyRepository";
import { KeyValueEggRepository } from "../../database/eggRepository";
import { KeyValueFlockRepository, type KeyValueStore } from "../../database/flockRepository";
import {
  ALL_DASHBOARD_MODULES,
  ALL_DASHBOARD_QUICK_ACTIONS,
  DEFAULT_APP_SETTINGS,
  DEFAULT_DASHBOARD_LAYOUT,
  SIMPLE_DASHBOARD_MODULES,
  type AppSettings,
  type SupportedLocale,
} from "../../models/settings";
import { FLOCK_UI_COPY } from "../../../i18n/uiCopy";
import { DARK_PALETTE, LIGHT_PALETTE } from "../../../theme/tokens";
import {
  getVisibleDashboardModules,
  getVisibleQuickActions,
  isDashboardModuleEnabled,
  isQuickActionEnabled,
  moveDashboardModule,
  moveQuickAction,
  normalizeDashboardLayout,
  reorderDashboardModule,
  reorderQuickAction,
  resetDashboardLayout,
  resetQuickActions,
  resolveDashboardComposition,
  setDashboardCardSize,
  setDashboardMode,
  toggleDashboardModule,
  toggleQuickAction,
} from "../dashboardLayout";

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

describe("OILOAK Modular & Customizable Dashboard", () => {
  it("1. Switches cleanly between simple, full, and custom modes", () => {
    const simpleVisible = getVisibleDashboardModules(DEFAULT_DASHBOARD_LAYOUT);
    assert.deepEqual(simpleVisible, [...SIMPLE_DASHBOARD_MODULES]);
    assert.equal(simpleVisible.length, 6);

    const fullLayout = setDashboardMode(DEFAULT_DASHBOARD_LAYOUT, "full");
    const fullVisible = getVisibleDashboardModules(fullLayout);
    assert.deepEqual(fullVisible, [...ALL_DASHBOARD_MODULES]);
    assert.equal(fullVisible.length, 11);

    const customLayout = setDashboardMode(
      { ...fullLayout, enabledModules: ["economy", "stats"] },
      "custom"
    );
    const customVisible = getVisibleDashboardModules(customLayout);
    assert.deepEqual(customVisible, ["economy", "stats"]);
  });

  it("2. Enables & disables individual modules and blocks disabling the last remaining module", () => {
    // Toggling off 1 module while in simple mode switches seamlessly to custom with remaining modules
    const step1 = toggleDashboardModule(DEFAULT_DASHBOARD_LAYOUT, "my_hens");
    assert.equal(step1.blockedLastModule, false);
    assert.equal(step1.config.mode, "custom");
    assert.deepEqual(getVisibleDashboardModules(step1.config), [
      "egg_collection",
      "weather",
      "orders_customers",
      "autoconsumo",
      "available_eggs",
    ]);

    // Enable health & stats
    const step2 = toggleDashboardModule(step1.config, "health");
    const step3 = toggleDashboardModule(step2.config, "stats");
    assert.equal(isDashboardModuleEnabled(step3.config, "health"), true);
    assert.equal(isDashboardModuleEnabled(step3.config, "stats"), true);
    assert.equal(isDashboardModuleEnabled(step3.config, "my_hens"), false);

    // Disable down to 1 module, then verify disabling the very last module is blocked
    let current = step3.config;
    for (const mod of [
      "available_eggs",
      "weather",
      "orders_customers",
      "autoconsumo",
      "health",
      "stats",
    ] as const) {
      const next = toggleDashboardModule(current, mod);
      assert.equal(next.blockedLastModule, false);
      current = next.config;
    }
    assert.deepEqual(getVisibleDashboardModules(current), ["egg_collection"]);

    const blockedAttempt = toggleDashboardModule(current, "egg_collection");
    assert.equal(blockedAttempt.blockedLastModule, true);
    assert.deepEqual(getVisibleDashboardModules(blockedAttempt.config), ["egg_collection"]);
  });

  it("3. Reflects real Dashboard layout output dynamically and normalizes legacy/corrupt data", () => {
    // Legacy settings without dashboardLayout fall back safely to simple mode defaults
    const legacyNormalized = normalizeDashboardLayout(undefined);
    assert.deepEqual(legacyNormalized, DEFAULT_DASHBOARD_LAYOUT);

    // Corrupt/duplicate/unknown module entries get cleaned while keeping at least 1 module
    const sanitized = normalizeDashboardLayout({
      mode: "custom",
      cardSize: "compact",
      order: ["stats", "stats", "invalid_module" as never],
      enabledModules: [],
    });
    assert.equal(sanitized.order.length, ALL_DASHBOARD_MODULES.length);
    assert.equal(sanitized.order[0], "stats");
    assert.equal(sanitized.enabledModules.length, 1);
    assert.equal(getVisibleDashboardModules(sanitized).length, 1);
    assert.deepEqual(getVisibleQuickActions(sanitized), [...ALL_DASHBOARD_QUICK_ACTIONS]);
  });

  it("4. Persists dashboard preferences across storage reloads", async () => {
    const store = createMemoryStore();
    let customLayout = setDashboardMode(DEFAULT_DASHBOARD_LAYOUT, "custom");
    customLayout = setDashboardCardSize(customLayout, "compact");
    customLayout = toggleDashboardModule(customLayout, "health").config;
    customLayout = moveDashboardModule(customLayout, "health", "up");
    customLayout = toggleQuickAction(customLayout, "new_order");
    customLayout = moveQuickAction(customLayout, "register_autoconsumo", "up");

    const savedSettings: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      dashboardLayout: customLayout,
    };
    await store.setItem("flock:app_settings:v1", JSON.stringify(savedSettings));

    // Simulate reload reading back from persistent storage
    const raw = await store.getItem("flock:app_settings:v1");
    assert.ok(raw);
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const reloaded = normalizeDashboardLayout(parsed.dashboardLayout);

    assert.equal(reloaded.mode, "custom");
    assert.equal(reloaded.cardSize, "compact");
    assert.equal(isDashboardModuleEnabled(reloaded, "health"), true);
    assert.deepEqual(reloaded.order, customLayout.order);
    assert.deepEqual(getVisibleQuickActions(reloaded), [
      "register_eggs",
      "register_autoconsumo",
    ]);
  });

  it("5. Reorders module cards cleanly via up/down and drag-and-drop without losing items", () => {
    // Move egg_collection down below weather
    const movedDown = moveDashboardModule(DEFAULT_DASHBOARD_LAYOUT, "egg_collection", "down");
    assert.deepEqual(getVisibleDashboardModules(movedDown).slice(0, 2), [
      "weather",
      "egg_collection",
    ]);

    // Move reminders directly to the top via drag-and-drop
    const draggedTop = reorderDashboardModule(
      setDashboardMode(movedDown, "full"),
      "reminders",
      "weather"
    );
    const visible = getVisibleDashboardModules(draggedTop);
    assert.equal(visible[0], "reminders");
    assert.equal(new Set(visible).size, ALL_DASHBOARD_MODULES.length);

    // Boundary moves (first up / last down) are safe no-ops
    const boundaryUp = moveDashboardModule(draggedTop, "reminders", "up");
    assert.deepEqual(boundaryUp.order, draggedTop.order);
  });

  it("6. Switches between compact and large card sizes", () => {
    assert.equal(DEFAULT_DASHBOARD_LAYOUT.cardSize, "large");

    const compact = setDashboardCardSize(DEFAULT_DASHBOARD_LAYOUT, "compact");
    assert.equal(compact.cardSize, "compact");
    assert.equal(compact.mode, "simple");

    const largeAgain = setDashboardCardSize(compact, "large");
    assert.equal(largeAgain.cardSize, "large");
  });

  it("7. Restores default dashboard configuration", () => {
    let modified = setDashboardMode(DEFAULT_DASHBOARD_LAYOUT, "custom");
    modified = setDashboardCardSize(modified, "compact");
    modified = toggleDashboardModule(modified, "economy").config;
    modified = reorderDashboardModule(modified, "economy", "egg_collection");
    modified = toggleQuickAction(modified, "register_eggs");
    modified = reorderQuickAction(modified, "register_autoconsumo", "register_eggs");

    const restored = resetDashboardLayout();
    assert.deepEqual(restored, DEFAULT_DASHBOARD_LAYOUT);
    assert.deepEqual(getVisibleDashboardModules(restored), [...SIMPLE_DASHBOARD_MODULES]);
    assert.deepEqual(getVisibleQuickActions(restored), [...ALL_DASHBOARD_QUICK_ACTIONS]);
  });

  it("8. Exports and restores dashboard preferences through backup JSON", async () => {
    const sourceStore = createMemoryStore();
    const sourceBackup = new KeyValueBackupAdapter(sourceStore);

    let customLayout = setDashboardMode(DEFAULT_DASHBOARD_LAYOUT, "full");
    customLayout = setDashboardCardSize(customLayout, "compact");
    customLayout = reorderDashboardModule(customLayout, "economy", "egg_collection");
    customLayout = toggleQuickAction(customLayout, "register_autoconsumo");
    customLayout = reorderQuickAction(customLayout, "new_order", "register_eggs");

    await sourceStore.setItem(
      "flock:app_settings:v1",
      JSON.stringify({ ...DEFAULT_APP_SETTINGS, dashboardLayout: customLayout })
    );

    const exported = await sourceBackup.createFullBackup();
    const json = JSON.stringify(exported);
    const validated = validateBackupPayload(json);
    assert.deepEqual(validated.data.settings.dashboardLayout, customLayout);

    // Restore onto a fresh storage target
    const targetStore = createMemoryStore();
    const targetBackup = new KeyValueBackupAdapter(targetStore);
    await targetBackup.restoreFullBackup(validated);

    const targetRaw = await targetStore.getItem("flock:app_settings:v1");
    assert.ok(targetRaw);
    const targetSettings = JSON.parse(targetRaw) as AppSettings;
    assert.equal(targetSettings.dashboardLayout.mode, "full");
    assert.equal(targetSettings.dashboardLayout.cardSize, "compact");
    assert.equal(targetSettings.dashboardLayout.order[0], "economy");
    assert.deepEqual(getVisibleQuickActions(targetSettings.dashboardLayout), [
      "new_order",
      "register_eggs",
    ]);
  });

  it("9. Hiding modules or quick shortcuts never deletes coops, egg collections, autoconsumo, or orders data", async () => {
    const store = createMemoryStore();
    const flock = new KeyValueFlockRepository(store);
    const eggs = new KeyValueEggRepository(store);
    const econ = new KeyValueEconomyRepository(store);

    const coop = await flock.createCoop({
      name: "Gallinero A",
      capacity: 12,
      managementMode: "group",
    });
    const group = await flock.createGroup({
      coopId: coop.id,
      name: "Ponedoras",
      birdCount: 10,
      purpose: "laying",
    });
    await eggs.createCollection({
      collectedAt: "2026-12-13",
      quantity: 9,
      coopId: coop.id,
      groupId: group.id,
    });
    await eggs.recordMovement({
      movementType: "consumption",
      quantity: 3,
      occurredAt: "2026-12-13",
    });
    const buyer = await econ.createBuyer({ name: "Marta" });
    await econ.createOrder({
      buyerId: buyer.id,
      orderDate: "2026-12-13",
      dueDate: "2026-12-14",
      eggQuantity: 6,
      agreedTotalCents: 180,
    });

    // Hide weather, orders_customers, autoconsumo, my_hens, available_eggs AND hide all 3 quick shortcuts
    let layout = setDashboardMode(DEFAULT_DASHBOARD_LAYOUT, "custom");
    layout = toggleDashboardModule(layout, "weather").config;
    layout = toggleDashboardModule(layout, "orders_customers").config;
    layout = toggleDashboardModule(layout, "autoconsumo").config;
    layout = toggleDashboardModule(layout, "my_hens").config;
    layout = toggleDashboardModule(layout, "available_eggs").config;
    layout = toggleQuickAction(layout, "register_eggs");
    layout = toggleQuickAction(layout, "new_order");
    layout = toggleQuickAction(layout, "register_autoconsumo");
    await store.setItem(
      "flock:app_settings:v1",
      JSON.stringify({ ...DEFAULT_APP_SETTINGS, dashboardLayout: layout })
    );

    assert.deepEqual(getVisibleDashboardModules(layout), ["egg_collection"]);
    assert.deepEqual(getVisibleQuickActions(layout), []);

    // Verify 100% of underlying farm records remain intact
    assert.equal((await flock.listCoops(false)).length, 1);
    assert.equal((await flock.listGroups({ includeDemo: false })).length, 1);
    assert.equal((await eggs.listCollections({ includeDemo: false })).length, 1);
    assert.equal((await eggs.listMovements(false)).length, 1);
    assert.equal((await econ.listOrders()).length, 1);
  });

  it("10. Supports all 5 languages (es, fr, en, eu, pt) and light/dark themes cleanly", () => {
    const locales: SupportedLocale[] = ["es", "fr", "en", "eu", "pt"];
    for (const loc of locales) {
      const cust = FLOCK_UI_COPY[loc].dashboard.customization;
      assert.ok(cust.customizeButton.length > 0);
      assert.ok(cust.modes.simple.title.length > 0);
      assert.ok(cust.modes.full.title.length > 0);
      assert.ok(cust.modes.custom.title.length > 0);
      assert.ok(cust.cardSizes.compact.title.length > 0);
      assert.ok(cust.cardSizes.large.title.length > 0);
      assert.ok(cust.restoreDefaults.length > 0);
      assert.ok(cust.minOneWarning.length > 0);
      assert.ok(cust.quickActionsSectionTitle.length > 0);
      assert.ok(cust.restoreQuickActions.length > 0);
      assert.ok(cust.quickActionsCountLabel(2, 3).includes("2"));
      for (const actionId of ALL_DASHBOARD_QUICK_ACTIONS) {
        assert.ok(cust.quickActionsItems[actionId].title.length > 0, `${loc}.${actionId}.title`);
        assert.ok(
          cust.quickActionsItems[actionId].description.length > 0,
          `${loc}.${actionId}.description`
        );
      }
      for (const modId of ALL_DASHBOARD_MODULES) {
        assert.ok(cust.modules[modId].title.length > 0, `${loc}.${modId}.title`);
        assert.ok(cust.modules[modId].description.length > 0, `${loc}.${modId}.description`);
      }
    }

    assert.ok(LIGHT_PALETTE.primary);
    assert.ok(LIGHT_PALETTE.surface);
    assert.ok(DARK_PALETTE.primary);
    assert.ok(DARK_PALETTE.surface);
  });

  it("11. Customizes quick shortcuts (toggle each, reorder, reset) independently of Dashboard modules", () => {
    // Default shows all 3 shortcuts in default order
    assert.deepEqual(getVisibleQuickActions(DEFAULT_DASHBOARD_LAYOUT), [
      "register_eggs",
      "new_order",
      "register_autoconsumo",
    ]);

    // Toggling individual shortcuts never switches Dashboard mode out of simple/full
    let layout = toggleQuickAction(DEFAULT_DASHBOARD_LAYOUT, "new_order");
    assert.equal(layout.mode, "simple");
    assert.equal(isQuickActionEnabled(layout, "new_order"), false);
    assert.deepEqual(getVisibleQuickActions(layout), [
      "register_eggs",
      "register_autoconsumo",
    ]);

    // Hiding all 3 shortcuts works cleanly without affecting modules
    layout = toggleQuickAction(layout, "register_eggs");
    layout = toggleQuickAction(layout, "register_autoconsumo");
    assert.deepEqual(getVisibleQuickActions(layout), []);
    assert.deepEqual(
      resolveDashboardComposition(layout).customizableModules,
      [...SIMPLE_DASHBOARD_MODULES]
    );

    // Re-enabling + reordering moves shortcut cleanly
    layout = toggleQuickAction(layout, "new_order");
    layout = toggleQuickAction(layout, "register_eggs");
    layout = moveQuickAction(layout, "new_order", "up");
    assert.deepEqual(getVisibleQuickActions(layout), [
      "new_order",
      "register_eggs",
    ]);

    layout = reorderQuickAction(layout, "register_autoconsumo", "register_eggs");
    assert.deepEqual(layout.quickActionOrder, [
      "new_order",
      "register_autoconsumo",
      "register_eggs",
    ]);

    // Restoring quick actions restores order and visibility of all 3 while keeping module mode untouched
    layout = setDashboardMode(layout, "full");
    const resetQuick = resetQuickActions(layout);
    assert.equal(resetQuick.mode, "full");
    assert.deepEqual(getVisibleQuickActions(resetQuick), [
      "register_eggs",
      "new_order",
      "register_autoconsumo",
    ]);
  });
});
