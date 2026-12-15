import type { EntityId, ISODateOnlyString, ISODateString, SyncMetadata } from "./common";

export type FeedCategory =
  | "layer_feed"
  | "starter"
  | "scratch"
  | "grit"
  | "supplement"
  | "mix"
  | "bedding"
  | "other";

export type FeedUnit = "kg" | "g" | "l" | "bag" | "unit";

export interface FeedSupply extends SyncMetadata {
  id: EntityId;
  name: string;
  category: FeedCategory;
  quantity: number;
  unit: FeedUnit;
  lowStockThreshold: number;
  costPerUnitCents: number;
  lastRestockedAt?: ISODateOnlyString | null;
  notes?: string | null;
}

export interface FeedConsumptionLog extends SyncMetadata {
  id: EntityId;
  supplyId: EntityId;
  coopId?: EntityId | null;
  groupId?: EntityId | null;
  henId?: EntityId | null;
  quantityUsed: number;
  estimatedCostCents: number;
  loggedAt: ISODateOnlyString;
  notes?: string | null;
}

export type FeedMovementType = "purchase" | "consumption" | "adjustment";

export interface FeedInventoryMovement {
  id: EntityId;
  supplyId: EntityId;
  movementType: FeedMovementType;
  quantityDelta: number;
  totalCostCents: number;
  supplier?: string | null;
  occurredAt: ISODateOnlyString;
  notes?: string | null;
  createdAt: ISODateString;
}

export type WaterCareType =
  | "water_check"
  | "drinker_clean"
  | "feeder_clean"
  | "bedding_change"
  | "other";

export interface WaterCareLog {
  id: EntityId;
  coopId?: EntityId | null;
  careType: WaterCareType;
  loggedAt: ISODateOnlyString;
  loggedTime?: string | null;
  notes?: string | null;
  createdAt: ISODateString;
}
