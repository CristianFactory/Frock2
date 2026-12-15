import { Bell, BellRing, CheckCircle2, Clock, ExternalLink, Plus, XCircle } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlockBrandDivider,
  FlockEmptyState,
  FlockModuleBanner,
} from "../components/brand/FlockBrandSystem";
import { DailyReminderSettingsCard } from "../components/eggs/DailyReminderSettingsCard";
import { ReminderFormModal, type ReminderFormValues } from "../components/reminders/ReminderFormModal";
import { AppHeader } from "../components/ui/AppHeader";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { ScreenContainer } from "../components/ui/ScreenContainer";
import { SectionHeader } from "../components/ui/SectionHeader";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { economyRepository } from "../core/database/economyRepository";
import { feedRepository } from "../core/database/feedRepository";
import { healthRepository } from "../core/database/healthRepository";
import { reminderRepository } from "../core/database/reminderRepository";
import {
  DEFAULT_NOTIFICATION_PREFS,
  type AutomaticAlertItem,
  type NotificationCategoryPrefs,
  type Reminder,
} from "../core/models";
import { useAppRouter } from "../core/navigation/RouterContext";
import {
  computeAutomaticAlerts,
  requestLocalNotificationPermissions,
} from "../core/notifications/notificationService";
import { useFlockApp } from "../core/state/FlockAppContext";
import { formatDateShort } from "../core/utils/formatting";
import { useTranslation } from "../i18n/I18nProvider";
import { getUiCopy } from "../i18n/uiCopy";
import { useFlockTheme } from "../theme/ThemeProvider";

type ReminderSegment = "pending" | "overdue" | "completed" | "history";

