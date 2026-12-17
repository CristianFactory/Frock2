import { ChevronRight, Edit3, Home, MapPin, Plus, Search, Trash2, Users } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { HenMiniSilhouette } from "../components/brand/FlockArtwork";
import {
  FlockBrandDivider,
  FlockEmptyState,
} from "../components/brand/FlockBrandSystem";
import { FlockMenuBanner } from "../components/brand/FlockMenuBanner";
import { ConfirmDeleteModal } from "../components/flock/ConfirmDeleteModal";
import { CoopFormModal, type CoopFormValues } from "../components/flock/CoopFormModal";
import { GroupFormModal, type GroupFormValues } from "../components/flock/GroupFormModal";
import { HenFormModal, type HenFormValues } from "../components/flock/HenFormModal";
import { HenPhotoImage } from "../components/flock/HenPhotoImage";
import { AppHeader } from "../components/ui/AppHeader";
import { Card } from "../components/ui/Card";
import { ModalSheet } from "../components/ui/ModalSheet";
import { ScreenContainer } from "../components/ui/ScreenContainer";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import {
  flockRepository,
  isDemoId,
  type CoopStats,
} from "../core/database/flockRepository";
import type { FlockGroup, Hen, HenStatus } from "../core/models";
import { useAppRouter } from "../core/navigation/RouterContext";
import { useFlockApp } from "../core/state/FlockAppContext";
import { mapRepositoryError } from "../core/utils/errorMessages";
import { useTranslation } from "../i18n/I18nProvider";
import { getUiCopy } from "../i18n/uiCopy";
import { useFlockTheme } from "../theme/ThemeProvider";

type FlockSegment = "groups" | "coops" | "hens";
type StatusFilter = "all" | HenStatus;

