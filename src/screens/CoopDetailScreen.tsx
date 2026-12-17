import {
  ChevronRight,
  Edit3,
  HeartPulse,
  History,
  MapPin,
  MinusCircle,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { HenMiniSilhouette } from "../components/brand/FlockArtwork";
import {
  FlockBrandDivider,
  FlockEmptyState,
} from "../components/brand/FlockBrandSystem";
import { ConfirmDeleteModal } from "../components/flock/ConfirmDeleteModal";
import { CoopFormModal, type CoopFormValues } from "../components/flock/CoopFormModal";
import { GroupFormModal, type GroupFormValues } from "../components/flock/GroupFormModal";
import { HenFormModal, type HenFormValues } from "../components/flock/HenFormModal";
import { HenPhotoImage } from "../components/flock/HenPhotoImage";
import { LossFormModal } from "../components/flock/LossFormModal";
import { AppHeader } from "../components/ui/AppHeader";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { ScreenContainer } from "../components/ui/ScreenContainer";
import { SectionHeader } from "../components/ui/SectionHeader";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { flockRepository, isDemoId } from "../core/database/flockRepository";
import { healthRepository } from "../core/database/healthRepository";
import type {
  Coop,
  FlockGroup,
  FlockHistoryEntry,
  HealthRecord,
  Hen,
  LossReason,
  ManagementMode,
} from "../core/models";
import { useAppRouter } from "../core/navigation/RouterContext";
import { useFlockApp } from "../core/state/FlockAppContext";
import { mapRepositoryError } from "../core/utils/errorMessages";
import { formatDateShort } from "../core/utils/formatting";
import { useTranslation } from "../i18n/I18nProvider";
import { getUiCopy } from "../i18n/uiCopy";
import { useFlockTheme } from "../theme/ThemeProvider";

export function CoopDetailScreen({ coopId }: { coopId: string }) {
  const { navigate, goBack } = useAppRouter();
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const { refreshSummary } = useFlockApp();
  const copy = getUiCopy(locale);

  const [coop, setCoop] = useState<Coop | null>(null);
  const [groups, setGroups] = useState<FlockGroup[]>([]);
  const [hens, setHens] = useState<Hen[]>([]);
  const [history, setHistory] = useState<FlockHistoryEntry[]>([]);
  const [coopHealth, setCoopHealth] = useState<HealthRecord[]>([]);
  const [allCoops, setAllCoops] = useState<Coop[]>([]);

  const [editCoopOpen, setEditCoopOpen] = useState(false);
  const [deleteCoopOpen, setDeleteCoopOpen] = useState(false);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<FlockGroup | null>(null);
  const [deletingGroup, setDeletingGroup] = useState<FlockGroup | null>(null);
  const [lossGroup, setLossGroup] = useState<FlockGroup | null>(null);
  const [henModalOpen, setHenModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isDemo = isDemoId(coopId);

  const loadData = useCallback(async () => {
    const [c, g, h, hist, coopsList, healthList] = await Promise.all([
      flockRepository.getCoopById(coopId),
      flockRepository.listGroups({ coopId, includeDemo: isDemoId(coopId) }),
      flockRepository.listHens({ coopId, includeDemo: isDemoId(coopId) }),
      flockRepository.listHistory({ coopId }),
      flockRepository.listCoops(false),
      healthRepository.listRecords({ targetType: "coop", targetId: coopId }),
    ]);
    setCoop(c);
    setGroups(g);
    setHens(h);
    setHistory(hist);
    setAllCoops(coopsList);
    setCoopHealth(healthList);
  }, [coopId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!coop) {
    return (
      <div className="flex flex-col min-h-full">
        <AppHeader title={t.flock.coopsSegment} leftAction="back" />
        <ScreenContainer>
          <FlockEmptyState
            kind="coops"
            title={copy.emptyStates.coopsTitle}
            body={copy.emptyStates.coopsBody}
          />
        </ScreenContainer>
      </div>
    );
  }

  const groupBirds = groups.reduce((acc, g) => acc + g.birdCount, 0);
  const activeHens = hens.filter(
    (h) => h.status === "active" || h.status === "sick"
  ).length;
  const ungroupedActiveHens = hens.filter(
    (h) => (h.status === "active" || h.status === "sick") && !h.groupId
  ).length;
  const effectiveBirds =
    coop.managementMode === "group"
      ? groupBirds
      : coop.managementMode === "individual"
        ? activeHens
        : groupBirds + ungroupedActiveHens;
  const pct = coop.capacity > 0 ? Math.min(100, Math.round((effectiveBirds / coop.capacity) * 100)) : 0;

  const handleModeChange = async (mode: ManagementMode) => {
    if (isDemo) return;
    await flockRepository.changeCoopMode(coop.id, mode);
    await loadData();
  };

  const handleUpdateCoop = async (values: CoopFormValues) => {
    setFormError(null);
    try {
      await flockRepository.updateCoop(coop.id, values);
      setEditCoopOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapRepositoryError(err, t.flock.errors));
    }
  };

  const handleDeleteCoop = async () => {
    await flockRepository.deleteCoop(coop.id);
    setDeleteCoopOpen(false);
    await refreshSummary();
    goBack();
  };

  const handleSaveGroup = async (values: GroupFormValues) => {
    setFormError(null);
    try {
      if (editingGroup) {
        await flockRepository.updateGroup(editingGroup.id, values);
      } else {
        await flockRepository.createGroup({ ...values, coopId: coop.id });
      }
      setGroupModalOpen(false);
      setEditingGroup(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapRepositoryError(err, t.flock.errors));
    }
  };

  const handleDeleteGroup = async () => {
    if (!deletingGroup) return;
    await flockRepository.deleteGroup(deletingGroup.id);
    setDeletingGroup(null);
    await loadData();
    await refreshSummary();
  };

  const handleRecordLoss = async (count: number, reason: LossReason, notes: string) => {
    if (!lossGroup) return;
    setFormError(null);
    try {
      await flockRepository.recordGroupLoss(lossGroup.id, count, reason, notes);
      setLossGroup(null);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapRepositoryError(err, t.flock.errors));
    }
  };

  const handleCreateHen = async (values: HenFormValues) => {
    setFormError(null);
    try {
      await flockRepository.createHen(values);
      setHenModalOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapRepositoryError(err, t.flock.errors));
    }
  };

  const henStatusMeta = (status: Hen["status"]) => {
    switch (status) {
      case "active":
        return { dotColor: palette.accent, label: copy.flock.healthy };
      case "sick":
        return { dotColor: palette.warning, label: copy.flock.observation };
      case "deceased":
        return { dotColor: palette.danger, label: t.flock.henStatuses.deceased };
      case "sold":
        return { dotColor: palette.textMuted, label: t.flock.henStatuses.sold };
    }
  };

  const showGroups =
    coop.managementMode === "group" || coop.managementMode === "hybrid" || groups.length > 0;
  const showHens =
    coop.managementMode === "individual" || coop.managementMode === "hybrid" || hens.length > 0;

  return (
    <div className="flex flex-col min-h-full">
      <AppHeader
        title={coop.name}
        leftAction="back"
        rightSlot={
          !isDemo ? (
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setEditCoopOpen(true);
                }}
                aria-label={t.flock.editCoop}
                className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer hover:bg-white/10 active:bg-white/15 transition-colors"
              >
                <Edit3 size={18} color={palette.headerText} />
              </button>
              <button
                type="button"
                onClick={() => setDeleteCoopOpen(true)}
                aria-label={t.flock.actions.delete}
                className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer hover:bg-white/10 active:bg-white/15 transition-colors"
              >
                <Trash2 size={18} color={palette.headerText} />
              </button>
            </div>
          ) : (
            <Badge label={t.common.demoBadge} tone="warning" />
          )
        }
      />

      <ScreenContainer>
        {/* Coop Summary Card */}
        <Card>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold" style={{ color: palette.text }}>
                {coop.name}
              </h2>
              {coop.locationNote ? (
                <div className="flex items-center gap-1.5 mt-1">
                  <MapPin size={13} color={palette.textMuted} />
                  <span className="text-xs" style={{ color: palette.textMuted }}>
                    {coop.locationNote}
                  </span>
                </div>
              ) : null}
            </div>
            <Badge
              label={`${effectiveBirds} / ${coop.capacity} ${t.flock.coopBirdsCount}`}
              tone="primary"
            />
          </div>

          <div
            className="w-full h-2 rounded-full overflow-hidden mt-3"
            style={{ backgroundColor: palette.surfaceMuted }}
          >
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${pct}%`,
                backgroundColor: pct >= 95 ? palette.warning : palette.accent,
              }}
            />
          </div>

          {coop.notes ? (
            <p className="text-[13px] mt-3" style={{ color: palette.textSecondary }}>
              {coop.notes}
            </p>
          ) : null}

          <div className="mt-4 flex flex-col gap-1.5">
            <span className="text-xs font-bold" style={{ color: palette.textSecondary }}>
              {t.flock.coopModeLabel}
            </span>
            <SegmentedControl
              value={coop.managementMode}
              onChange={handleModeChange}
              options={[
                { value: "group", label: t.settings.modeGroup },
                { value: "individual", label: t.settings.modeIndividual },
                { value: "hybrid", label: t.settings.modeHybrid },
              ]}
            />
          </div>
        </Card>

        {/* Groups Section */}
        {showGroups ? (
          <div className="flex flex-col gap-2">
            <SectionHeader
              title={t.flock.groupsSegment}
              action={
                !isDemo ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setEditingGroup(null);
                      setGroupModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold cursor-pointer"
                    style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
                  >
                    <Plus size={14} />
                    <span>{t.flock.newGroup}</span>
                  </button>
                ) : null
              }
            />
            {groups.length > 0 ? (
              <div className="flex flex-col gap-2.5">
                {groups.map((g) => (
                  <Card key={g.id}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                          style={{ backgroundColor: palette.primarySoft }}
                        >
                          <Users size={17} color={palette.primaryMid} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold truncate" style={{ color: palette.text }}>
                            {g.name}
                          </div>
                          <div className="text-xs tabular-nums" style={{ color: palette.textMuted }}>
                            {[
                              g.breed || null,
                              g.approxAgeMonths != null && g.approxAgeMonths > 0
                                ? copy.flock.addHensFlow.approxAgeShort(g.approxAgeMonths)
                                : null,
                              t.flock.purposes[g.purpose],
                              `${g.birdCount} ${t.flock.coopBirdsCount}`,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </div>
                      </div>

                      {!isDemo ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setFormError(null);
                              setLossGroup(g);
                            }}
                            className="p-1.5 rounded-lg border cursor-pointer"
                            style={{
                              backgroundColor: palette.warningSoft,
                              borderColor: palette.warning,
                            }}
                            title={t.flock.recordLoss}
                          >
                            <MinusCircle size={15} color={palette.warning} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFormError(null);
                              setEditingGroup(g);
                              setGroupModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg border cursor-pointer"
                            style={{
                              backgroundColor: palette.surfaceMuted,
                              borderColor: palette.border,
                            }}
                            title={t.flock.editGroup}
                          >
                            <Edit3 size={15} color={palette.primary} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingGroup(g)}
                            className="p-1.5 rounded-lg border cursor-pointer"
                            style={{
                              backgroundColor: palette.dangerSoft,
                              borderColor: palette.danger,
                            }}
                            title={t.flock.actions.delete}
                          >
                            <Trash2 size={15} color={palette.danger} />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <FlockEmptyState
                kind="groups"
                title={copy.emptyStates.groupsTitle}
                body={copy.emptyStates.groupsBody}
                actionLabel={!isDemo ? t.flock.newGroup : undefined}
                onAction={
                  !isDemo
                    ? () => {
                        setFormError(null);
                        setEditingGroup(null);
                        setGroupModalOpen(true);
                      }
                    : undefined
                }
              />
            )}
          </div>
        ) : null}

        {/* Hens Section */}
        {showHens ? (
          <div className="flex flex-col gap-2">
            <SectionHeader
              title={t.flock.hensSegment}
              action={
                !isDemo ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setHenModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold cursor-pointer"
                    style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
                  >
                    <Plus size={14} />
                    <span>{t.flock.newHen}</span>
                  </button>
                ) : null
              }
            />
            {hens.length > 0 ? (
              <div className="flex flex-col gap-2.5">
                {hens.map((h) => {
                  const st = henStatusMeta(h.status);
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => navigate(`/hens/${h.id}`)}
                      className="text-left w-full cursor-pointer active:scale-[0.99] transition-transform"
                    >
                      <Card className="py-3 px-3.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {h.photoUri ? (
                              <img
                                src={h.photoUri}
                                alt={h.name ?? h.ringCode}
                                className="w-12 h-12 rounded-full object-cover border shrink-0"
                                style={{ borderColor: palette.border }}
                              />
                            ) : (
                              <div
                                className="w-12 h-12 rounded-full flex items-center justify-center shrink-0"
                                style={{ backgroundColor: palette.primarySoft }}
                              >
                                <HenMiniSilhouette size={24} color={palette.primary} />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="text-[15px] font-bold truncate" style={{ color: palette.text }}>
                                {h.name ? h.name : h.ringCode}
                              </div>
                              <div className="flex items-center gap-1.5 text-xs mt-0.5" style={{ color: palette.textMuted }}>
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: st.dotColor }}
                                />
                                <span className="font-semibold" style={{ color: palette.textSecondary }}>
                                  {st.label}
                                </span>
                                <span>·</span>
                                <span className="truncate">{h.breed}</span>
                              </div>
                            </div>
                          </div>
                          <ChevronRight size={18} color={palette.textMuted} className="shrink-0" />
                        </div>
                      </Card>
                    </button>
                  );
                })}
              </div>
            ) : (
              <FlockEmptyState
                kind="hens"
                title={copy.emptyStates.hensTitle}
                body={copy.emptyStates.hensBody}
                actionLabel={!isDemo ? t.flock.newHen : undefined}
                onAction={
                  !isDemo
                    ? () => {
                        setFormError(null);
                        setHenModalOpen(true);
                      }
                    : undefined
                }
              />
            )}
          </div>
        ) : null}

        <FlockBrandDivider />

        {/* Coop Health Summary */}
        {coopHealth.length > 0 ? (
          <div className="flex flex-col gap-2">
            <SectionHeader title={t.health.title} />
            <Card>
              <div className="flex flex-col">
                {coopHealth.slice(0, 5).map((r, idx) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => navigate("/health")}
                    className="flex items-center justify-between py-2 text-left cursor-pointer"
                    style={
                      idx > 0 ? { borderTop: `1px solid ${palette.border}` } : undefined
                    }
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <HeartPulse size={15} color={palette.primaryMid} className="shrink-0" />
                      <span className="text-sm font-semibold truncate" style={{ color: palette.text }}>
                        {r.title}
                      </span>
                    </div>
                    <span className="text-xs tabular-nums shrink-0" style={{ color: palette.textMuted }}>
                      {formatDateShort(r.recordedAt, locale)}
                    </span>
                  </button>
                ))}
              </div>
            </Card>
          </div>
        ) : null}

        {/* History */}
        {history.length > 0 ? (
          <div className="flex flex-col gap-2">
            <SectionHeader title={t.flock.historyTitle} />
            <Card>
              <div className="flex flex-col">
                {history.slice(0, 10).map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between py-2 gap-3"
                    style={
                      idx > 0 ? { borderTop: `1px solid ${palette.border}` } : undefined
                    }
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <History size={14} color={palette.textMuted} className="shrink-0" />
                      <span className="text-[13px] truncate" style={{ color: palette.text }}>
                        {item.summary}
                      </span>
                    </div>
                    <span className="text-xs shrink-0 tabular-nums" style={{ color: palette.textMuted }}>
                      {formatDateShort(item.createdAt.slice(0, 10), locale)}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        ) : null}

        {/* Modals */}
        <CoopFormModal
          visible={editCoopOpen}
          initialCoop={coop}
          defaultMode={coop.managementMode}
          errorMessage={formError}
          onSubmit={handleUpdateCoop}
          onClose={() => setEditCoopOpen(false)}
        />

        <ConfirmDeleteModal
          visible={deleteCoopOpen}
          title={t.flock.actions.delete}
          message={t.flock.deleteCoopConfirm}
          confirmLabel={t.flock.actions.delete}
          cancelLabel={t.flock.actions.cancel}
          onConfirm={handleDeleteCoop}
          onCancel={() => setDeleteCoopOpen(false)}
        />

        <GroupFormModal
          visible={groupModalOpen}
          initialGroup={editingGroup}
          errorMessage={formError}
          onSubmit={handleSaveGroup}
          onClose={() => {
            setGroupModalOpen(false);
            setEditingGroup(null);
          }}
        />

        <ConfirmDeleteModal
          visible={Boolean(deletingGroup)}
          title={t.flock.actions.delete}
          message={t.flock.deleteGroupConfirm}
          confirmLabel={t.flock.actions.delete}
          cancelLabel={t.flock.actions.cancel}
          onConfirm={handleDeleteGroup}
          onCancel={() => setDeletingGroup(null)}
        />

        <LossFormModal
          visible={Boolean(lossGroup)}
          groupName={lossGroup?.name ?? ""}
          errorMessage={formError}
          onSubmit={handleRecordLoss}
          onClose={() => setLossGroup(null)}
        />

        <HenFormModal
          visible={henModalOpen}
          coops={allCoops.length > 0 ? allCoops : [coop]}
          groups={groups}
          defaultCoopId={coop.id}
          errorMessage={formError}
          onSubmit={handleCreateHen}
          onClose={() => setHenModalOpen(false)}
        />
      </ScreenContainer>
    </div>
  );
}
