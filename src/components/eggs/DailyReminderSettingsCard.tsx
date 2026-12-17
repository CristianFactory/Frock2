import { Bell } from "lucide-react";
import React from "react";
import { checkNativeNotificationPermission } from "../../core/notifications/nativeNotificationScheduler";
import { requestLocalNotificationPermissions } from "../../core/notifications/notificationService";
import { isNativePlatformRuntime } from "../../core/platform/webStorage";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { useTranslation } from "../../i18n/I18nProvider";
import { getUiCopy } from "../../i18n/uiCopy";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { Card } from "../ui/Card";

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // L M X J V S D

export function DailyReminderSettingsCard() {
  const { palette } = useFlockTheme();
  const { locale } = useTranslation();
  const copy = getUiCopy(locale);
  const { settings, updateSettings } = useFlockApp();

  const cfg = settings.dailyEggReminder;
  const activeWeekdays = cfg.weekdays?.length ? cfg.weekdays : [0, 1, 2, 3, 4, 5, 6];

  const handleToggleEnabled = async (enabled: boolean) => {
    await updateSettings({
      dailyEggReminder: {
        ...cfg,
        enabled,
      },
    });
    if (enabled && isNativePlatformRuntime()) {
      const currentPerm = await checkNativeNotificationPermission();
      if (currentPerm === "default") {
        await requestLocalNotificationPermissions();
      }
    }
  };

  const toggleDay = (day: number) => {
    const exists = activeWeekdays.includes(day);
    const next = exists
      ? activeWeekdays.filter((d) => d !== day)
      : [...activeWeekdays, day];
    if (next.length === 0) return; // keep at least one active day when enabled
    updateSettings({
      dailyEggReminder: {
        ...cfg,
        weekdays: next,
      },
    });
  };

  return (
    <Card>
      <div className="flex flex-col gap-3.5">
        <label className="flex items-start justify-between gap-3 cursor-pointer">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
              style={{ backgroundColor: palette.primarySoft }}
            >
              <Bell size={16} color={palette.primaryMid} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold" style={{ color: palette.text }}>
                {copy.eggs.dailyReminderSettings.enableLabel}
              </div>
              <div className="text-xs mt-0.5 leading-snug" style={{ color: palette.textMuted }}>
                {copy.eggs.dailyReminderSettings.enableHint}
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={cfg.enabled}
            onChange={(e) => {
              void handleToggleEnabled(e.target.checked);
            }}
            className="w-5 h-5 shrink-0 cursor-pointer mt-1"
            style={{ accentColor: palette.primary }}
          />
        </label>

        {cfg.enabled ? (
          <>
            <div
              className="h-px"
              style={{ backgroundColor: palette.border }}
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
                {copy.eggs.dailyReminderSettings.timeLabel}
              </span>
              <input
                type="time"
                value={cfg.time || "20:00"}
                onChange={(e) =>
                  updateSettings({
                    dailyEggReminder: {
                      ...cfg,
                      time: e.target.value || "20:00",
                    },
                  })
                }
                className="rounded-xl border px-3 py-1.5 text-sm font-bold outline-none tabular-nums"
                style={{
                  backgroundColor: palette.surfaceMuted,
                  borderColor: palette.border,
                  color: palette.text,
                }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
                {copy.eggs.dailyReminderSettings.weekdaysLabel}
              </span>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAY_ORDER.map((dayIdx) => {
                  const selected = activeWeekdays.includes(dayIdx);
                  return (
                    <button
                      key={dayIdx}
                      type="button"
                      onClick={() => toggleDay(dayIdx)}
                      className="min-h-[36px] rounded-xl border text-xs font-extrabold cursor-pointer transition-colors"
                      style={{
                        backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                        borderColor: selected ? palette.primary : palette.border,
                        color: selected ? palette.onPrimary : palette.textSecondary,
                      }}
                    >
                      {copy.eggs.dailyReminderSettings.weekdayLetters[dayIdx]}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </Card>
  );
}
