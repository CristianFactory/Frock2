import {
  ALL_DASHBOARD_MODULES,
  ALL_DASHBOARD_QUICK_ACTIONS,
  DEFAULT_DASHBOARD_LAYOUT,
  SIMPLE_DASHBOARD_MODULES,
  type DashboardCardSize,
  type DashboardLayoutConfig,
  type DashboardMode,
  type DashboardModuleId,
  type DashboardQuickActionId,
} from "../models/settings";

const VALID_MODULES_SET = new Set<string>(ALL_DASHBOARD_MODULES);
const SIMPLE_MODULES_SET = new Set<string>(SIMPLE_DASHBOARD_MODULES);
const VALID_QUICK_ACTIONS_SET = new Set<string>(ALL_DASHBOARD_QUICK_ACTIONS);

export const MANDATORY_DASHBOARD_SECTIONS = [
  "weekly_challenge",
  "chicken_collection",
] as const;
export type MandatoryDashboardSectionId = (typeof MANDATORY_DASHBOARD_SECTIONS)[number];

export interface DashboardComposition {
  mandatorySections: readonly MandatoryDashboardSectionId[];
  customizableModules: DashboardModuleId[];
  quickActions: DashboardQuickActionId[];
  cardSize: DashboardCardSize;
  mode: DashboardMode;
}

function isDashboardModuleId(value: unknown): value is DashboardModuleId {
  return typeof value === "string" && VALID_MODULES_SET.has(value);
}

function isDashboardQuickActionId(value: unknown): value is DashboardQuickActionId {
  return typeof value === "string" && VALID_QUICK_ACTIONS_SET.has(value);
}

export function normalizeDashboardLayout(
  raw?: Partial<DashboardLayoutConfig> | null
): DashboardLayoutConfig {
  const mode: DashboardMode =
    raw?.mode === "simple" || raw?.mode === "full" || raw?.mode === "custom"
      ? raw.mode
      : DEFAULT_DASHBOARD_LAYOUT.mode;

  const cardSize: DashboardCardSize =
    raw?.cardSize === "compact" || raw?.cardSize === "large"
      ? raw.cardSize
      : DEFAULT_DASHBOARD_LAYOUT.cardSize;

  const order: DashboardModuleId[] = [];
  const seenOrder = new Set<DashboardModuleId>();
  if (Array.isArray(raw?.order)) {
    for (const item of raw.order) {
      if (isDashboardModuleId(item) && !seenOrder.has(item)) {
        seenOrder.add(item);
        order.push(item);
      }
    }
  }
  for (const fallbackId of ALL_DASHBOARD_MODULES) {
    if (!seenOrder.has(fallbackId)) {
      seenOrder.add(fallbackId);
      order.push(fallbackId);
    }
  }

  let enabledModules: DashboardModuleId[] = [];
  if (Array.isArray(raw?.enabledModules)) {
    const seenEnabled = new Set<DashboardModuleId>();
    for (const item of raw.enabledModules) {
      if (isDashboardModuleId(item) && !seenEnabled.has(item)) {
        seenEnabled.add(item);
        enabledModules.push(item);
      }
    }
  } else {
    enabledModules = [...SIMPLE_DASHBOARD_MODULES];
  }

  if (enabledModules.length === 0) {
    enabledModules = [order[0] ?? "egg_collection"];
  }

  const quickActionOrder: DashboardQuickActionId[] = [];
  const seenQuickOrder = new Set<DashboardQuickActionId>();
  if (Array.isArray(raw?.quickActionOrder)) {
    for (const item of raw.quickActionOrder) {
      if (isDashboardQuickActionId(item) && !seenQuickOrder.has(item)) {
        seenQuickOrder.add(item);
        quickActionOrder.push(item);
      }
    }
  }
  for (const fallbackAction of ALL_DASHBOARD_QUICK_ACTIONS) {
    if (!seenQuickOrder.has(fallbackAction)) {
      seenQuickOrder.add(fallbackAction);
      quickActionOrder.push(fallbackAction);
    }
  }

  let enabledQuickActions: DashboardQuickActionId[] = [];
  if (Array.isArray(raw?.enabledQuickActions)) {
    const seenQuickEnabled = new Set<DashboardQuickActionId>();
    for (const item of raw.enabledQuickActions) {
      if (isDashboardQuickActionId(item) && !seenQuickEnabled.has(item)) {
        seenQuickEnabled.add(item);
      }
    }
    enabledQuickActions = quickActionOrder.filter((id) => seenQuickEnabled.has(id));
  } else {
    enabledQuickActions = [...quickActionOrder];
  }

  return {
    mode,
    cardSize,
    order,
    enabledModules,
    quickActionOrder,
    enabledQuickActions,
  };
}

