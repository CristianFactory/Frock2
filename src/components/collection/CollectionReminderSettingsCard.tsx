import { Award, Bell, Info } from "lucide-react";
import React, { useEffect, useState } from "react";
import {
  getNotificationCapabilityStatus,
  normalizeCollectionReminderConfig,
  resolveNotificationCapabilityStatus,
  type NotificationCapabilityStatus,
} from "../../core/collection/weeklyChallenge";
import type { CollectionReminderWeekday } from "../../core/models";
import { requestLocalNotificationPermissions } from "../../core/notifications/notificationService";
import { useFlockApp } from "../../core/state/FlockAppContext";
import { getCollectionCopy } from "../../i18n/collectionCopy";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { Card } from "../ui/Card";

const COLLECTION_WEEKDAY_ITEMS: {
  day: CollectionReminderWeekday;
  slot: "monday" | "wednesday" | "friday" | "sunday";
}[] = [
  { day: 1, slot: "monday" },
  { day: 3, slot: "wednesday" },
  { day: 5, slot: "friday" },
  { day: 0, slot: "sunday" },
];

export function CollectionReminderSettingsCard() {
  const { palette } = useFlockTheme();
  const { locale } = useTranslation();
  const copy = getCollectionCopy(locale).collectionReminders;
  const { settings, updateSettings } = useFlockApp();

  const cfg = normalizeCollectionReminderConfig(settings.collectionReminder);
  const [capability, setCapability] = useState<NotificationCapabilityStatus>(() =>
    getNotificationCapabilityStatus()
  );
  const [requestingPermission, setRequestingPermission] = useState(false);

  useEffect(() => {
    let active = true;
    const syncPermission = async () => {
      const next = await resolveNotificationCapabilityStatus();
      if (active) setCapability(next);
    };
    void syncPermission();
    const onFocus = () => {
      void syncPermission();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const toggleDay = async (day: CollectionReminderWeekday) => {
    const exists = cfg.weekdays.includes(day);
    const next = exists
      ? cfg.weekdays.filter((d) => d !== day)
      : ([...cfg.weekdays, day] as CollectionReminderWeekday[]);

    await updateSettings({
      collectionReminder: {
        ...cfg,
        weekdays: next,
      },
    });
  };

  const handleRequestNotifications = async () => {
    setRequestingPermission(true);
    try {
      await requestLocalNotificationPermissions();
    } finally {
      const next = await resolveNotificationCapabilityStatus();
      setCapability(next);
      setRequestingPermission(false);
    }
  };

  const permissionStatusText =
    capability.permission === "granted"
      ? copy.statusGranted
      : capability.permission === "denied"
        ? copy.statusDenied
        : capability.permission === "default"
          ? copy.statusDefault
          : copy.statusUnavailable;

  return (
    <Card>
      <div className="flex flex-col gap-3.5">
        <label className="flex items-start justify-between gap-3 cursor-pointer">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
              style={{ backgroundColor: palette.primarySoft }}
            >
              <Award size={16} color={palette.primaryMid} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold" style={{ color: palette.text }}>
                {copy.enableLabel}
              </div>
              <div className="text-xs mt-0.5 leading-snug" style={{ color: palette.textMuted }}>
                {copy.enableHint}
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={cfg.enabled}
            onChange={(e) =>
              updateSettings({
                collectionReminder: {
                  ...cfg,
                  enabled: e.target.checked,
                },
              })
            }
            className="w-5 h-5 shrink-0 cursor-pointer mt-1"
            style={{ accentColor: palette.primary }}
          />
        </label>

        {cfg.enabled ? (
          <>
            <div className="h-px" style={{ backgroundColor: palette.border }} />

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
                {copy.timeLabel}
              </span>
              <input
                type="time"
                value={cfg.time || "18:00"}
                onChange={(e) =>
                  updateSettings({
                    collectionReminder: {
                      ...cfg,
                      time: e.target.value || "18:00",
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
                {copy.weekdaysLabel}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {COLLECTION_WEEKDAY_ITEMS.map(({ day, slot }) => {
                  const selected = cfg.weekdays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      aria-pressed={selected}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5"
                      style={{
                        backgroundColor: selected ? palette.primary : palette.surfaceMuted,
                        borderColor: selected ? palette.primary : palette.border,
                        color: selected ? palette.onPrimary : palette.textSecondary,
                      }}
                    >
                      <span>{copy.dayNames[slot]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="h-px" style={{ backgroundColor: palette.border }} />

            {/* Permission explanation + explicit manual opt-in + honest background note */}
            <div
              className="rounded-xl border p-3 flex flex-col gap-2"
              style={{
                backgroundColor: palette.surfaceMuted,
                borderColor: palette.border,
              }}
            >
              <div className="flex items-start gap-2">
                <Bell size={15} color={palette.primaryMid} className="shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold" style={{ color: palette.text }}>
                    {copy.notificationStatusTitle}
                  </div>
                  <div className="text-[11px] font-semibold mt-0.5" style={{ color: palette.textSecondary }}>
                    {permissionStatusText}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Info size={14} color={palette.textMuted} className="shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1 flex flex-col gap-1">
                  <div className="text-[11px] font-bold" style={{ color: palette.text }}>
                    {copy.permissionExplainTitle}
                  </div>
                  <p className="text-[11px] leading-snug" style={{ color: palette.textMuted }}>
                    {copy.permissionExplainBody}
                  </p>
                  {!capability.supportsBackgroundScheduledPush ? (
                    <p className="text-[11px] leading-snug" style={{ color: palette.textMuted }}>
                      {copy.backgroundLimitationNote}
                    </p>
                  ) : null}
                </div>
              </div>

              {capability.supportsBrowserNotifications && capability.permission === "default" ? (
                <button
                  type="button"
                  disabled={requestingPermission}
                  onClick={handleRequestNotifications}
                  className="self-start min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-60"
                  style={{
                    backgroundColor: palette.primary,
                    color: palette.onPrimary,
                  }}
                >
                  {copy.requestPermissionCta}
                </button>
              ) : null}
            </div>
          </>
        ) : null}
      </div>
    </Card>
  );
}
