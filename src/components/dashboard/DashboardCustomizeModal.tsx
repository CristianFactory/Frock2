import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BarChart2,
  Calendar,
  CloudSun,
  Coins,
  Egg,
  GripVertical,
  Heart,
  Leaf,
  MapPin,
  RotateCcw,
  ShoppingBag,
  Utensils,
} from "lucide-react";
import React, { useEffect, useState } from "react";
import { GoldenEggVector, HenMiniSilhouette } from "../brand/FlockArtwork";
import { ModalSheet } from "../ui/ModalSheet";
import { WeatherLocationModal } from "./WeatherLocationModal";
import {
  getVisibleDashboardModules,
  getVisibleQuickActions,
  moveDashboardModule,
  moveQuickAction,
  normalizeDashboardLayout,
  reorderDashboardModule,
  reorderQuickAction,
  resetDashboardLayout,
  resetQuickActions,
  setDashboardCardSize,
  setDashboardMode,
  toggleDashboardModule,
  toggleQuickAction,
} from "../../core/dashboard/dashboardLayout";
import type {
  DashboardCardSize,
  DashboardLayoutConfig,
  DashboardMode,
  DashboardModuleId,
  DashboardQuickActionId,
} from "../../core/models";
import {
  DEFAULT_WEATHER_STATE,
  weatherService,
  type PersistedWeatherState,
  type WeatherDisplayMode,
} from "../../core/weather/weatherService";
import { getOnboardingAndWeatherCopy } from "../../i18n/onboardingAndWeatherCopy";
import { useTranslation } from "../../i18n/I18nProvider";
import { getUiCopy } from "../../i18n/uiCopy";
import { useFlockTheme } from "../../theme/ThemeProvider";

interface DashboardCustomizeModalProps {
  visible: boolean;
  layout: DashboardLayoutConfig;
  onChange: (next: DashboardLayoutConfig) => Promise<void> | void;
  onClose: () => void;
}