export function getVisibleDashboardModules(
  rawConfig?: Partial<DashboardLayoutConfig> | null
): DashboardModuleId[] {
  const config = normalizeDashboardLayout(rawConfig);

  if (config.mode === "simple") {
    return config.order.filter((id) => SIMPLE_MODULES_SET.has(id));
  }

  if (config.mode === "full") {
    return [...config.order];
  }

  const enabledSet = new Set(config.enabledModules);
  const visible = config.order.filter((id) => enabledSet.has(id));
  return visible.length > 0 ? visible : [config.order[0]];
}

export function getVisibleQuickActions(
  rawConfig?: Partial<DashboardLayoutConfig> | null
): DashboardQuickActionId[] {
  const config = normalizeDashboardLayout(rawConfig);
  const order = config.quickActionOrder ?? [...ALL_DASHBOARD_QUICK_ACTIONS];
  const enabledSet = new Set(config.enabledQuickActions ?? ALL_DASHBOARD_QUICK_ACTIONS);
  return order.filter((id) => enabledSet.has(id));
}

export function isQuickActionEnabled(
  config: Partial<DashboardLayoutConfig> | null | undefined,
  actionId: DashboardQuickActionId
): boolean {
  return getVisibleQuickActions(config).includes(actionId);
}

export function resolveDashboardComposition(
  rawConfig?: Partial<DashboardLayoutConfig> | null
): DashboardComposition {
  const normalized = normalizeDashboardLayout(rawConfig);
  return {
    mandatorySections: MANDATORY_DASHBOARD_SECTIONS,
    customizableModules: getVisibleDashboardModules(normalized),
    quickActions: getVisibleQuickActions(normalized),
    cardSize: normalized.cardSize,
    mode: normalized.mode,
  };
}

export function isDashboardModuleEnabled(
  config: Partial<DashboardLayoutConfig> | null | undefined,
  moduleId: DashboardModuleId
): boolean {
  return getVisibleDashboardModules(config).includes(moduleId);
}

export function setDashboardMode(
  rawConfig: Partial<DashboardLayoutConfig> | null | undefined,
  mode: DashboardMode
): DashboardLayoutConfig {
  const config = normalizeDashboardLayout(rawConfig);
  return {
    ...config,
    mode,
  };
}

export function setDashboardCardSize(
  rawConfig: Partial<DashboardLayoutConfig> | null | undefined,
  cardSize: DashboardCardSize
): DashboardLayoutConfig {
  const config = normalizeDashboardLayout(rawConfig);
  return {
    ...config,
    cardSize,
  };
}

export function toggleDashboardModule(
  rawConfig: Partial<DashboardLayoutConfig> | null | undefined,
  moduleId: DashboardModuleId
): { config: DashboardLayoutConfig; blockedLastModule: boolean } {
  const config = normalizeDashboardLayout(rawConfig);
  const activeBefore = getVisibleDashboardModules(config);
  const currentlyActive = activeBefore.includes(moduleId);

  if (currentlyActive && activeBefore.length <= 1) {
    return {
      config,
      blockedLastModule: true,
    };
  }

  const nextEnabled = currentlyActive
    ? activeBefore.filter((id) => id !== moduleId)
    : [...activeBefore, moduleId];

  // Keep enabledModules ordered cleanly by config.order
  const nextSet = new Set(nextEnabled);
  const orderedEnabled = config.order.filter((id) => nextSet.has(id));

  return {
    config: {
      ...config,
      mode: "custom",
      enabledModules: orderedEnabled.length > 0 ? orderedEnabled : [moduleId],
    },
    blockedLastModule: false,
  };
}

export function moveDashboardModule(
  rawConfig: Partial<DashboardLayoutConfig> | null | undefined,
  moduleId: DashboardModuleId,
  direction: "up" | "down"
): DashboardLayoutConfig {
  const config = normalizeDashboardLayout(rawConfig);
  const idx = config.order.indexOf(moduleId);
  if (idx === -1) return config;

  const targetIdx = direction === "up" ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= config.order.length) return config;

  const nextOrder = [...config.order];
  const [item] = nextOrder.splice(idx, 1);
  nextOrder.splice(targetIdx, 0, item);

  const enabledSet = new Set(config.enabledModules);
  return {
    ...config,
    order: nextOrder,
    enabledModules: nextOrder.filter((id) => enabledSet.has(id)),
  };
}