export function RemindersScreen() {
  const { navigate } = useAppRouter();
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const { refreshSummary } = useFlockApp();

  const [segment, setSegment] = useState<ReminderSegment>("pending");
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [autoAlerts, setAutoAlerts] = useState<AutomaticAlertItem[]>([]);
  const [prefs, setPrefs] = useState<NotificationCategoryPrefs>(DEFAULT_NOTIFICATION_PREFS);
  const [permMessage, setPermMessage] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [remList, loadedPrefs, healthRecords, kitItems, feedSupplies, orders, sales, buyers] =
      await Promise.all([
        reminderRepository.listReminders(),
        reminderRepository.getNotificationPrefs(),
        healthRepository.listRecords(),
        healthRepository.listMedicineItems(),
        feedRepository.listSupplies(),
        economyRepository.listOrders(),
        economyRepository.listSales(),
        economyRepository.listBuyers(),
      ]);
    setReminders(remList);
    setPrefs(loadedPrefs);
    setAutoAlerts(
      computeAutomaticAlerts({
        healthRecords,
        kitItems,
        feedSupplies,
        orders,
        sales,
        buyers,
        prefs: loadedPrefs,
      })
    );
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const today = new Date().toISOString().slice(0, 10);

  const pendingReminders = useMemo(
    () => reminders.filter((r) => !r.isCompleted && !r.isCancelled && r.dueAt >= today),
    [reminders, today]
  );
  const overdueReminders = useMemo(
    () => reminders.filter((r) => !r.isCompleted && !r.isCancelled && r.dueAt < today),
    [reminders, today]
  );
  const completedReminders = useMemo(
    () => reminders.filter((r) => r.isCompleted),
    [reminders]
  );

  const pendingAlerts = useMemo(
    () => autoAlerts.filter((a) => !a.isOverdue),
    [autoAlerts]
  );
  const overdueAlerts = useMemo(
    () => autoAlerts.filter((a) => a.isOverdue),
    [autoAlerts]
  );

  const handleRequestPermissions = async () => {
    const res = await requestLocalNotificationPermissions();
    setPermMessage(
      res === "granted" ? t.reminders.permissionGranted : t.reminders.permissionDenied
    );
  };

  const handleTogglePref = async (key: keyof NotificationCategoryPrefs) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    await reminderRepository.saveNotificationPrefs(next);
    await loadData();
  };

  const handleCreateReminder = async (values: ReminderFormValues) => {
    if (!values.title.trim()) {
      setFormError(t.health.errors.titleRequired);
      return;
    }
    setFormError(null);
    await reminderRepository.createReminder(values);
    setModalOpen(false);
    await loadData();
    await refreshSummary();
  };

  const handleComplete = async (id: string) => {
    await reminderRepository.completeReminder(id);
    await loadData();
    await refreshSummary();
  };

  const handleSnooze = async (id: string) => {
    await reminderRepository.snoozeReminder(id, 1);
    await loadData();
    await refreshSummary();
  };

  const handleCancel = async (id: string) => {
    await reminderRepository.cancelReminder(id);
    await loadData();
    await refreshSummary();
  };

  const shownReminders =
    segment === "pending"
      ? pendingReminders
      : segment === "overdue"
        ? overdueReminders
        : segment === "completed"
          ? completedReminders
          : reminders;

  const shownAlerts =
    segment === "pending" ? pendingAlerts : segment === "overdue" ? overdueAlerts : [];

  return (
    <div className="flex flex-col min-h-full">
      <AppHeader
        title={t.reminders.title}
        leftAction="back"
        rightSlot={
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setModalOpen(true);
            }}
            aria-label={t.reminders.newReminder}
            className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer hover:bg-white/10 active:bg-white/15 transition-colors"
          >
            <Plus size={22} color={palette.headerText} strokeWidth={2.3} />
          </button>
        }
      />

      <ScreenContainer>
        <FlockModuleBanner
          title={t.reminders.title}
          subtitle={copy.moduleSubtitles.reminders}
        />

        {/* Permission button */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={handleRequestPermissions}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-bold cursor-pointer"
            style={{
              backgroundColor: palette.surface,
              borderColor: palette.border,
              color: palette.primaryMid,
            }}
          >
            <BellRing size={15} />
            <span>{t.reminders.permissionButton}</span>
          </button>
          {permMessage ? (
            <span className="text-xs font-semibold" style={{ color: palette.textSecondary }}>
              {permMessage}
            </span>
          ) : null}
        </div>

        <SegmentedControl
          value={segment}
          onChange={setSegment}
          options={[
            { value: "pending", label: t.reminders.segments.pending },
            { value: "overdue", label: t.reminders.segments.overdue },
            { value: "completed", label: t.reminders.segments.completed },
            { value: "history", label: t.reminders.segments.history },
          ]}
        />

        {/* Daily Egg Collection Reminder */}
        <div className="flex flex-col gap-2">
          <SectionHeader title={copy.eggs.dailyReminderSettings.sectionTitle} />
          <DailyReminderSettingsCard />
        </div>

        {/* Automatic Alerts */}
        {shownAlerts.length > 0 ? (
          <div className="flex flex-col gap-2">
            <SectionHeader title={t.reminders.automaticTitle} />
            {shownAlerts.map((alert) => (
              <Card key={alert.id}>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge
                        label={t.reminders.categoryLabels[alert.category]}
                        tone={alert.isOverdue ? "danger" : "warning"}
                      />
                      <span className="text-sm font-bold truncate" style={{ color: palette.text }}>
                        {alert.title}
                      </span>
                    </div>
                    <div className="text-xs mt-1 tabular-nums" style={{ color: palette.textMuted }}>
                      {formatDateShort(alert.dueAt, locale)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(alert.route)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer shrink-0"
                    style={{ backgroundColor: palette.primarySoft, color: palette.primary }}
                  >
                    <span>{t.reminders.actions.openRelated}</span>
                    <ExternalLink size={12} />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        ) : null}

        {/* Custom Reminders */}
        <div className="flex flex-col gap-2">
          <SectionHeader title={t.reminders.customTitle} />
          {shownReminders.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {shownReminders.map((r) => (
                <Card key={r.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                        style={{ backgroundColor: palette.primarySoft }}
                      >
                        <Bell size={16} color={palette.primaryMid} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-sm font-bold ${
                              r.isCompleted ? "line-through opacity-60" : ""
                            }`}
                            style={{ color: palette.text }}
                          >
                            {r.title}
                          </span>
                          {r.isCancelled ? (
                            <Badge label={t.reminders.cancelledBadge} tone="danger" />
                          ) : (
                            <Badge label={t.reminders.frequencies[r.frequency]} />
                          )}
                        </div>
                        <div className="text-xs mt-1 tabular-nums" style={{ color: palette.textMuted }}>
                          {formatDateShort(r.dueAt, locale)}
                          {r.dueTime ? ` · ${r.dueTime}` : ""}
                        </div>
                      </div>
                    </div>
                  </div>

                  {!r.isCompleted && !r.isCancelled ? (
                    <div className="flex flex-wrap gap-2 mt-3">
                      <button
                        type="button"
                        onClick={() => handleComplete(r.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold cursor-pointer"
                        style={{ backgroundColor: palette.accentSoft, color: palette.success }}
                      >
                        <CheckCircle2 size={13} />
                        <span>{t.reminders.actions.complete}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSnooze(r.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold cursor-pointer"
                        style={{ backgroundColor: palette.primarySoft, color: palette.primary }}
                      >
                        <Clock size={13} />
                        <span>{t.reminders.actions.snooze1d}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancel(r.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold cursor-pointer"
                        style={{ backgroundColor: palette.dangerSoft, color: palette.danger }}
                      >
                        <XCircle size={13} />
                        <span>{t.reminders.actions.cancel}</span>
                      </button>
                    </div>
                  ) : null}
                </Card>
              ))}
            </div>
          ) : (
            <FlockEmptyState
              kind="reminders"
              title={copy.emptyStates.remindersTitle}
              body={
                segment === "pending"
                  ? t.reminders.emptyPending
                  : segment === "overdue"
                    ? t.reminders.emptyOverdue
                    : segment === "completed"
                      ? t.reminders.emptyCompleted
                      : t.reminders.emptyHistory
              }
              actionLabel={t.reminders.newReminder}
              onAction={() => {
                setFormError(null);
                setModalOpen(true);
              }}
            />
          )}
        </div>

        <FlockBrandDivider />

        {/* Categories Prefs */}
        <div className="flex flex-col gap-2">
          <SectionHeader title={t.reminders.categoriesTitle} />
          <Card>
            <div className="flex flex-col">
              {(
                ["health", "feeding", "cleaning", "inventory", "orders", "payments"] as (keyof NotificationCategoryPrefs)[]
              ).map((key, idx) => (
                <label
                  key={key}
                  className="flex items-center justify-between py-2.5 cursor-pointer"
                  style={
                    idx > 0 ? { borderTop: `1px solid ${palette.border}` } : undefined
                  }
                >
                  <span className="text-sm font-semibold" style={{ color: palette.text }}>
                    {t.reminders.categoryLabels[key]}
                  </span>
                  <input
                    type="checkbox"
                    checked={prefs[key]}
                    onChange={() => handleTogglePref(key)}
                    className="w-4 h-4 cursor-pointer"
                    style={{ accentColor: palette.primary }}
                  />
                </label>
              ))}
            </div>
          </Card>
        </div>

        <ReminderFormModal
          visible={modalOpen}
          errorMessage={formError}
          onSubmit={handleCreateReminder}
          onClose={() => setModalOpen(false)}
        />
      </ScreenContainer>
    </div>
  );
}
