import {
  ArrowDownRight,
  ArrowUpRight,
  CheckSquare,
  Droplets,
  Edit3,
  Plus,
  SlidersHorizontal,
  Square,
  Trash2,
  Wheat,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlockBrandDivider,
  FlockEmptyState,
  FlockModuleBanner,
} from "../components/brand/FlockBrandSystem";
import { CareTaskModal } from "../components/feed/CareTaskModal";
import { StockActionModal, type StockActionMode, type StockActionValues } from "../components/feed/StockActionModal";
import { SupplyFormModal, type SupplyFormValues } from "../components/feed/SupplyFormModal";
import { WaterCareModal } from "../components/feed/WaterCareModal";
import { ConfirmDeleteModal } from "../components/flock/ConfirmDeleteModal";
import { AppHeader } from "../components/ui/AppHeader";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { ScreenContainer } from "../components/ui/ScreenContainer";
import { SectionHeader } from "../components/ui/SectionHeader";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { feedRepository, isLowFeedStock } from "../core/database/feedRepository";
import { flockRepository } from "../core/database/flockRepository";
import type {
  Coop,
  FeedConsumptionLog,
  FeedInventoryMovement,
  FeedSupply,
  FlockGroup,
  Hen,
  Reminder,
  ReminderFrequency,
  WaterCareLog,
  WaterCareType,
} from "../core/models";
import { useFlockApp } from "../core/state/FlockAppContext";
import { mapFeedError } from "../core/utils/errorMessages";
import { formatCents, formatDateShort } from "../core/utils/formatting";
import { useTranslation } from "../i18n/I18nProvider";
import { getUiCopy } from "../i18n/uiCopy";
import { useFlockTheme } from "../theme/ThemeProvider";

type FeedSegment = "stock" | "consumption" | "waterCare" | "history";

