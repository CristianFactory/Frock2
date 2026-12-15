import {
  CheckSquare,
  Edit3,
  HeartPulse,
  Pill,
  Plus,
  Square,
  Trash2,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlockBrandDivider,
  FlockEmptyState,
  FlockModuleBanner,
} from "../components/brand/FlockBrandSystem";
import { ConfirmDeleteModal } from "../components/flock/ConfirmDeleteModal";
import { HealthRecordFormModal, type HealthFormValues } from "../components/health/HealthRecordFormModal";
import { MedicineKitModal, type KitFormValues } from "../components/health/MedicineKitModal";
import { MedicineUsageModal } from "../components/health/MedicineUsageModal";
import { AppHeader } from "../components/ui/AppHeader";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { ScreenContainer } from "../components/ui/ScreenContainer";
import { SectionHeader } from "../components/ui/SectionHeader";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { isoDateOffset } from "../core/database/eggRepository";
import { flockRepository } from "../core/database/flockRepository";
import { getKitItemAlert, healthRepository } from "../core/database/healthRepository";
import type {
  Coop,
  FlockGroup,
  HealthRecord,
  HealthRecordStatus,
  HealthRecordType,
  Hen,
  MedicineKitItem,
  MedicineUsageLog,
  Reminder,
} from "../core/models";
import { useFlockApp } from "../core/state/FlockAppContext";
import { mapHealthError } from "../core/utils/errorMessages";
import { formatDateShort } from "../core/utils/formatting";
import { useTranslation } from "../i18n/I18nProvider";
import { getUiCopy } from "../i18n/uiCopy";
import { useFlockTheme } from "../theme/ThemeProvider";

type HealthSegment = "records" | "treatments" | "prevention" | "kit";
type StatusFilter = "all" | HealthRecordStatus;