export function reorderDashboardModule(
  rawConfig: Partial<DashboardLayoutConfig> | null | undefined,
  fromId: DashboardModuleId,
  toId: DashboardModuleId
): DashboardLayoutConfig {
  const config = normalizeDashboardLayout(rawConfig);
  if (fromId === toId) return config;

  const fromIdx = config.order.indexOf(fromId);
  const toIdx = config.order.indexOf(toId);
  if (fromIdx === -1 || toIdx === -1) return config;

  const nextOrder = [...config.order];
  const [moved] = nextOrder.splice(fromIdx, 1);
  nextOrder.splice(toIdx, 0, moved);

  const enabledSet = new Set(config.enabledModules);
  return {
    ...config,
    order: nextOrder,
    enabledModules: nextOrder.filter((id) => enabledSet.has(id)),
  };
}

export function toggleQuickAction(
  rawConfig: Partial<DashboardLayoutConfig> | null | undefined,
  actionId: DashboardQuickActionId
): DashboardLayoutConfig {
  const config = normalizeDashboardLayout(rawConfig);
  const order = config.quickActionOrder ?? [...ALL_DASHBOARD_QUICK_ACTIONS];
  const currentEnabled = new Set(config.enabledQuickActions ?? ALL_DASHBOARD_QUICK_ACTIONS);

  if (currentEnabled.has(actionId)) {
    currentEnabled.delete(actionId);
  } else {
    currentEnabled.add(actionId);
  }

  return {
    ...config,
    quickActionOrder: order,
    enabledQuickActions: order.filter((id) => currentEnabled.has(id)),
  };
}

export function moveQuickAction(
  rawConfig: Partial<DashboardLayoutConfig> | null | undefined,
  actionId: DashboardQuickActionId,
  direction: "up" | "down"
): DashboardLayoutConfig {
  const config = normalizeDashboardLayout(rawConfig);
  const order = [...(config.quickActionOrder ?? ALL_DASHBOARD_QUICK_ACTIONS)];
  const idx = order.indexOf(actionId);
  if (idx === -1) return config;

  const targetIdx = direction === "up" ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= order.length) return config;

  const [item] = order.splice(idx, 1);
  order.splice(targetIdx, 0, item);

  const enabledSet = new Set(config.enabledQuickActions ?? ALL_DASHBOARD_QUICK_ACTIONS);
  return {
    ...config,
    quickActionOrder: order,
    enabledQuickActions: order.filter((id) => enabledSet.has(id)),
  };
}

export function reorderQuickAction(
  rawConfig: Partial<DashboardLayoutConfig> | null | undefined,
  fromId: DashboardQuickActionId,
  toId: DashboardQuickActionId
): DashboardLayoutConfig {
  const config = normalizeDashboardLayout(rawConfig);
  if (fromId === toId) return config;

  const order = [...(config.quickActionOrder ?? ALL_DASHBOARD_QUICK_ACTIONS)];
  const fromIdx = order.indexOf(fromId);
  const toIdx = order.indexOf(toId);
  if (fromIdx === -1 || toIdx === -1) return config;

  const [moved] = order.splice(fromIdx, 1);
  order.splice(toIdx, 0, moved);

  const enabledSet = new Set(config.enabledQuickActions ?? ALL_DASHBOARD_QUICK_ACTIONS);
  return {
    ...config,
    quickActionOrder: order,
    enabledQuickActions: order.filter((id) => enabledSet.has(id)),
  };
}

export function resetQuickActions(
  rawConfig?: Partial<DashboardLayoutConfig> | null
): DashboardLayoutConfig {
  const config = normalizeDashboardLayout(rawConfig);
  return {
    ...config,
    quickActionOrder: [...ALL_DASHBOARD_QUICK_ACTIONS],
    enabledQuickActions: [...ALL_DASHBOARD_QUICK_ACTIONS],
  };
}

export function resetDashboardLayout(): DashboardLayoutConfig {
  return {
    mode: DEFAULT_DASHBOARD_LAYOUT.mode,
    cardSize: DEFAULT_DASHBOARD_LAYOUT.cardSize,
    order: [...DEFAULT_DASHBOARD_LAYOUT.order],
    enabledModules: [...DEFAULT_DASHBOARD_LAYOUT.enabledModules],
    quickActionOrder: [...ALL_DASHBOARD_QUICK_ACTIONS],
    enabledQuickActions: [...ALL_DASHBOARD_QUICK_ACTIONS],
  };
}
