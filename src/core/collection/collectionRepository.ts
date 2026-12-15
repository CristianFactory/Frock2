import type { KeyValueStore } from "../database/flockRepository";
import { creditsRepository, CreditsRepository } from "../credits/creditsRepository";
import { AsyncStorage } from "../platform/webStorage";
import {
  CHICKEN_BREEDS_CATALOG,
  getBreedById,
  type ChickenBreedCategory,
} from "./breedsCatalog";
import { COLLECTION_CONFIG, type CollectionBadgeId } from "./collectionConfig";

export const COLLECTION_STORAGE_KEY = "flock:chicken_collection:v1";

export interface UnlockedBreedRecord {
  breedId: string;
  unlockedAt: string;
}

export interface EarnedBadgeRecord {
  badgeId: CollectionBadgeId;
  threshold: number;
  earnedAt: string;
}

export interface CollectionState {
  version: 1;
  unlocked: Record<string, UnlockedBreedRecord>;
  badges: Partial<Record<CollectionBadgeId, EarnedBadgeRecord>>;
}

export interface CollectionProgress {
  unlockedCount: number;
  pendingCount: number;
  totalCount: number;
  percent: number;
}

export interface CollectionCategoryProgress {
  category: ChickenBreedCategory;
  unlockedCount: number;
  totalCount: number;
  remainingCount: number;
}

export type CollectionMotivationKind =
  | "completed_album"
  | "near_badge"
  | "near_category"
  | "halfway_milestone"
  | "can_unlock_now"
  | "almost_credit_enough"
  | "get_started"
  | "keep_collecting";

export interface CollectionMotivationSummary {
  progress: CollectionProgress;
  latestUnlockedBreedId: string | null;
  earnedBadgesCount: number;
  totalBadgesCount: number;
  nextBadge: {
    badgeId: CollectionBadgeId;
    threshold: number;
    remaining: number;
  } | null;
  closestIncompleteCategory: CollectionCategoryProgress | null;
  unlockCostCredits: number;
  rewardedAdCredits: number;
  creditBalance: number;
  canUnlockCount: number;
  creditsNeededForNextUnlock: number;
  highlightKind: CollectionMotivationKind;
}

export interface UnlockBreedResult {
  alreadyUnlocked: boolean;
  breedId: string;
  unlockedAt: string;
  creditsSpent: number;
  creditBalanceAfter: number;
  newlyEarnedBadges: EarnedBadgeRecord[];
  progress: CollectionProgress;
  state: CollectionState;
}

export class BreedNotFoundError extends Error {
  public readonly code = "BREED_NOT_FOUND" as const;

  constructor(breedId: string) {
    super(`Breed not found in catalog: ${breedId}`);
  }
}

function emptyCollectionState(): CollectionState {
  return {
    version: 1,
    unlocked: {},
    badges: {},
  };
}

export function computeCollectionProgress(state: CollectionState): CollectionProgress {
  const validBreedIds = new Set(CHICKEN_BREEDS_CATALOG.map((b) => b.id));
  const unlockedCount = Object.keys(state.unlocked).filter((id) => validBreedIds.has(id)).length;
  const totalCount = CHICKEN_BREEDS_CATALOG.length || COLLECTION_CONFIG.totalBreeds;
  const pendingCount = Math.max(0, totalCount - unlockedCount);
  const percent = totalCount > 0 ? Math.min(100, Math.round((unlockedCount / totalCount) * 100)) : 0;
  return {
    unlockedCount,
    pendingCount,
    totalCount,
    percent,
  };
}