export function CoopsScreen() {
  const { navigate, params } = useAppRouter();
  const { palette } = useFlockTheme();
  const { t, locale } = useTranslation();
  const copy = getUiCopy(locale);
  const { settings, refreshSummary } = useFlockApp();

  const paramSeg = params.get("segment");
  const [segment, setSegment] = useState<FlockSegment>(
    paramSeg === "coops" || paramSeg === "groups" || paramSeg === "hens" ? paramSeg : "groups"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [coopStats, setCoopStats] = useState<CoopStats[]>([]);
  const [groups, setGroups] = useState<FlockGroup[]>([]);
  const [hens, setHens] = useState<Hen[]>([]);

  const [addChooserOpen, setAddChooserOpen] = useState(false);
  const [coopModalOpen, setCoopModalOpen] = useState(false);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<FlockGroup | null>(null);
  const [deletingGroup, setDeletingGroup] = useState<FlockGroup | null>(null);
  const [henModalOpen, setHenModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (paramSeg === "coops" || paramSeg === "groups" || paramSeg === "hens") {
      setSegment(paramSeg);
    }
  }, [paramSeg]);

  const loadData = useCallback(async () => {
    const includeDemo = settings.demoDataEnabled;
    const [stats, groupList, henList] = await Promise.all([
      flockRepository.listCoopStats(includeDemo),
      flockRepository.listGroups({ includeDemo }),
      flockRepository.listHens({ includeDemo }),
    ]);
    setCoopStats(stats);
    setGroups(groupList);
    setHens(henList);
  }, [settings.demoDataEnabled]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const realCoops = useMemo(
    () => coopStats.map((s) => s.coop).filter((c) => !isDemoId(c.id)),
    [coopStats]
  );

  const query = searchQuery.trim().toLowerCase();

  const filteredCoops = useMemo(() => {
    if (!query) return coopStats;
    return coopStats.filter(
      (s) =>
        s.coop.name.toLowerCase().includes(query) ||
        (s.coop.locationNote ?? "").toLowerCase().includes(query)
    );
  }, [coopStats, query]);

  const filteredGroups = useMemo(() => {
    if (!query) return groups;
    return groups.filter(
      (g) =>
        g.name.toLowerCase().includes(query) || g.breed.toLowerCase().includes(query)
    );
  }, [groups, query]);

  const filteredHens = useMemo(() => {
    return hens.filter((h) => {
      if (statusFilter !== "all" && h.status !== statusFilter) return false;
      if (!query) return true;
      return (
        h.ringCode.toLowerCase().includes(query) ||
        (h.name ?? "").toLowerCase().includes(query) ||
        h.breed.toLowerCase().includes(query)
      );
    });
  }, [hens, statusFilter, query]);

  const ensureDefaultCoopId = async (preferredName?: string, minCapacity = 20): Promise<string> => {
    if (realCoops.length > 0) return realCoops[0].id;
    const created = await flockRepository.createCoop({
      name: preferredName?.trim() || copy.brand.farmTagLabel,
      capacity: Math.max(20, minCapacity),
      managementMode: "group",
    });
    return created.id;
  };

  const handleCreateCoop = async (values: CoopFormValues) => {
    setFormError(null);
    try {
      await flockRepository.createCoop(values);
      setCoopModalOpen(false);
      await loadData();
      await refreshSummary();
    } catch (err) {
      setFormError(mapRepositoryError(err, t.flock.errors));
    }
  };

  const handleSaveGroup = async (values: GroupFormValues) => {
    setFormError(null);
    try {
      if (editingGroup) {
        await flockRepository.updateGroup(editingGroup.id, {
          name: values.name,
          breed: values.breed,
          birdCount: values.birdCount,
          purpose: values.purpose,
          acquiredAt: values.acquiredAt,
          approxAgeMonths: values.approxAgeMonths,
          hatchDate: values.hatchDate,
          notes: values.notes,
        });
      } else {
        const targetCoopId =
          values.coopId || (await ensureDefaultCoopId(values.name, values.birdCount));
        await flockRepository.createGroup({
          coopId: targetCoopId,
          name: values.name,
          breed: values.breed,
          birdCount: values.birdCount,
          purpose: values.purpose,
          acquiredAt: values.acquiredAt,
          approxAgeMonths: values.approxAgeMonths,
          hatchDate: values.hatchDate,
          notes: values.notes,
        });
      }
      setGroupModalOpen(false);
      setEditingGroup(null);
      setSegment("groups");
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

  const handleOpenIndividualMode = async () => {
    setAddChooserOpen(false);
    setFormError(null);
    if (realCoops.length === 0) {
      await flockRepository.createCoop({
        name: copy.brand.farmTagLabel,
        capacity: 25,
        managementMode: "hybrid",
      });
      await loadData();
    }
    setHenModalOpen(true);
  };

  const modeLabel = (mode: CoopStats["coop"]["managementMode"]) =>
    mode === "group"
      ? t.settings.modeGroup
      : mode === "individual"
        ? t.settings.modeIndividual
        : t.settings.modeHybrid;

  const henStatusMeta = (status: HenStatus): { dotColor: string; label: string } => {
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

  const formatHenAgeOrBreed = (h: Hen): string => {
    if (h.hatchDate) {
      const hatch = new Date(`${h.hatchDate}T00:00:00`);
      if (!Number.isNaN(hatch.getTime())) {
        const weeks = Math.max(1, Math.round((Date.now() - hatch.getTime()) / (7 * 86400000)));
        return `${weeks} ${copy.flock.weeksUnit}`;
      }
    }
    if (h.approxAgeMonths && h.approxAgeMonths > 0) {
      const weeks = Math.round(h.approxAgeMonths * 4.3);
      return `${weeks} ${copy.flock.weeksUnit}`;
    }
    return h.breed;
  };

  const headerTitle = t.flock.hensSegment;
  const totalBirdsCount = useMemo(
    () => coopStats.reduce((sum, item) => sum + item.effectiveBirdCount, 0),
    [coopStats]
  );

  const handlePlusAction = () => {
    setFormError(null);
    if (segment === "coops") {
      setCoopModalOpen(true);
    } else {
      setAddChooserOpen(true);
    }
  };

  return (
    <div className="flex flex-col min-h-full">
      <AppHeader
        title={headerTitle}
        leftAction="back"
        rightSlot={
          <button
            type="button"
            onClick={handlePlusAction}
            aria-label={segment === "coops" ? t.flock.newCoop : copy.flock.addHensFlow.addHensCta}
            className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer hover:bg-white/10 active:bg-white/15 transition-colors"
          >
            <Plus size={22} color={palette.headerText} strokeWidth={2.3} />
          </button>
        }
      />

      <ScreenContainer>
        <FlockMenuBanner variant="gallinas" locale={locale} />

        {/* Live Flock Census Strip */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setSegment("groups")}
            className="rounded-2xl border px-3 py-2.5 text-left cursor-pointer transition-colors"
            style={{
              backgroundColor: segment === "groups" ? palette.primarySoft : palette.surface,
              borderColor: segment === "groups" ? palette.primary : palette.border,
            }}
          >
            <div
              className="text-lg font-extrabold leading-tight tabular-nums"
              style={{ color: palette.primary }}
            >
              {groups.length}
            </div>
            <div className="text-[11px] font-bold truncate" style={{ color: palette.textSecondary }}>
              {t.flock.groupsSegment}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSegment("coops")}
            className="rounded-2xl border px-3 py-2.5 text-left cursor-pointer transition-colors"
            style={{
              backgroundColor: segment === "coops" ? palette.primarySoft : palette.surface,
              borderColor: segment === "coops" ? palette.primary : palette.border,
            }}
          >
            <div
              className="text-lg font-extrabold leading-tight tabular-nums"
              style={{ color: palette.primary }}
            >
              {coopStats.length}
            </div>
            <div className="text-[11px] font-bold truncate" style={{ color: palette.textSecondary }}>
              {t.flock.coopsSegment}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSegment("hens")}
            className="rounded-2xl border px-3 py-2.5 text-left cursor-pointer transition-colors"
            style={{
              backgroundColor: segment === "hens" ? palette.primarySoft : palette.surface,
              borderColor: segment === "hens" ? palette.primary : palette.border,
            }}
          >
            <div
              className="text-lg font-extrabold leading-tight tabular-nums"
              style={{ color: palette.primary }}
            >
              {totalBirdsCount}
            </div>
            <div className="text-[11px] font-bold truncate" style={{ color: palette.textSecondary }}>
              {t.flock.coopBirdsCount}
            </div>
          </button>
        </div>

        {/* Primary Add Hens CTA */}
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setAddChooserOpen(true);
          }}
          className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform"
          style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
        >
          <Plus size={18} strokeWidth={2.4} />
          <span>{copy.flock.addHensFlow.addHensCta}</span>
        </button>

        {/* Warm Search Field */}
        <div
          className="flex items-center gap-2.5 rounded-2xl border px-3.5 py-3"
          style={{
            backgroundColor: palette.surfaceMuted,
            borderColor: palette.border,
          }}
        >
          <Search size={17} color={palette.textMuted} className="shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.flock.searchPlaceholder}
            className="flex-1 bg-transparent text-sm outline-none placeholder:opacity-75"
            style={{ color: palette.text }}
          />
        </div>

        {/* Segment Switcher (Groups first / Coops / Individual Hens) */}
        <SegmentedControl
          value={segment}
          onChange={setSegment}
          options={[
            { value: "groups", label: t.flock.groupsSegment },
            { value: "coops", label: t.flock.coopsSegment },
            { value: "hens", label: t.flock.hensSegment },
          ]}
        />

        <FlockBrandDivider />

        {/* Groups List (Default View) */}
        {segment === "groups" ? (
          filteredGroups.length > 0 ? (
            <div className="flex flex-col gap-3">
              {filteredGroups.map((g) => {
                const demo = isDemoId(g.id);
                const metaLine = [
                  g.breed || null,
                  g.approxAgeMonths != null && g.approxAgeMonths > 0
                    ? copy.flock.addHensFlow.approxAgeShort(g.approxAgeMonths)
                    : null,
                  t.flock.purposes[g.purpose],
                  demo ? t.common.demoBadge : null,
                ]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <Card key={g.id} className="py-3.5 px-4">
                    <div className="flex items-center justify-between gap-2.5">
                      <button
                        type="button"
                        onClick={() => navigate(`/coops/${g.coopId}`)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div
                          className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
                          style={{ backgroundColor: palette.primarySoft }}
                        >
                          <Users size={18} color={palette.primaryMid} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div
                            className="text-[15px] font-bold truncate"
                            style={{ color: palette.text }}
                          >
                            {g.name}
                          </div>
                          <div
                            className="text-xs truncate mt-0.5"
                            style={{ color: palette.textMuted }}
                          >
                            {metaLine}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className="text-sm font-extrabold tabular-nums mr-1"
                          style={{ color: palette.primary }}
                        >
                          {g.birdCount} {t.flock.coopBirdsCount}
                        </span>
                        {!demo ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setFormError(null);
                                setEditingGroup(g);
                                setGroupModalOpen(true);
                              }}
                              aria-label={t.flock.editGroup}
                              className="p-2 rounded-xl border cursor-pointer"
                              style={{
                                backgroundColor: palette.surfaceMuted,
                                borderColor: palette.border,
                              }}
                            >
                              <Edit3 size={14} color={palette.primary} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingGroup(g)}
                              aria-label={t.flock.actions.delete}
                              className="p-2 rounded-xl border cursor-pointer"
                              style={{
                                backgroundColor: palette.dangerSoft,
                                borderColor: palette.danger,
                              }}
                            >
                              <Trash2 size={14} color={palette.danger} />
                            </button>
                          </>
                        ) : (
                          <ChevronRight size={18} color={palette.textMuted} />
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <FlockEmptyState
              kind="groups"
              title={copy.emptyStates.groupsTitle}
              body={copy.emptyStates.groupsBody}
              actionLabel={copy.flock.addHensFlow.createGroupTitle}
              onAction={() => {
                setFormError(null);
                setEditingGroup(null);
                setGroupModalOpen(true);
              }}
            />
          )
        ) : null}

        {/* Coops List */}
        {segment === "coops" ? (
          filteredCoops.length > 0 ? (
            <div className="flex flex-col gap-3">
              {filteredCoops.map(({ coop, effectiveBirdCount, groupsCount }) => {
                const demo = isDemoId(coop.id);
                const pct = Math.min(
                  100,
                  Math.round((effectiveBirdCount / Math.max(1, coop.capacity)) * 100)
                );
                return (
                  <button
                    key={coop.id}
                    type="button"
                    onClick={() => navigate(`/coops/${coop.id}`)}
                    className="text-left w-full cursor-pointer active:scale-[0.99] transition-transform"
                  >
                    <Card className="p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div
                            className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
                            style={{ backgroundColor: palette.primarySoft }}
                          >
                            <Home size={19} color={palette.primary} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div
                              className="text-[15px] font-bold truncate"
                              style={{ color: palette.text }}
                            >
                              {coop.name}
                            </div>
                            <div className="flex items-center gap-1.5 text-xs mt-0.5 truncate" style={{ color: palette.textMuted }}>
                              {coop.locationNote ? (
                                <>
                                  <MapPin size={12} className="shrink-0" />
                                  <span className="truncate">{coop.locationNote}</span>
                                  <span>·</span>
                                </>
                              ) : null}
                              <span>{modeLabel(coop.managementMode)}</span>
                              {demo ? <span>· {t.common.demoBadge}</span> : null}
                            </div>
                          </div>
                        </div>
                        <ChevronRight size={19} color={palette.textMuted} className="shrink-0" />
                      </div>

                      <div className="flex items-center justify-between mt-3 text-xs font-semibold tabular-nums">
                        <span style={{ color: palette.textSecondary }}>
                          {effectiveBirdCount} / {coop.capacity} {t.flock.coopBirdsCount}
                        </span>
                        <span style={{ color: palette.textMuted }}>
                          {groupsCount} {t.flock.groupsSegment.toLowerCase()}
                        </span>
                      </div>

                      <div
                        className="h-2 rounded-full mt-2 overflow-hidden"
                        style={{ backgroundColor: palette.surfaceMuted }}
                      >
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: pct > 90 ? palette.warning : palette.barEnd,
                          }}
                        />
                      </div>
                    </Card>
                  </button>
                );
              })}
            </div>
          ) : (
            <FlockEmptyState
              kind="coops"
              title={copy.emptyStates.coopsTitle}
              body={copy.emptyStates.coopsBody}
              actionLabel={t.flock.newCoop}
              onAction={() => {
                setFormError(null);
                setCoopModalOpen(true);
              }}
            />
          )
        ) : null}

        {/* Hen status filters (Individual Advanced Mode) */}
        {segment === "hens" && hens.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {(["all", "active", "sick", "deceased", "sold"] as StatusFilter[]).map((st) => {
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
                  {t.flock.henStatuses[st]}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Hens List (Individual Advanced Mode) */}
        {segment === "hens" ? (
          filteredHens.length > 0 ? (
            <div className="flex flex-col gap-3">
              {filteredHens.map((h) => {
                const stMeta = henStatusMeta(h.status);
                const demo = isDemoId(h.id);
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => navigate(`/hens/${h.id}`)}
                    className="text-left w-full cursor-pointer active:scale-[0.99] transition-transform"
                  >
                    <Card className="py-3 px-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          {h.photoUri ? (
                            <img
                              src={h.photoUri}
                              alt={h.name ?? h.ringCode}
                              className="w-[54px] h-[54px] rounded-full object-cover shrink-0 border"
                              style={{ borderColor: palette.border }}
                            />
                          ) : (
                            <div
                              className="w-[54px] h-[54px] rounded-full flex items-center justify-center shrink-0"
                              style={{ backgroundColor: palette.primarySoft }}
                            >
                              <HenMiniSilhouette size={30} color={palette.primary} />
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <div
                              className="text-[16px] font-bold truncate"
                              style={{ color: palette.text }}
                            >
                              {h.name ? h.name : h.ringCode}
                              {h.name && h.ringCode ? (
                                <span
                                  className="text-xs font-medium ml-1.5"
                                  style={{ color: palette.textMuted }}
                                >
                                  #{h.ringCode}
                                </span>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 text-[13px] truncate">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: stMeta.dotColor }}
                              />
                              <span
                                className="font-medium truncate"
                                style={{ color: palette.textSecondary }}
                              >
                                {stMeta.label} · {formatHenAgeOrBreed(h)}
                                {demo ? ` · ${t.common.demoBadge}` : ""}
                              </span>
                            </div>
                          </div>
                        </div>

                        <ChevronRight size={19} color={palette.textMuted} className="shrink-0" />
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
              actionLabel={copy.flock.addHensFlow.individualModeTitle}
              onAction={handleOpenIndividualMode}
            />
          )
        ) : null}

        {/* Chooser Modal: Create Group (Fast) vs Individual Management (Advanced) */}
        <ModalSheet
          visible={addChooserOpen}
          title={copy.flock.addHensFlow.chooserTitle}
          onClose={() => setAddChooserOpen(false)}
        >
          <p className="text-xs font-medium" style={{ color: palette.textSecondary }}>
            {copy.flock.addHensFlow.chooserSubtitle}
          </p>

          <button
            type="button"
            onClick={() => {
              setAddChooserOpen(false);
              setEditingGroup(null);
              setFormError(null);
              setGroupModalOpen(true);
            }}
            className="w-full text-left rounded-2xl border p-4 cursor-pointer flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
            style={{
              backgroundColor: palette.primarySoft,
              borderColor: palette.primary,
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: palette.primary }}
              >
                <Users size={20} color={palette.onPrimary} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold" style={{ color: palette.text }}>
                  {copy.flock.addHensFlow.createGroupTitle}
                </div>
                <div className="text-xs mt-0.5 leading-snug" style={{ color: palette.textSecondary }}>
                  {copy.flock.addHensFlow.createGroupHint}
                </div>
              </div>
            </div>
            <ChevronRight size={18} color={palette.primary} className="shrink-0" />
          </button>

          <button
            type="button"
            onClick={handleOpenIndividualMode}
            className="w-full text-left rounded-2xl border p-4 cursor-pointer flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
            style={{
              backgroundColor: palette.surface,
              borderColor: palette.border,
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
                style={{ backgroundColor: palette.surfaceMuted }}
              >
                <HenMiniSilhouette size={26} color={palette.primary} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold" style={{ color: palette.text }}>
                  {copy.flock.addHensFlow.individualModeTitle}
                </div>
                <div className="text-xs mt-0.5 leading-snug" style={{ color: palette.textMuted }}>
                  {copy.flock.addHensFlow.individualModeHint}
                </div>
              </div>
            </div>
            <ChevronRight size={18} color={palette.textMuted} className="shrink-0" />
          </button>
        </ModalSheet>

        <GroupFormModal
          visible={groupModalOpen}
          initialGroup={editingGroup}
          coops={realCoops}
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

        <CoopFormModal
          visible={coopModalOpen}
          defaultMode={settings.defaultManagementMode}
          errorMessage={formError}
          onSubmit={handleCreateCoop}
          onClose={() => setCoopModalOpen(false)}
        />

        <HenFormModal
          visible={henModalOpen}
          coops={realCoops}
          groups={groups.filter((g) => !isDemoId(g.id))}
          errorMessage={formError}
          onSubmit={handleCreateHen}
          onClose={() => setHenModalOpen(false)}
        />
      </ScreenContainer>
    </div>
  );
}