export function DashboardCustomizeModal({
  visible,
  layout,
  onChange,
  onClose,
}: DashboardCustomizeModalProps) {
  const { palette } = useFlockTheme();
  const { locale } = useTranslation();
  const copy = getUiCopy(locale);
  const cust = copy.dashboard.customization;
  const weatherCopy = getOnboardingAndWeatherCopy(locale).weather;

  const [blockedWarning, setBlockedWarning] = useState(false);
  const [draggingId, setDraggingId] = useState<DashboardModuleId | null>(null);
  const [dragOverId, setDragOverId] = useState<DashboardModuleId | null>(null);
  const [draggingQuickId, setDraggingQuickId] = useState<DashboardQuickActionId | null>(null);
  const [dragOverQuickId, setDragOverQuickId] = useState<DashboardQuickActionId | null>(null);
  const [weatherState, setWeatherState] = useState<PersistedWeatherState>(DEFAULT_WEATHER_STATE);
  const [weatherLocOpen, setWeatherLocOpen] = useState(false);

  const normalized = normalizeDashboardLayout(layout);
  const visibleModules = getVisibleDashboardModules(normalized);
  const visibleSet = new Set(visibleModules);

  const quickActionOrder = normalized.quickActionOrder ?? [
    "register_eggs",
    "new_order",
    "register_autoconsumo",
  ];
  const visibleQuickActions = getVisibleQuickActions(normalized);
  const visibleQuickSet = new Set(visibleQuickActions);

  useEffect(() => {
    if (!visible) {
      setBlockedWarning(false);
      setDraggingId(null);
      setDragOverId(null);
      setDraggingQuickId(null);
      setDragOverQuickId(null);
      setWeatherLocOpen(false);
      return;
    }
    void weatherService.getState().then(setWeatherState).catch(() => {});
    const unsub = weatherService.subscribe(setWeatherState);
    return () => {
      unsub();
    };
  }, [visible]);

  useEffect(() => {
    if (!blockedWarning) return;
    const timer = setTimeout(() => setBlockedWarning(false), 3500);
    return () => clearTimeout(timer);
  }, [blockedWarning]);

  const handleModeChange = (mode: DashboardMode) => {
    setBlockedWarning(false);
    onChange(setDashboardMode(normalized, mode));
  };

  const handleCardSizeChange = (size: DashboardCardSize) => {
    setBlockedWarning(false);
    onChange(setDashboardCardSize(normalized, size));
  };

  const handleToggleModule = (id: DashboardModuleId) => {
    const res = toggleDashboardModule(normalized, id);
    if (res.blockedLastModule) {
      setBlockedWarning(true);
      return;
    }
    setBlockedWarning(false);
    onChange(res.config);
  };

  const handleMove = (id: DashboardModuleId, direction: "up" | "down") => {
    setBlockedWarning(false);
    onChange(moveDashboardModule(normalized, id, direction));
  };

  const handleToggleQuickAction = (id: DashboardQuickActionId) => {
    setBlockedWarning(false);
    onChange(toggleQuickAction(normalized, id));
  };

  const handleMoveQuickAction = (id: DashboardQuickActionId, direction: "up" | "down") => {
    setBlockedWarning(false);
    onChange(moveQuickAction(normalized, id, direction));
  };

  const handleRestoreQuickActions = () => {
    setBlockedWarning(false);
    onChange(resetQuickActions(normalized));
  };

  const handleRestoreDefaults = () => {
    setBlockedWarning(false);
    void weatherService.setDisplayMode("auto").catch(() => {});
    onChange(resetDashboardLayout());
  };

  const renderQuickActionIcon = (id: DashboardQuickActionId, active: boolean) => {
    const color = active ? palette.primary : palette.textMuted;
    switch (id) {
      case "register_eggs":
        return <GoldenEggVector size={20} />;
      case "new_order":
        return <ShoppingBag size={18} color={color} />;
      case "register_autoconsumo":
        return <Utensils size={18} color={color} />;
    }
  };

  const renderModuleIcon = (id: DashboardModuleId, active: boolean) => {
    const color = active ? palette.primary : palette.textMuted;
    switch (id) {
      case "egg_collection":
        return <Egg size={18} color={color} />;
      case "available_eggs":
        return <GoldenEggVector size={19} />;
      case "weather":
        return <CloudSun size={18} color={color} />;
      case "orders_customers":
        return <ShoppingBag size={18} color={color} />;
      case "autoconsumo":
        return <Utensils size={18} color={color} />;
      case "my_hens":
        return <HenMiniSilhouette size={20} color={color} />;
      case "health":
        return <Heart size={18} color={color} />;
      case "feed":
        return <Leaf size={18} color={color} />;
      case "economy":
        return <Coins size={18} color={color} />;
      case "stats":
        return <BarChart2 size={18} color={color} />;
      case "reminders":
        return <Calendar size={18} color={color} />;
    }
  };

  const modes: DashboardMode[] = ["simple", "full", "custom"];
  const sizes: DashboardCardSize[] = ["compact", "large"];

  return (
    <ModalSheet
      visible={visible}
      title={cust.modalTitle}
      onClose={onClose}
      footer={
        <div className="w-full flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-transform"
            style={{
              backgroundColor: palette.surface,
              borderColor: palette.border,
              color: palette.textSecondary,
            }}
          >
            <RotateCcw size={14} />
            <span>{cust.restoreDefaults}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-extrabold cursor-pointer active:scale-[0.98] transition-transform"
            style={{
              backgroundColor: palette.primary,
              color: palette.onPrimary,
            }}
          >
            {cust.done}
          </button>
        </div>
      }
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs leading-relaxed" style={{ color: palette.textSecondary }}>
          {cust.modalSubtitle}
        </p>
        <span
          className="shrink-0 text-[11px] font-extrabold px-2.5 py-1 rounded-full tabular-nums"
          style={{ backgroundColor: palette.primarySoft, color: palette.primary }}
        >
          {cust.activeCountLabel(visibleModules.length, normalized.order.length)}
        </span>
      </div>

      {/* Modular Quick Shortcuts Customization (Independent from Dashboard Modules) */}
      <div
        className="rounded-2xl border p-3 flex flex-col gap-2"
        style={{
          backgroundColor: palette.surfaceMuted,
          borderColor: palette.border,
        }}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold" style={{ color: palette.text }}>
                {cust.quickActionsSectionTitle}
              </span>
              <span
                className="text-[10px] font-bold tabular-nums"
                style={{ color: palette.primary }}
              >
                {cust.quickActionsCountLabel(visibleQuickActions.length, quickActionOrder.length)}
              </span>
            </div>
            <p className="text-[11px] leading-snug mt-0.5" style={{ color: palette.textMuted }}>
              {cust.quickActionsHint}
            </p>
          </div>

          <button
            type="button"
            onClick={handleRestoreQuickActions}
            className="min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 active:scale-[0.98] transition-transform"
            style={{
              backgroundColor: palette.surface,
              borderColor: palette.border,
              color: palette.textSecondary,
            }}
          >
            <RotateCcw size={12} />
            <span>{cust.restoreQuickActions}</span>
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          {quickActionOrder.map((actionId, idx) => {
            const isVisible = visibleQuickSet.has(actionId);
            const info = cust.quickActionsItems[actionId];
            const isDragging = draggingQuickId === actionId;
            const isDragTarget = dragOverQuickId === actionId && draggingQuickId !== actionId;

            return (
              <div
                key={actionId}
                draggable
                onDragStart={() => setDraggingQuickId(actionId)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (draggingQuickId && draggingQuickId !== actionId) {
                    setDragOverQuickId(actionId);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverQuickId === actionId) setDragOverQuickId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggingQuickId && draggingQuickId !== actionId) {
                    onChange(reorderQuickAction(normalized, draggingQuickId, actionId));
                  }
                  setDraggingQuickId(null);
                  setDragOverQuickId(null);
                }}
                onDragEnd={() => {
                  setDraggingQuickId(null);
                  setDragOverQuickId(null);
                }}
                className="rounded-xl border px-2.5 py-2 flex items-center gap-2 transition-all"
                style={{
                  backgroundColor: isDragTarget
                    ? palette.primarySoft
                    : isVisible
                      ? palette.surface
                      : palette.background,
                  borderColor: isDragTarget ? palette.primary : palette.border,
                  opacity: isDragging ? 0.55 : isVisible ? 1 : 0.72,
                }}
              >
                <span
                  className="cursor-grab active:cursor-grabbing p-0.5 shrink-0 touch-none"
                  style={{ color: palette.textMuted }}
                  aria-hidden="true"
                >
                  <GripVertical size={15} />
                </span>

                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: isVisible ? palette.primarySoft : palette.surfaceMuted,
                  }}
                >
                  {renderQuickActionIcon(actionId, isVisible)}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold truncate" style={{ color: palette.text }}>
                    {info.title}
                  </div>
                  <div className="text-[10px] leading-tight truncate" style={{ color: palette.textMuted }}>
                    {info.description}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleMoveQuickAction(actionId, "up")}
                    disabled={idx === 0}
                    aria-label={`${cust.quickActionsMoveUp}: ${info.title}`}
                    className="min-w-[34px] min-h-[34px] rounded-lg border flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: palette.surfaceMuted,
                      borderColor: palette.border,
                      color: palette.textSecondary,
                    }}
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveQuickAction(actionId, "down")}
                    disabled={idx === quickActionOrder.length - 1}
                    aria-label={`${cust.quickActionsMoveDown}: ${info.title}`}
                    className="min-w-[34px] min-h-[34px] rounded-lg border flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: palette.surfaceMuted,
                      borderColor: palette.border,
                      color: palette.textSecondary,
                    }}
                  >
                    <ArrowDown size={14} />
                  </button>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isVisible}
                  aria-label={info.title}
                  onClick={() => handleToggleQuickAction(actionId)}
                  className="relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 focus:outline-none"
                  style={{
                    backgroundColor: isVisible ? palette.primary : palette.border,
                  }}
                >
                  <span
                    className="pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-150"
                    style={{
                      transform: isVisible ? "translateX(20px)" : "translateX(0px)",
                    }}
                  />
                </button>
              </div>
            );
          })}
        </div>

        <p className="text-[11px] leading-snug" style={{ color: palette.textMuted }}>
          {cust.quickActionsHiddenNote}
        </p>
      </div>

      {/* 3-Mode Selector */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-extrabold" style={{ color: palette.text }}>
          {cust.modeLabel}
        </span>
        <div className="grid grid-cols-3 gap-2">
          {modes.map((m) => {
            const active = normalized.mode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => handleModeChange(m)}
                aria-pressed={active}
                className="min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? palette.primary : palette.surfaceMuted,
                  borderColor: active ? palette.primary : palette.border,
                  color: active ? palette.onPrimary : palette.text,
                }}
              >
                {cust.modes[m].title}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] leading-snug" style={{ color: palette.textMuted }}>
          {cust.modes[normalized.mode].hint}
        </p>
      </div>

      {/* Card Size Selector */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-extrabold" style={{ color: palette.text }}>
          {cust.cardSizeLabel}
        </span>
        <div className="grid grid-cols-2 gap-2">
          {sizes.map((s) => {
            const active = normalized.cardSize === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => handleCardSizeChange(s)}
                aria-pressed={active}
                className="min-h-[44px] px-3 py-2 rounded-xl border text-left cursor-pointer transition-colors flex flex-col justify-center"
                style={{
                  backgroundColor: active ? palette.primarySoft : palette.surfaceMuted,
                  borderColor: active ? palette.primary : palette.border,
                }}
              >
                <span
                  className="text-xs font-extrabold"
                  style={{ color: active ? palette.primary : palette.text }}
                >
                  {cust.cardSizes[s].title}
                </span>
                <span className="text-[10px] leading-tight mt-0.5" style={{ color: palette.textMuted }}>
                  {cust.cardSizes[s].hint}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Minimum 1 Module Guardrail Warning */}
      {blockedWarning ? (
        <div
          role="alert"
          className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2"
          style={{ backgroundColor: palette.warningSoft, borderColor: palette.warning }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle size={16} color={palette.warning} className="shrink-0" />
            <span className="text-xs font-bold" style={{ color: palette.text }}>
              {cust.minOneWarning}
            </span>
          </div>
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="text-xs font-extrabold underline shrink-0 cursor-pointer"
            style={{ color: palette.primary }}
          >
            {cust.restoreDefaults}
          </button>
        </div>
      ) : null}

      {/* Real Modules List + Drag & Drop + Accessible Up/Down Reordering */}
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-extrabold" style={{ color: palette.text }}>
            {cust.modulesSectionTitle}
          </span>
          <span className="text-[11px]" style={{ color: palette.textMuted }}>
            {cust.reorderHint}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {normalized.order.map((moduleId, idx) => {
            const isVisible = visibleSet.has(moduleId);
            const info = cust.modules[moduleId];
            const isDragging = draggingId === moduleId;
            const isDragTarget = dragOverId === moduleId && draggingId !== moduleId;

            return (
              <div
                key={moduleId}
                draggable
                onDragStart={() => setDraggingId(moduleId)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (draggingId && draggingId !== moduleId) {
                    setDragOverId(moduleId);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverId === moduleId) setDragOverId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggingId && draggingId !== moduleId) {
                    onChange(reorderDashboardModule(normalized, draggingId, moduleId));
                  }
                  setDraggingId(null);
                  setDragOverId(null);
                }}
                onDragEnd={() => {
                  setDraggingId(null);
                  setDragOverId(null);
                }}
                className="rounded-2xl border px-3 py-2.5 flex flex-col gap-2 transition-all"
                style={{
                  backgroundColor: isDragTarget
                    ? palette.primarySoft
                    : isVisible
                      ? palette.surface
                      : palette.surfaceMuted,
                  borderColor: isDragTarget ? palette.primary : palette.border,
                  opacity: isDragging ? 0.55 : isVisible ? 1 : 0.78,
                }}
              >
                <div className="flex items-center gap-2.5">
                  {/* Drag Handle */}
                  <span
                    className="cursor-grab active:cursor-grabbing p-1 shrink-0 touch-none"
                    style={{ color: palette.textMuted }}
                    aria-hidden="true"
                  >
                    <GripVertical size={16} />
                  </span>

                  {/* Module Icon */}
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: isVisible ? palette.primarySoft : palette.background,
                    }}
                  >
                    {renderModuleIcon(moduleId, isVisible)}
                  </div>

                  {/* Title & Description */}
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-xs font-extrabold truncate"
                      style={{ color: palette.text }}
                    >
                      {info.title}
                    </div>
                    <div
                      className="text-[11px] leading-snug line-clamp-2"
                      style={{ color: palette.textMuted }}
                    >
                      {info.description}
                    </div>
                  </div>

                  {/* Reorder Arrows (Accessible Mobile Touch Controls) */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleMove(moduleId, "up")}
                      disabled={idx === 0}
                      aria-label={`${cust.moveUp}: ${info.title}`}
                      className="min-w-[38px] min-h-[38px] rounded-lg border flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                      style={{
                        backgroundColor: palette.surfaceMuted,
                        borderColor: palette.border,
                        color: palette.textSecondary,
                      }}
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(moduleId, "down")}
                      disabled={idx === normalized.order.length - 1}
                      aria-label={`${cust.moveDown}: ${info.title}`}
                      className="min-w-[38px] min-h-[38px] rounded-lg border flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                      style={{
                        backgroundColor: palette.surfaceMuted,
                        borderColor: palette.border,
                        color: palette.textSecondary,
                      }}
                    >
                      <ArrowDown size={15} />
                    </button>
                  </div>

                  {/* Visibility Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isVisible}
                    aria-label={info.title}
                    onClick={() => handleToggleModule(moduleId)}
                    className="relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 focus:outline-none"
                    style={{
                      backgroundColor: isVisible ? palette.primary : palette.border,
                    }}
                  >
                    <span
                      className="pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-150"
                      style={{
                        transform: isVisible ? "translateX(20px)" : "translateX(0px)",
                      }}
                    />
                  </button>
                </div>

                {/* Weather-specific per-module controls (format + area selector) */}
                {moduleId === "weather" && isVisible ? (
                  <div
                    className="pt-2 border-t flex flex-wrap items-center justify-between gap-2"
                    style={{ borderColor: palette.border }}
                  >
                    <div className="flex items-center gap-1 flex-wrap">
                      {(["auto", "compact", "expanded"] as WeatherDisplayMode[]).map((modeOption) => {
                        const selected = weatherState.displayMode === modeOption;
                        return (
                          <button
                            key={modeOption}
                            type="button"
                            onClick={() => void weatherService.setDisplayMode(modeOption)}
                            className="min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors"
                            style={{
                              backgroundColor: selected
                                ? palette.primary
                                : palette.surfaceMuted,
                              borderColor: selected ? palette.primary : palette.border,
                              color: selected ? palette.onPrimary : palette.textSecondary,
                            }}
                          >
                            {weatherCopy.formatOptions[modeOption]}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => setWeatherLocOpen(true)}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      style={{
                        backgroundColor: palette.primarySoft,
                        borderColor: palette.crestBorder,
                        color: palette.primary,
                      }}
                    >
                      <MapPin size={12} />
                      <span className="truncate max-w-[140px]">
                        {weatherState.location?.name || weatherCopy.changeLocationCta}
                      </span>
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        <p className="text-[11px] leading-snug pt-1" style={{ color: palette.textMuted }}>
          {cust.hiddenNote}
        </p>
      </div>

      <WeatherLocationModal
        visible={weatherLocOpen}
        locale={locale}
        currentLocation={weatherState.location}
        onLocationSelected={async () => {
          await weatherService.getForecastForDashboard(locale, { forceRefresh: true });
        }}
        onClose={() => setWeatherLocOpen(false)}
      />
    </ModalSheet>
  );
}
