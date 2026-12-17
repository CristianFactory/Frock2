import { Edit3, HeartPulse, History, Plus, Trash2 } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { GoldenEggVector, HenMiniSilhouette } from "../components/brand/FlockArtwork";
import {
  FlockBrandDivider,
  FlockEmptyState,
} from "../components/brand/FlockBrandSystem";
import { CollectionFormModal, type CollectionFormValues } from "../components/eggs/CollectionFormModal";
import { ConfirmDeleteModal } from "../components/flock/ConfirmDeleteModal";
import { HenFormModal, type HenFormValues } from "../components/flock/HenFormModal";
import { HenPhotoImage } from "../components/flock/HenPhotoImage";
import { HealthRecordFormModal, type HealthFormValues } from "../components/health/HealthRecordFormModal";
import { AppHeader } from "../components/ui/AppHeader";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { ScreenContainer } from "../components/ui/ScreenContainer";
import { SectionHeader } from "../components/ui/SectionHeader";
import { eggRepository } from "../core/database/eggRepository";
import { flockRepository, isDemoId } from "../core/database/flockRepository";
import { healthRepository } from "../core/database/healthRepository";
import type {
  Coop,
  EggCollection,
  FlockGroup,
  FlockHistoryEntry,
  HealthRecord,
  Hen,
} from "../core/models";
import { useAppRouter } from "../core/navigation/RouterContext";
import { useFlockApp } from "../core/state/FlockAppContext";
import { mapEggError, mapHealthError, mapRepositoryError } from "../core/utils/errorMessages";
import { formatDateShort } from "../core/utils/formatting";
import { useTranslation } from "../i18n/I18nProvider";
import { getUiCopy } from "../i18n/uiCopy";
import { useFlockTheme } from "../theme/ThemeProvider";

