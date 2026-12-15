export type CollectionBadgeId = "explorer" | "expert" | "poultry_master";

export interface CollectionBadgeMilestone {
  id: CollectionBadgeId;
  threshold: number;
  bonusCredits: number;
}

export const COLLECTION_CONFIG = {
  collectionId: "flock_chicken_collection_50",
  totalBreeds: 50,
  unlockCostCredits: 10,
  initialCredits: 20,
  rewardedAdCredits: 1,
  badgeMilestones: [
    { id: "explorer", threshold: 10, bonusCredits: 0 },
    { id: "expert", threshold: 25, bonusCredits: 0 },
    { id: "poultry_master", threshold: 50, bonusCredits: 0 },
  ] as readonly CollectionBadgeMilestone[],
} as const;