export function computeCollectionMotivation(
  state: CollectionState,
  creditBalance: number
): CollectionMotivationSummary {
  const progress = computeCollectionProgress(state);
  const validBreedIds = new Set(CHICKEN_BREEDS_CATALOG.map((b) => b.id));

  const sortedUnlocked = Object.values(state.unlocked)
    .filter((rec) => validBreedIds.has(rec.breedId))
    .sort((a, b) => b.unlockedAt.localeCompare(a.unlockedAt));
  const latestUnlockedBreedId = sortedUnlocked[0]?.breedId ?? null;

  const earnedBadgesCount = COLLECTION_CONFIG.badgeMilestones.filter(
    (m) => progress.unlockedCount >= m.threshold || Boolean(state.badges[m.id])
  ).length;
  const totalBadgesCount = COLLECTION_CONFIG.badgeMilestones.length;

  const nextMilestone =
    COLLECTION_CONFIG.badgeMilestones.find((m) => progress.unlockedCount < m.threshold) ?? null;
  const nextBadge = nextMilestone
    ? {
        badgeId: nextMilestone.id,
        threshold: nextMilestone.threshold,
        remaining: Math.max(0, nextMilestone.threshold - progress.unlockedCount),
      }
    : null;

  const catCounts = new Map<ChickenBreedCategory, { unlocked: number; total: number }>();
  for (const breed of CHICKEN_BREEDS_CATALOG) {
    const entry = catCounts.get(breed.category) ?? { unlocked: 0, total: 0 };
    entry.total += 1;
    if (state.unlocked[breed.id]) {
      entry.unlocked += 1;
    }
    catCounts.set(breed.category, entry);
  }

  const incompleteCategories: CollectionCategoryProgress[] = [];
  for (const [category, counts] of catCounts.entries()) {
    const remainingCount = counts.total - counts.unlocked;
    if (remainingCount > 0) {
      incompleteCategories.push({
        category,
        unlockedCount: counts.unlocked,
        totalCount: counts.total,
        remainingCount,
      });
    }
  }

  incompleteCategories.sort((a, b) => {
    const aStarted = a.unlockedCount > 0 ? 1 : 0;
    const bStarted = b.unlockedCount > 0 ? 1 : 0;
    if (aStarted !== bStarted) return bStarted - aStarted;
    return a.remainingCount - b.remainingCount;
  });

  const closestIncompleteCategory = incompleteCategories[0] ?? null;

  const safeBalance = Math.max(0, Math.floor(Number.isFinite(creditBalance) ? creditBalance : 0));
  const unlockCostCredits = COLLECTION_CONFIG.unlockCostCredits;
  const rewardedAdCredits = COLLECTION_CONFIG.rewardedAdCredits;
  const canUnlockCount = Math.floor(safeBalance / unlockCostCredits);
  const creditsNeededForNextUnlock = Math.max(0, unlockCostCredits - safeBalance);

  let highlightKind: CollectionMotivationKind;
  if (progress.pendingCount === 0) {
    highlightKind = "completed_album";
  } else if (nextBadge && nextBadge.remaining <= 3) {
    highlightKind = "near_badge";
  } else if (
    closestIncompleteCategory &&
    closestIncompleteCategory.unlockedCount > 0 &&
    closestIncompleteCategory.remainingCount <= 3
  ) {
    highlightKind = "near_category";
  } else if (canUnlockCount > 0) {
    highlightKind = "can_unlock_now";
  } else if (progress.percent >= 50) {
    highlightKind = "halfway_milestone";
  } else if (progress.unlockedCount === 0) {
    highlightKind = "get_started";
  } else if (creditsNeededForNextUnlock <= 5) {
    highlightKind = "almost_credit_enough";
  } else {
    highlightKind = "keep_collecting";
  }

  return {
    progress,
    latestUnlockedBreedId,
    earnedBadgesCount,
    totalBadgesCount,
    nextBadge,
    closestIncompleteCategory,
    unlockCostCredits,
    rewardedAdCredits,
    creditBalance: safeBalance,
    canUnlockCount,
    creditsNeededForNextUnlock,
    highlightKind,
  };
}

export class CollectionRepository {
  private store: KeyValueStore;
  private creditsRepo: CreditsRepository;
  private storageKey: string;
  private queue: Promise<unknown> = Promise.resolve();
  private inFlightBreedUnlocks = new Map<string, Promise<UnlockBreedResult>>();
  private listeners = new Set<(state: CollectionState) => void>();