export function HenDetailScreen({ henId }: { henId: string }) {
  const { navigate, goBack } = useAppRouter();
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const { refreshSummary } = useFlockApp();
  const copy = getUiCopy(locale);

  const [hen, setHen] = useState<Hen | null>(null);
  const [coop, setCoop] = useState<Coop | null>(null);
  const [group, setGroup] = useState<FlockGroup | null>(null);
  const [allCoops, setAllCoops] = useState<Coop[]>([]);
  const [allGroups, setAllGroups] = useState<FlockGroup[]>([]);
  const [history, setHistory] = useState<FlockHistoryEntry[]>([]);
  const [henEggs, setHenEggs] = useState<EggCollection[]>([]);
  const [henHealth, setHenHealth] = useState<HealthRecord[]>([]);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [eggModalOpen, setEggModalOpen] = useState(false);
  const [healthModalOpen, setHealthModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isDemo = isDemoId(henId);

  const loadData = useCallback(async () => {
    const h = await flockRepository.getHenById(henId);
    setHen(h);
    if (!h) return;
    const [c, g, coopsList, groupsList, hist, eggsList, healthList] = await Promise.all([
      flockRepository.getCoopById(h.coopId),
      h.groupId ? flockRepository.getGroupById(h.groupId) : Promise.resolve(null),
      flockRepository.listCoops(false),
      flockRepository.listGroups({ includeDemo: false }),
      flockRepository.listHistory({ entityType: "hen", entityId: h.id }),
      eggRepository.listCollections({ henId: h.id, includeDemo: false }),
      healthRepository.listRecords({ targetType: "hen", targetId: h.id }),
    ]);
    setCoop(c);
    setGroup(g);
    setAllCoops(coopsList);
    setAllGroups(groupsList);
    setHistory(hist);
    setHenEggs(eggsList);
    setHenHealth(healthList);
  }, [henId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!hen) {
    return (
      <div className="flex flex-col min-h-full">
        <AppHeader title={t.flock.hensSegment} leftAction="back" />
        <ScreenContainer>
          <FlockEmptyState
            kind="hens"
            title={copy.emptyStates.hensTitle}
            body={copy.emptyStates.hensBody}
          />
        </ScreenContainer>
      </div>
    );
  }

  const handleUpdate = async (values: HenFormValues) => {
    setFormError(null);
    try {
      await flockRepository.updateHen(hen.id, values);
      setEditOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapRepositoryError(err, t.flock.errors));
    }
  };

  const handleDelete = async () => {
    await flockRepository.deleteHen(hen.id);
    setDeleteOpen(false);
    await refreshSummary();
    goBack();
  };

  const handleCreateHenEgg = async (values: CollectionFormValues) => {
    setFormError(null);
    try {
      await eggRepository.createCollection({
        ...values,
        coopId: hen.coopId,
        groupId: hen.groupId ?? null,
        henId: hen.id,
      });
      setEggModalOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapEggError(err, t.eggs.errors));
    }
  };

  const handleCreateHenHealth = async (values: HealthFormValues) => {
    setFormError(null);
    try {
      await healthRepository.createRecord({
        ...values,
        targetType: "hen",
        targetId: hen.id,
      });
      setHealthModalOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapHealthError(err, t.health.errors));
    }
  };

  const supportsIndividualLaying = coop?.managementMode !== "group";
  const totalHenEggs = henEggs.reduce((acc, e) => acc + e.quantity, 0);

  const statusMeta = (() => {
    switch (hen.status) {
      case "active":
        return { dotColor: palette.accent, label: copy.flock.healthy };
      case "sick":
        return { dotColor: palette.warning, label: copy.flock.observation };
      case "deceased":
        return { dotColor: palette.danger, label: t.flock.henStatuses.deceased };
      case "sold":
        return { dotColor: palette.textMuted, label: t.flock.henStatuses.sold };
    }
  })();

  const ageLabel = (() => {
    if (hen.hatchDate) {
      const hatch = new Date(`${hen.hatchDate}T00:00:00`);
      if (!Number.isNaN(hatch.getTime())) {
        const weeks = Math.max(1, Math.round((Date.now() - hatch.getTime()) / (7 * 86400000)));
        return `${weeks} ${copy.flock.weeksUnit}`;
      }
    }
    if (hen.approxAgeMonths && hen.approxAgeMonths > 0) {
      const weeks = Math.round(hen.approxAgeMonths * 4.3);
      return `${weeks} ${copy.flock.weeksUnit}`;
    }
    return null;
  })();

  return (
    <div className="flex flex-col min-h-full">
      <AppHeader
        title={hen.name ?? hen.ringCode}
        leftAction="back"
        rightSlot={
          !isDemo ? (
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setEditOpen(true);
                }}
                aria-label={t.flock.editHen}
                className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer hover:bg-white/10 active:bg-white/15 transition-colors"
              >
                <Edit3 size={18} color={palette.headerText} />
              </button>
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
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
        {/* Profile Header Card */}
        <Card>
          <div className="flex items-center gap-4">
            <HenPhotoImage
              photoUri={hen.photoUri}
              alt={hen.name ?? hen.ringCode}
              className="w-16 h-16 rounded-full object-cover border shrink-0"
              style={{ borderColor: palette.border }}
              fallback={
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center shrink-0"
                  style={{ backgroundColor: palette.primarySoft }}
                >
                  <HenMiniSilhouette size={32} color={palette.primary} />
                </div>
              }
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2 flex-wrap">
                <h2 className="text-xl font-extrabold truncate" style={{ color: palette.text }}>
                  {hen.name ?? hen.ringCode}
                </h2>
                {hen.name ? (
                  <span className="text-xs font-bold tabular-nums" style={{ color: palette.textMuted }}>
                    #{hen.ringCode}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-1.5 text-xs mt-1" style={{ color: palette.textMuted }}>
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: statusMeta.dotColor }}
                />
                <span className="font-semibold" style={{ color: palette.textSecondary }}>
                  {statusMeta.label}
                </span>
                {ageLabel ? (
                  <>
                    <span>·</span>
                    <span className="tabular-nums">{ageLabel}</span>
                  </>
                ) : null}
              </div>

              <p className="text-xs mt-1 truncate" style={{ color: palette.textMuted }}>
                {hen.breed} · {t.flock.sexes[hen.sex]} · {coop?.name ?? "—"}
                {group ? ` · ${group.name}` : ""}
              </p>
            </div>
          </div>
          {hen.notes ? (
            <p className="text-[13px] mt-3" style={{ color: palette.textSecondary }}>
              {hen.notes}
            </p>
          ) : null}
        </Card>

        {/* Individual Laying */}
        {supportsIndividualLaying ? (
          <div className="flex flex-col gap-2">
            <SectionHeader
              title={`${t.eggs.title} (${totalHenEggs} ${t.common.eggsUnit})`}
              action={
                !isDemo ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setEggModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold cursor-pointer"
                    style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
                  >
                    <Plus size={14} />
                    <span>{t.eggs.henSection.registerHenEgg}</span>
                  </button>
                ) : null
              }
            />
            {henEggs.length > 0 ? (
              <Card>
                <div className="flex flex-col">
                  {henEggs.slice(0, 8).map((c, idx) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between py-2"
                      style={
                        idx > 0 ? { borderTop: `1px solid ${palette.border}` } : undefined
                      }
                    >
                      <div className="flex items-center gap-2.5">
                        <GoldenEggVector size={20} />
                        <span className="text-sm font-semibold tabular-nums" style={{ color: palette.text }}>
                          {formatDateShort(c.collectedAt, locale)}
                        </span>
                      </div>
                      <span className="text-sm font-bold tabular-nums" style={{ color: palette.primary }}>
                        {c.quantity} {t.common.eggsUnit}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            ) : (
              <FlockEmptyState
                kind="eggs"
                title={copy.emptyStates.eggsTitle}
                body={t.eggs.henSection.noHenEggs}
                actionLabel={!isDemo ? t.eggs.henSection.registerHenEgg : undefined}
                onAction={
                  !isDemo
                    ? () => {
                        setFormError(null);
                        setEggModalOpen(true);
                      }
                    : undefined
                }
              />
            )}
          </div>
        ) : null}

        <FlockBrandDivider />

        {/* Hen Health */}
        <div className="flex flex-col gap-2">
          <SectionHeader
            title={t.health.title}
            action={
              !isDemo ? (
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setHealthModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold cursor-pointer"
                  style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
                >
                  <Plus size={14} />
                  <span>{t.health.newRecord}</span>
                </button>
              ) : null
            }
          />
          {henHealth.length > 0 ? (
            <Card>
              <div className="flex flex-col">
                {henHealth.slice(0, 8).map((r, idx) => (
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
                      <HeartPulse size={14} color={palette.danger} className="shrink-0" />
                      <span className="text-sm font-semibold truncate" style={{ color: palette.text }}>
                        {r.title}
                      </span>
                    </div>
                    <span className="text-xs shrink-0 tabular-nums" style={{ color: palette.textMuted }}>
                      {formatDateShort(r.recordedAt, locale)}
                    </span>
                  </button>
                ))}
              </div>
            </Card>
          ) : (
            <FlockEmptyState
              kind="health"
              title={copy.emptyStates.healthTitle}
              body={t.health.noRecords}
              actionLabel={!isDemo ? t.health.newRecord : undefined}
              onAction={
                !isDemo
                  ? () => {
                      setFormError(null);
                      setHealthModalOpen(true);
                    }
                  : undefined
              }
            />
          )}
        </div>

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

        <HenFormModal
          visible={editOpen}
          initialHen={hen}
          coops={allCoops.length > 0 ? allCoops : coop ? [coop] : []}
          groups={allGroups}
          errorMessage={formError}
          onSubmit={handleUpdate}
          onClose={() => setEditOpen(false)}
        />

        <ConfirmDeleteModal
          visible={deleteOpen}
          title={t.flock.actions.delete}
          message={t.flock.deleteHenConfirm}
          confirmLabel={t.flock.actions.delete}
          cancelLabel={t.flock.actions.cancel}
          onConfirm={handleDelete}
          onCancel={() => setDeleteOpen(false)}
        />

        <CollectionFormModal
          visible={eggModalOpen}
          defaultCoopId={hen.coopId}
          defaultHenId={hen.id}
          coops={allCoops}
          groups={allGroups}
          errorMessage={formError}
          onSubmit={handleCreateHenEgg}
          onClose={() => setEggModalOpen(false)}
        />

        <HealthRecordFormModal
          visible={healthModalOpen}
          defaultTargetType="hen"
          defaultTargetId={hen.id}
          coops={allCoops}
          groups={allGroups}
          hens={[hen]}
          errorMessage={formError}
          onSubmit={handleCreateHenHealth}
          onClose={() => setHealthModalOpen(false)}
        />
      </ScreenContainer>
    </div>
  );
}