export function HealthScreen() {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const { refreshSummary } = useFlockApp();

  const [segment, setSegment] = useState<HealthSegment>("records");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [kitItems, setKitItems] = useState<MedicineKitItem[]>([]);
  const [usageLogs, setUsageLogs] = useState<MedicineUsageLog[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [coops, setCoops] = useState<Coop[]>([]);
  const [groups, setGroups] = useState<FlockGroup[]>([]);
  const [hens, setHens] = useState<Hen[]>([]);

  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<HealthRecord | null>(null);
  const [deletingRecord, setDeletingRecord] = useState<HealthRecord | null>(null);

  const [kitModalOpen, setKitModalOpen] = useState(false);
  const [editingKitItem, setEditingKitItem] = useState<MedicineKitItem | null>(null);
  const [deletingKitItem, setDeletingKitItem] = useState<MedicineKitItem | null>(null);
  const [usingKitItem, setUsingKitItem] = useState<MedicineKitItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [recList, kitList, usageList, remList, coopList, groupList, henList] =
      await Promise.all([
        healthRepository.listRecords(),
        healthRepository.listMedicineItems(),
        healthRepository.listMedicineUsage(),
        healthRepository.listHealthReminders(),
        flockRepository.listCoops(false),
        flockRepository.listGroups({ includeDemo: false }),
        flockRepository.listHens({ includeDemo: false }),
      ]);
    setRecords(recList);
    setKitItems(kitList);
    setUsageLogs(usageList);
    setReminders(remList);
    setCoops(coopList);
    setGroups(groupList);
    setHens(henList);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const targetLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of coops) map.set(`coop:${c.id}`, c.name);
    for (const g of groups) map.set(`group:${g.id}`, g.name);
    for (const h of hens) {
      map.set(`hen:${h.id}`, h.name ? `${h.name} (${h.ringCode})` : h.ringCode);
    }
    return map;
  }, [coops, groups, hens]);

  const filteredRecords = useMemo(
    () => records.filter((r) => (statusFilter === "all" ? true : r.status === statusFilter)),
    [records, statusFilter]
  );

  const treatmentRecords = useMemo(
    () => records.filter((r) => r.type === "treatment"),
    [records]
  );

  const preventionRecords = useMemo(
    () =>
      records.filter(
        (r) =>
          r.type === "vaccination" || r.type === "deworming" || r.type === "prevention"
      ),
    [records]
  );

  const soonEndDate = isoDateOffset(3);

  const defaultRecordType: HealthRecordType =
    segment === "treatments"
      ? "treatment"
      : segment === "prevention"
        ? "vaccination"
        : "illness";

  const handleSaveRecord = async (values: HealthFormValues) => {
    setFormError(null);
    try {
      if (editingRecord) {
        await healthRepository.updateRecord(editingRecord.id, values);
      } else {
        await healthRepository.createRecord(values);
      }
      setRecordModalOpen(false);
      setEditingRecord(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapHealthError(err, t.health.errors));
    }
  };

  const handleDeleteRecord = async () => {
    if (!deletingRecord) return;
    await healthRepository.deleteRecord(deletingRecord.id);
    setDeletingRecord(null);
    await loadData();
    await refreshSummary();
  };

  const handleSaveKitItem = async (values: KitFormValues) => {
    setFormError(null);
    try {
      if (editingKitItem) {
        await healthRepository.updateMedicineItem(editingKitItem.id, values);
      } else {
        await healthRepository.createMedicineItem(values);
      }
      setKitModalOpen(false);
      setEditingKitItem(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapHealthError(err, t.health.errors));
    }
  };

  const handleDeleteKitItem = async () => {
    if (!deletingKitItem) return;
    await healthRepository.deleteMedicineItem(deletingKitItem.id);
    setDeletingKitItem(null);
    await loadData();
    await refreshSummary();
  };

  const handleRecordUsage = async (
    quantityUsed: number,
    usedAt: string,
    notes: string
  ) => {
    if (!usingKitItem) return;
    setFormError(null);
    try {
      await healthRepository.recordMedicineUsage(
        usingKitItem.id,
        quantityUsed,
        usedAt,
        null,
        notes
      );
      setUsingKitItem(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapHealthError(err, t.health.errors));
    }
  };

  const handleToggleReminder = async (rem: Reminder) => {
    await healthRepository.toggleReminderCompleted(rem.id, !rem.isCompleted);
    await loadData();
  };

  const statusTone = (status: HealthRecordStatus) =>
    status === "active" ? "danger" : status === "monitoring" ? "warning" : "accent";

  const statusDotColor = (status: HealthRecordStatus) =>
    status === "active"
      ? palette.danger
      : status === "monitoring"
        ? palette.warning
        : palette.accent;

  const renderRecordCard = (r: HealthRecord) => {
    const targetName = targetLabelMap.get(`${r.targetType}:${r.targetId}`) ?? "—";
    const endingSoon = Boolean(
      r.status !== "resolved" && r.endDate && r.endDate <= soonEndDate
    );
    return (
      <Card key={r.id}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 mt-0.5"
              style={{
                backgroundColor:
                  r.status === "active"
                    ? palette.dangerSoft
                    : r.status === "monitoring"
                      ? palette.warningSoft
                      : palette.primarySoft,
              }}
            >
              <HeartPulse size={18} color={statusDotColor(r.status)} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-bold truncate" style={{ color: palette.text }}>
                {r.title}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap text-xs mt-0.5" style={{ color: palette.textMuted }}>
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: statusDotColor(r.status) }}
                />
                <span className="font-semibold" style={{ color: palette.textSecondary }}>
                  {t.health.statuses[r.status]}
                </span>
                <span>·</span>
                <span>{t.health.types[r.type]}</span>
                {endingSoon ? <Badge label={t.health.endingSoonBadge} tone="warning" /> : null}
              </div>
              <div className="text-xs mt-1 tabular-nums" style={{ color: palette.textMuted }}>
                {t.health.targets[r.targetType]}: {targetName} ·{" "}
                {formatDateShort(r.recordedAt, locale)}
              </div>
              {r.medication || r.dosage ? (
                <div className="text-xs mt-1 font-semibold" style={{ color: palette.primaryMid }}>
                  {[r.medication, r.dosage].filter(Boolean).join(" · ")}
                </div>
              ) : null}
              {r.nextDueAt ? (
                <div className="text-xs mt-0.5 tabular-nums" style={{ color: palette.primary }}>
                  {t.health.form.nextDueAtLabel}: {formatDateShort(r.nextDueAt, locale)}
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setEditingRecord(r);
                setRecordModalOpen(true);
              }}
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
              aria-label={t.health.editRecord}
            >
              <Edit3 size={14} color={palette.primary} />
            </button>
            <button
              type="button"
              onClick={() => setDeletingRecord(r)}
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{ backgroundColor: palette.dangerSoft, borderColor: palette.danger }}
              aria-label={t.flock.actions.delete}
            >
              <Trash2 size={14} color={palette.danger} />
            </button>
          </div>
        </div>
      </Card>
    );
  };

  // Preserve statusTone reference cleanly if any helper inspects it
  void statusTone;

  return (
    <div className="flex flex-col min-h-full">
      <AppHeader
        title={t.health.title}
        leftAction="back"
        rightSlot={
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              if (segment === "kit") {
                setEditingKitItem(null);
                setKitModalOpen(true);
              } else {
                setEditingRecord(null);
                setRecordModalOpen(true);
              }
            }}
            aria-label={segment === "kit" ? t.health.newKitItem : t.health.newRecord}
            className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer hover:bg-white/10 active:bg-white/15 transition-colors"
          >
            <Plus size={22} color={palette.headerText} strokeWidth={2.3} />
          </button>
        }
      />

      <ScreenContainer>
        <FlockModuleBanner
          title={t.health.title}
          subtitle={copy.moduleSubtitles.health}
        />

        {/* Segments */}
        <SegmentedControl
          value={segment}
          onChange={setSegment}
          options={[
            { value: "records", label: t.health.segments.records },
            { value: "treatments", label: t.health.segments.treatments },
            { value: "prevention", label: t.health.segments.prevention },
            { value: "kit", label: t.health.segments.kit },
          ]}
        />

        {/* RECORDS */}
        {segment === "records" ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(["all", "active", "monitoring", "resolved"] as StatusFilter[]).map((st) => {
                const selected = statusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className="px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors"
                    style={{
                      backgroundColor: selected ? palette.primarySoft : "transparent",
                      color: selected ? palette.primary : palette.textMuted,
                    }}
                  >
                    {st === "all" ? t.flock.henStatuses.all : t.health.statuses[st]}
                  </button>
                );
              })}
            </div>

            {filteredRecords.length > 0 ? (
              <div className="flex flex-col gap-2.5">{filteredRecords.map(renderRecordCard)}</div>
            ) : (
              <FlockEmptyState
                kind="health"
                title={copy.emptyStates.healthTitle}
                body={copy.emptyStates.healthBody}
                actionLabel={t.health.newRecord}
                onAction={() => {
                  setFormError(null);
                  setEditingRecord(null);
                  setRecordModalOpen(true);
                }}
              />
            )}
          </div>
        ) : null}

        {/* TREATMENTS */}
        {segment === "treatments" ? (
          treatmentRecords.length > 0 ? (
            <div className="flex flex-col gap-2.5">{treatmentRecords.map(renderRecordCard)}</div>
          ) : (
            <FlockEmptyState
              kind="health"
              title={t.health.segments.treatments}
              body={t.health.noTreatments}
              actionLabel={t.health.newRecord}
              onAction={() => {
                setFormError(null);
                setEditingRecord(null);
                setRecordModalOpen(true);
              }}
            />
          )
        ) : null}

        {/* PREVENTION + REMINDERS */}
        {segment === "prevention" ? (
          <div className="flex flex-col gap-4">
            {preventionRecords.length > 0 ? (
              <div className="flex flex-col gap-2.5">{preventionRecords.map(renderRecordCard)}</div>
            ) : (
              <FlockEmptyState
                kind="health"
                title={t.health.segments.prevention}
                body={t.health.noPrevention}
                actionLabel={t.health.newRecord}
                onAction={() => {
                  setFormError(null);
                  setEditingRecord(null);
                  setRecordModalOpen(true);
                }}
              />
            )}

            {reminders.length > 0 ? (
              <div className="flex flex-col gap-2">
                <FlockBrandDivider />
                <SectionHeader title={t.health.remindersTitle} />
                <Card>
                  <div className="flex flex-col">
                    {reminders.map((rem, idx) => (
                      <button
                        key={rem.id}
                        type="button"
                        onClick={() => handleToggleReminder(rem)}
                        className="flex items-center justify-between py-2.5 gap-3 text-left cursor-pointer"
                        style={
                          idx > 0 ? { borderTop: `1px solid ${palette.border}` } : undefined
                        }
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {rem.isCompleted ? (
                            <CheckSquare size={18} color={palette.accent} />
                          ) : (
                            <Square size={18} color={palette.textMuted} />
                          )}
                          <span
                            className={`text-sm font-semibold truncate ${
                              rem.isCompleted ? "line-through opacity-60" : ""
                            }`}
                            style={{ color: palette.text }}
                          >
                            {rem.title}
                          </span>
                        </div>
                        <span className="text-xs shrink-0 tabular-nums" style={{ color: palette.textMuted }}>
                          {formatDateShort(rem.dueAt, locale)}
                        </span>
                      </button>
                    ))}
                  </div>
                </Card>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* MEDICINE KIT */}
        {segment === "kit" ? (
          <div className="flex flex-col gap-4">
            {kitItems.length > 0 ? (
              <div className="flex flex-col gap-2.5">
                {kitItems.map((item) => {
                  const alert = getKitItemAlert(item);
                  return (
                    <Card key={item.id}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div
                            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                            style={{ backgroundColor: palette.primarySoft }}
                          >
                            <Pill size={17} color={palette.primaryMid} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[15px] font-bold" style={{ color: palette.text }}>
                                {item.name}
                              </span>
                              {alert ? (
                                <Badge
                                  label={
                                    alert === "expired"
                                      ? t.health.kit.alerts.expired
                                      : alert === "expiring_soon"
                                        ? t.health.kit.alerts.expiringSoon
                                        : alert === "out_of_stock"
                                          ? t.health.kit.alerts.outOfStock
                                          : t.health.kit.alerts.lowStock
                                  }
                                  tone={
                                    alert === "expired" || alert === "out_of_stock"
                                      ? "danger"
                                      : "warning"
                                  }
                                />
                              ) : null}
                            </div>
                            <div className="text-xs mt-1 tabular-nums" style={{ color: palette.textSecondary }}>
                              {item.quantity} {t.health.kit.units[item.unit]}
                              {item.expiresAt
                                ? ` · ${t.health.kit.expiresAtLabel}: ${formatDateShort(item.expiresAt, locale)}`
                                : ""}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setFormError(null);
                              setUsingKitItem(item);
                            }}
                            className="px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer"
                            style={{ backgroundColor: palette.primarySoft, color: palette.primary }}
                          >
                            {t.health.useKitItem}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFormError(null);
                              setEditingKitItem(item);
                              setKitModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg border cursor-pointer"
                            style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
                          >
                            <Edit3 size={14} color={palette.primary} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingKitItem(item)}
                            className="p-1.5 rounded-lg border cursor-pointer"
                            style={{ backgroundColor: palette.dangerSoft, borderColor: palette.danger }}
                          >
                            <Trash2 size={14} color={palette.danger} />
                          </button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <FlockEmptyState
                kind="kit"
                title={copy.emptyStates.kitTitle}
                body={copy.emptyStates.kitBody}
                actionLabel={t.health.newKitItem}
                onAction={() => {
                  setFormError(null);
                  setEditingKitItem(null);
                  setKitModalOpen(true);
                }}
              />
            )}

            {usageLogs.length > 0 ? (
              <div className="flex flex-col gap-2">
                <FlockBrandDivider />
                <SectionHeader title={t.health.kit.usageHistory} />
                <Card>
                  <div className="flex flex-col">
                    {usageLogs.slice(0, 10).map((log, idx) => {
                      const item = kitItems.find((k) => k.id === log.itemId);
                      return (
                        <div
                          key={log.id}
                          className="flex items-center justify-between py-2 gap-3"
                          style={
                            idx > 0 ? { borderTop: `1px solid ${palette.border}` } : undefined
                          }
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold truncate" style={{ color: palette.text }}>
                              {item?.name ?? "—"}
                            </div>
                            {log.notes ? (
                              <div className="text-xs truncate" style={{ color: palette.textMuted }}>
                                {log.notes}
                              </div>
                            ) : null}
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <div className="text-xs font-bold" style={{ color: palette.danger }}>
                              -{log.quantityUsed}
                            </div>
                            <div className="text-[11px]" style={{ color: palette.textMuted }}>
                              {formatDateShort(log.usedAt, locale)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              </div>
            ) : null}
          </div>
        ) : null}

        <HealthRecordFormModal
          visible={recordModalOpen}
          initialRecord={editingRecord}
          defaultType={defaultRecordType}
          coops={coops}
          groups={groups}
          hens={hens}
          errorMessage={formError}
          onSubmit={handleSaveRecord}
          onClose={() => {
            setRecordModalOpen(false);
            setEditingRecord(null);
          }}
        />

        <ConfirmDeleteModal
          visible={Boolean(deletingRecord)}
          title={t.flock.actions.delete}
          message={t.health.deleteRecordConfirm}
          confirmLabel={t.flock.actions.delete}
          cancelLabel={t.flock.actions.cancel}
          onConfirm={handleDeleteRecord}
          onCancel={() => setDeletingRecord(null)}
        />

        <MedicineKitModal
          visible={kitModalOpen}
          initialItem={editingKitItem}
          errorMessage={formError}
          onSubmit={handleSaveKitItem}
          onClose={() => {
            setKitModalOpen(false);
            setEditingKitItem(null);
          }}
        />

        <ConfirmDeleteModal
          visible={Boolean(deletingKitItem)}
          title={t.flock.actions.delete}
          message={t.health.deleteKitConfirm}
          confirmLabel={t.flock.actions.delete}
          cancelLabel={t.flock.actions.cancel}
          onConfirm={handleDeleteKitItem}
          onCancel={() => setDeletingKitItem(null)}
        />

        <MedicineUsageModal
          visible={Boolean(usingKitItem)}
          item={usingKitItem}
          errorMessage={formError}
          onSubmit={handleRecordUsage}
          onClose={() => setUsingKitItem(null)}
        />
      </ScreenContainer>
    </div>
  );
}