  constructor(
    store: KeyValueStore = AsyncStorage,
    creditsRepo: CreditsRepository = creditsRepository,
    storageKey = COLLECTION_STORAGE_KEY
  ) {
    this.store = store;
    this.creditsRepo = creditsRepo;
    this.storageKey = storageKey;
  }

  private runSerialized<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.queue.then(fn, fn);
    this.queue = next.catch(() => undefined);
    return next;
  }

  subscribe(listener: (state: CollectionState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(state: CollectionState): void {
    for (const listener of this.listeners) {
      listener(state);
    }
  }

  private sanitizeState(rawObj: Partial<CollectionState> | null | undefined): CollectionState {
    const validIds = new Set(CHICKEN_BREEDS_CATALOG.map((b) => b.id));
    const unlocked: Record<string, UnlockedBreedRecord> = {};
    if (rawObj?.unlocked && typeof rawObj.unlocked === "object") {
      for (const [id, rec] of Object.entries(rawObj.unlocked)) {
        if (validIds.has(id) && rec && typeof rec.unlockedAt === "string") {
          unlocked[id] = { breedId: id, unlockedAt: rec.unlockedAt };
        }
      }
    }

    const badges: Partial<Record<CollectionBadgeId, EarnedBadgeRecord>> = {};
    if (rawObj?.badges && typeof rawObj.badges === "object") {
      for (const milestone of COLLECTION_CONFIG.badgeMilestones) {
        const b = rawObj.badges[milestone.id];
        if (b && typeof b.earnedAt === "string") {
          badges[milestone.id] = {
            badgeId: milestone.id,
            threshold: milestone.threshold,
            earnedAt: b.earnedAt,
          };
        }
      }
    }

    // Reconcile any milestone badges that should already be granted for existing unlocked count
    const unlockedCount = Object.keys(unlocked).length;
    const now = new Date().toISOString();
    for (const milestone of COLLECTION_CONFIG.badgeMilestones) {
      if (unlockedCount >= milestone.threshold && !badges[milestone.id]) {
        badges[milestone.id] = {
          badgeId: milestone.id,
          threshold: milestone.threshold,
          earnedAt: now,
        };
      }
    }

    return {
      version: 1,
      unlocked,
      badges,
    };
  }

  private async readState(): Promise<CollectionState> {
    const raw = await this.store.getItem(this.storageKey);
    if (!raw) {
      return emptyCollectionState();
    }
    try {
      const parsed = JSON.parse(raw) as Partial<CollectionState>;
      return this.sanitizeState(parsed);
    } catch {
      return emptyCollectionState();
    }
  }

  private async writeState(state: CollectionState): Promise<CollectionState> {
    const clean = this.sanitizeState(state);
    await this.store.setItem(this.storageKey, JSON.stringify(clean));
    this.notify(clean);
    return clean;
  }

  async getState(): Promise<CollectionState> {
    return this.runSerialized(() => this.readState());
  }

  async getProgress(): Promise<CollectionProgress> {
    const state = await this.getState();
    return computeCollectionProgress(state);
  }

  /**
   * Permanently unlocks a breed by spending COLLECTION_CONFIG.unlockCostCredits (10) credits.
   * - Idempotent and guarded against concurrent double-taps.
   * - Never re-charges an already unlocked breed.
   * - Evaluates permanent milestone badges (10, 25, 50) without granting bonus credits.
   */
  unlockBreedWithCredits(breedId: string): Promise<UnlockBreedResult> {
    const existingFlight = this.inFlightBreedUnlocks.get(breedId);
    if (existingFlight) {
      return existingFlight;
    }

    const op = this.runSerialized(async (): Promise<UnlockBreedResult> => {
      const breed = getBreedById(breedId);
      if (!breed) {
        throw new BreedNotFoundError(breedId);
      }

      const current = await this.readState();
      const existing = current.unlocked[breedId];
      if (existing) {
        const balance = await this.creditsRepo.getBalance();
        return {
          alreadyUnlocked: true,
          breedId,
          unlockedAt: existing.unlockedAt,
          creditsSpent: 0,
          creditBalanceAfter: balance,
          newlyEarnedBadges: [],
          progress: computeCollectionProgress(current),
          state: current,
        };
      }

      const cost = COLLECTION_CONFIG.unlockCostCredits;
      const spendRes = await this.creditsRepo.spendCredits(cost, "breed_unlock", breedId);
      const now = new Date().toISOString();

      const nextUnlocked: Record<string, UnlockedBreedRecord> = {
        ...current.unlocked,
        [breedId]: {
          breedId,
          unlockedAt: now,
        },
      };

      const nextBadges: Partial<Record<CollectionBadgeId, EarnedBadgeRecord>> = {
        ...current.badges,
      };
      const unlockedTotal = Object.keys(nextUnlocked).length;
      const newlyEarnedBadges: EarnedBadgeRecord[] = [];

      for (const milestone of COLLECTION_CONFIG.badgeMilestones) {
        if (unlockedTotal >= milestone.threshold && !nextBadges[milestone.id]) {
          const earned: EarnedBadgeRecord = {
            badgeId: milestone.id,
            threshold: milestone.threshold,
            earnedAt: now,
          };
          nextBadges[milestone.id] = earned;
          newlyEarnedBadges.push(earned);
          // Per specification: bonusCredits is 0 in this first implementation
        }
      }

      let saved: CollectionState;
      try {
        saved = await this.writeState({
          version: 1,
          unlocked: nextUnlocked,
          badges: nextBadges,
        });
      } catch (err) {
        // Roll back spend if persisting unlock failed
        if (spendRes.spent) {
          await this.creditsRepo.grantCredits(cost, "adjustment", `rollback_${breedId}_${Date.now()}`);
        }
        throw err;
      }

      return {
        alreadyUnlocked: false,
        breedId,
        unlockedAt: now,
        creditsSpent: spendRes.spent ? cost : 0,
        creditBalanceAfter: spendRes.state.balance,
        newlyEarnedBadges,
        progress: computeCollectionProgress(saved),
        state: saved,
      };
    }).finally(() => {
      this.inFlightBreedUnlocks.delete(breedId);
    });

    this.inFlightBreedUnlocks.set(breedId, op);
    return op;
  }

  async restoreState(incoming: CollectionState): Promise<CollectionState> {
    return this.runSerialized(() => this.writeState(incoming));
  }

  async mergeNonDuplicateState(
    incoming: CollectionState
  ): Promise<{ state: CollectionState; addedCount: number }> {
    return this.runSerialized(async () => {
      const current = await this.readState();
      const validIds = new Set(CHICKEN_BREEDS_CATALOG.map((b) => b.id));
      const mergedUnlocked: Record<string, UnlockedBreedRecord> = { ...current.unlocked };
      let addedCount = 0;

      if (incoming?.unlocked) {
        for (const [id, rec] of Object.entries(incoming.unlocked)) {
          if (validIds.has(id) && rec?.unlockedAt && !mergedUnlocked[id]) {
            mergedUnlocked[id] = { breedId: id, unlockedAt: rec.unlockedAt };
            addedCount++;
          }
        }
      }

      const mergedBadges: Partial<Record<CollectionBadgeId, EarnedBadgeRecord>> = {
        ...current.badges,
      };
      if (incoming?.badges) {
        for (const milestone of COLLECTION_CONFIG.badgeMilestones) {
          const rec = incoming.badges[milestone.id];
          if (rec?.earnedAt && !mergedBadges[milestone.id]) {
            mergedBadges[milestone.id] = {
              badgeId: milestone.id,
              threshold: milestone.threshold,
              earnedAt: rec.earnedAt,
            };
          }
        }
      }

      const saved = await this.writeState({
        version: 1,
        unlocked: mergedUnlocked,
        badges: mergedBadges,
      });

      return { state: saved, addedCount };
    });
  }
}

export const collectionRepository = new CollectionRepository();