export function FeedScreen() {
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const { settings, refreshSummary } = useFlockApp();

  const [segment, setSegment] = useState<FeedSegment>("stock");
  const [supplies, setSupplies] = useState<FeedSupply[]>([]);
  const [consumptions, setConsumptions] = useState<FeedConsumptionLog[]>([]);
  const [movements, setMovements] = useState<FeedInventoryMovement[]>([]);
  const [waterCareLogs, setWaterCareLogs] = useState<WaterCareLog[]>([]);
  const [careReminders, setCareReminders] = useState<Reminder[]>([]);
  const [coops, setCoops] = useState<Coop[]>([]);
  const [groups, setGroups] = useState<FlockGroup[]>([]);
  const [hens, setHens] = useState<Hen[]>([]);

  const [supplyModalOpen, setSupplyModalOpen] = useState(false);
  const [editingSupply, setEditingSupply] = useState<FeedSupply | null>(null);
  const [deletingSupply, setDeletingSupply] = useState<FeedSupply | null>(null);
  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [stockActionMode, setStockActionMode] = useState<StockActionMode>("purchase");
  const [selectedSupply, setSelectedSupply] = useState<FeedSupply | null>(null);
  const [waterModalOpen, setWaterModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [supList, conList, movList, wCareList, remList, coopList, groupList, henList] =
      await Promise.all([
        feedRepository.listSupplies(),
        feedRepository.listConsumptionLogs(),
        feedRepository.listInventoryMovements(),
        feedRepository.listWaterCareLogs(),
        feedRepository.listCareReminders(),
        flockRepository.listCoops(false),
        flockRepository.listGroups({ includeDemo: false }),
        flockRepository.listHens({ includeDemo: false }),
      ]);
    setSupplies(supList);
    setConsumptions(conList);
    setMovements(movList);
    setWaterCareLogs(wCareList);
    setCareReminders(remList);
    setCoops(coopList);
    setGroups(groupList);
    setHens(henList);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const supplyById = useMemo(() => new Map(supplies.map((s) => [s.id, s])), [supplies]);
  const coopNameById = useMemo(() => new Map(coops.map((c) => [c.id, c.name])), [coops]);
  const groupNameById = useMemo(() => new Map(groups.map((g) => [g.id, g.name])), [groups]);
  const henNameById = useMemo(
    () => new Map(hens.map((h) => [h.id, h.name ? `${h.name} (${h.ringCode})` : h.ringCode])),
    [hens]
  );

  const handleSaveSupply = async (values: SupplyFormValues) => {
    setFormError(null);
    try {
      if (editingSupply) {
        await feedRepository.updateSupply(editingSupply.id, {
          name: values.name,
          category: values.category,
          unit: values.unit,
          lowStockThreshold: values.lowStockThreshold,
          notes: values.notes,
        });
      } else {
        await feedRepository.createSupply(values);
      }
      setSupplyModalOpen(false);
      setEditingSupply(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapFeedError(err, t.feed.errors));
    }
  };

  const handleDeleteSupply = async () => {
    if (!deletingSupply) return;
    await feedRepository.deleteSupply(deletingSupply.id);
    setDeletingSupply(null);
    await loadData();
    await refreshSummary();
  };

  const handleStockAction = async (values: StockActionValues) => {
    if (!selectedSupply) return;
    setFormError(null);
    try {
      if (values.mode === "purchase") {
        await feedRepository.recordPurchase({
          supplyId: selectedSupply.id,
          quantityAdded: values.quantity,
          totalCostCents: values.totalCostCents,
          supplier: values.supplier,
          occurredAt: values.date,
          notes: values.notes,
        });
      } else if (values.mode === "consumption") {
        await feedRepository.recordConsumption({
          supplyId: selectedSupply.id,
          quantityUsed: values.quantity,
          loggedAt: values.date,
          coopId: values.targetType === "coop" ? values.targetId : null,
          groupId: values.targetType === "group" ? values.targetId : null,
          henId: values.targetType === "hen" ? values.targetId : null,
          notes: values.notes,
        });
      } else {
        await feedRepository.recordAdjustment({
          supplyId: selectedSupply.id,
          newQuantity: values.quantity,
          occurredAt: values.date,
          notes: values.notes,
        });
      }
      setStockModalOpen(false);
      setSelectedSupply(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapFeedError(err, t.feed.errors));
    }
  };

  const handleCreateWaterCare = async (
    careType: WaterCareType,
    coopId: string | null,
    loggedAt: string,
    notes: string
  ) => {
    setFormError(null);
    try {
      await feedRepository.createWaterCareLog({ careType, coopId, loggedAt, notes });
      setWaterModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(mapFeedError(err, t.feed.errors));
    }
  };

  const handleCreateCareTask = async (
    title: string,
    category: "feeding" | "cleaning",
    dueAt: string,
    frequency: ReminderFrequency
  ) => {
    setFormError(null);
    try {
      await feedRepository.createCareReminder({ title, category, dueAt, frequency });
      setTaskModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(mapFeedError(err, t.feed.errors));
    }
  };

  const handleToggleCareReminder = async (rem: Reminder) => {
    await feedRepository.toggleCareReminder(rem.id, !rem.isCompleted);
    await loadData();
  };

  return (
    <div className="flex flex-col min-h-full">
      <AppHeader
        title={t.feed.title}
        leftAction="back"
        rightSlot={
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              if (segment === "waterCare") {
                setWaterModalOpen(true);
              } else {
                setEditingSupply(null);
                setSupplyModalOpen(true);
              }
            }}
            aria-label={segment === "waterCare" ? t.feed.newWaterCare : t.feed.newSupply}
            className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer hover:bg-white/10 active:bg-white/15 transition-colors"
          >
            <Plus size={22} color={palette.headerText} strokeWidth={2.3} />
          </button>
        }
      />

      <ScreenContainer>
        <FlockModuleBanner
          title={t.feed.title}
          subtitle={copy.moduleSubtitles.feed}
        />

        {/* Segments */}
        <SegmentedControl
          value={segment}
          onChange={setSegment}
          options={[
            { value: "stock", label: t.feed.segments.stock },
            { value: "consumption", label: t.feed.segments.consumption },
            { value: "waterCare", label: t.feed.segments.waterCare },
            { value: "history", label: t.feed.segments.history },
          ]}
        />

        {/* STOCK */}
        {segment === "stock" ? (
          supplies.length > 0 ? (
            <div className="flex flex-col gap-3">
              {supplies.map((s) => {
                const outOfStock = s.quantity <= 0;
                const low = isLowFeedStock(s);
                return (
                  <Card key={s.id}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                          style={{ backgroundColor: palette.primarySoft }}
                        >
                          <Wheat size={18} color={palette.primaryMid} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[15px] font-bold" style={{ color: palette.text }}>
                              {s.name}
                            </span>
                            <Badge label={t.feed.categories[s.category]} tone="neutral" />
                            {outOfStock ? (
                              <Badge label={t.feed.outOfStockBadge} tone="danger" />
                            ) : low ? (
                              <Badge label={t.feed.lowStockBadge} tone="warning" />
                            ) : null}
                          </div>
                          <div
                            className="text-lg font-extrabold mt-1 tabular-nums"
                            style={{ color: palette.primary }}
                          >
                            {s.quantity} {t.feed.units[s.unit]}
                          </div>
                          {s.costPerUnitCents > 0 ? (
                            <div className="text-xs tabular-nums" style={{ color: palette.textMuted }}>
                              {formatCents(s.costPerUnitCents, locale, settings.currency)} /{" "}
                              {t.feed.units[s.unit]}
                            </div>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setFormError(null);
                            setEditingSupply(s);
                            setSupplyModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg border cursor-pointer"
                          style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
                        >
                          <Edit3 size={14} color={palette.primary} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingSupply(s)}
                          className="p-1.5 rounded-lg border cursor-pointer"
                          style={{ backgroundColor: palette.dangerSoft, borderColor: palette.danger }}
                        >
                          <Trash2 size={14} color={palette.danger} />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 mt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setFormError(null);
                          setSelectedSupply(s);
                          setStockActionMode("purchase");
                          setStockModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer"
                        style={{ backgroundColor: palette.accentSoft, color: palette.success }}
                      >
                        <ArrowUpRight size={13} />
                        <span>{t.feed.recordPurchase}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFormError(null);
                          setSelectedSupply(s);
                          setStockActionMode("consumption");
                          setStockModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer"
                        style={{ backgroundColor: palette.primarySoft, color: palette.primary }}
                      >
                        <ArrowDownRight size={13} />
                        <span>{t.feed.recordConsumption}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFormError(null);
                          setSelectedSupply(s);
                          setStockActionMode("adjustment");
                          setStockModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer"
                        style={{
                          backgroundColor: palette.surfaceMuted,
                          borderColor: palette.border,
                          color: palette.textSecondary,
                        }}
                      >
                        <SlidersHorizontal size={13} />
                        <span>{t.feed.recordAdjustment}</span>
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <FlockEmptyState
              kind="feed"
              title={copy.emptyStates.feedTitle}
              body={copy.emptyStates.feedBody}
              actionLabel={t.feed.newSupply}
              onAction={() => {
                setFormError(null);
                setEditingSupply(null);
                setSupplyModalOpen(true);
              }}
            />
          )
        ) : null}

        {/* CONSUMPTION */}
        {segment === "consumption" ? (
          consumptions.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {consumptions.map((c) => {
                const sup = supplyById.get(c.supplyId);
                const target = c.coopId
                  ? coopNameById.get(c.coopId)
                  : c.groupId
                    ? groupNameById.get(c.groupId)
                    : c.henId
                      ? henNameById.get(c.henId)
                      : null;
                return (
                  <Card key={c.id}>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold" style={{ color: palette.text }}>
                          {sup?.name ?? "—"}
                        </div>
                        <div className="text-xs tabular-nums" style={{ color: palette.textMuted }}>
                          {formatDateShort(c.loggedAt, locale)}
                          {target ? ` · ${target}` : ""}
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="text-sm font-bold" style={{ color: palette.primary }}>
                          {c.quantityUsed} {sup ? t.feed.units[sup.unit] : ""}
                        </div>
                        {c.estimatedCostCents > 0 ? (
                          <div className="text-xs" style={{ color: palette.textMuted }}>
                            {t.feed.estimatedCostLabel}:{" "}
                            {formatCents(c.estimatedCostCents, locale, settings.currency)}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <FlockEmptyState
              kind="feed"
              title={t.feed.segments.consumption}
              body={t.feed.noConsumptions}
            />
          )
        ) : null}

        {/* WATER & CARE */}
        {segment === "waterCare" ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <SectionHeader
                title={t.feed.careTasksTitle}
                action={
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setTaskModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold cursor-pointer"
                    style={{ backgroundColor: palette.primarySoft, color: palette.primary }}
                  >
                    <Plus size={13} />
                    <span>{t.feed.newCareTask}</span>
                  </button>
                }
              />
              {careReminders.length > 0 ? (
                <Card>
                  <div className="flex flex-col">
                    {careReminders.map((rem, idx) => (
                      <button
                        key={rem.id}
                        type="button"
                        onClick={() => handleToggleCareReminder(rem)}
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
                        <Badge
                          label={
                            t.feed.frequencies[
                              rem.frequency as "once" | "daily" | "weekly" | "monthly"
                            ] ?? rem.frequency
                          }
                        />
                      </button>
                    ))}
                  </div>
                </Card>
              ) : null}
            </div>

            <FlockBrandDivider />
            <SectionHeader title={t.feed.segments.waterCare} />
            {waterCareLogs.length > 0 ? (
              <div className="flex flex-col gap-2">
                {waterCareLogs.map((w) => (
                  <Card key={w.id}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                          style={{ backgroundColor: palette.primarySoft }}
                        >
                          <Droplets size={16} color={palette.primaryMid} />
                        </div>
                        <div>
                          <div className="text-sm font-bold" style={{ color: palette.text }}>
                            {t.feed.careTypes[w.careType]}
                          </div>
                          <div className="text-xs" style={{ color: palette.textMuted }}>
                            {w.coopId ? coopNameById.get(w.coopId) ?? "—" : t.feed.form.noCoop}
                            {w.notes ? ` · ${w.notes}` : ""}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs tabular-nums" style={{ color: palette.textMuted }}>
                        {formatDateShort(w.loggedAt, locale)}
                      </span>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <FlockEmptyState
                kind="water"
                title={copy.emptyStates.waterTitle}
                body={copy.emptyStates.waterBody}
                actionLabel={t.feed.newWaterCare}
                onAction={() => {
                  setFormError(null);
                  setWaterModalOpen(true);
                }}
              />
            )}
          </div>
        ) : null}

        {/* HISTORY */}
        {segment === "history" ? (
          movements.length > 0 ? (
            <div className="flex flex-col gap-2">
              {movements.map((m) => {
                const sup = supplyById.get(m.supplyId);
                return (
                  <Card key={m.id}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge
                            label={t.feed.movementTypes[m.movementType]}
                            tone={
                              m.movementType === "purchase"
                                ? "accent"
                                : m.movementType === "consumption"
                                  ? "warning"
                                  : "neutral"
                            }
                          />
                          <span className="text-sm font-bold" style={{ color: palette.text }}>
                            {sup?.name ?? "—"}
                          </span>
                        </div>
                        <div className="text-xs mt-1 tabular-nums" style={{ color: palette.textMuted }}>
                          {formatDateShort(m.occurredAt, locale)}
                          {m.supplier ? ` · ${m.supplier}` : ""}
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div
                          className="text-sm font-bold"
                          style={{
                            color: m.quantityDelta >= 0 ? palette.success : palette.danger,
                          }}
                        >
                          {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}{" "}
                          {sup ? t.feed.units[sup.unit] : ""}
                        </div>
                        {m.totalCostCents > 0 ? (
                          <div className="text-xs" style={{ color: palette.textMuted }}>
                            {formatCents(m.totalCostCents, locale, settings.currency)}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <FlockEmptyState
              kind="movements"
              title={copy.emptyStates.movementsTitle}
              body={t.feed.noMovements}
            />
          )
        ) : null}

        <SupplyFormModal
          visible={supplyModalOpen}
          initialSupply={editingSupply}
          errorMessage={formError}
          onSubmit={handleSaveSupply}
          onClose={() => {
            setSupplyModalOpen(false);
            setEditingSupply(null);
          }}
        />

        <ConfirmDeleteModal
          visible={Boolean(deletingSupply)}
          title={t.flock.actions.delete}
          message={t.feed.deleteSupplyConfirm}
          confirmLabel={t.flock.actions.delete}
          cancelLabel={t.flock.actions.cancel}
          onConfirm={handleDeleteSupply}
          onCancel={() => setDeletingSupply(null)}
        />

        <StockActionModal
          visible={stockModalOpen}
          mode={stockActionMode}
          supply={selectedSupply}
          coops={coops}
          groups={groups}
          hens={hens}
          errorMessage={formError}
          onSubmit={handleStockAction}
          onClose={() => {
            setStockModalOpen(false);
            setSelectedSupply(null);
          }}
        />

        <WaterCareModal
          visible={waterModalOpen}
          coops={coops}
          errorMessage={formError}
          onSubmit={handleCreateWaterCare}
          onClose={() => setWaterModalOpen(false)}
        />

        <CareTaskModal
          visible={taskModalOpen}
          errorMessage={formError}
          onSubmit={handleCreateCareTask}
          onClose={() => setTaskModalOpen(false)}
        />
      </ScreenContainer>
    </div>
  );
}
