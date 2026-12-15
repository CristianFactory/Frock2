import type { EntityId, ISODateOnlyString, ISODateString, SyncMetadata } from "./common";

export type EggCollectionEntryKind = "collection" | "zero_confirmed";

export type ProductionDayStatus = "recorded" | "zero_confirmed" | "unlogged";

export interface EggCollection extends SyncMetadata {
  id: EntityId;
  coopId?: EntityId | null;
  groupId?: EntityId | null;
  henId?: EntityId | null;
  collectedAt: ISODateOnlyString;
  collectedTime?: string | null;
  quantity: number;
  brokenCount: number;
  dirtyCount: number;
  entryKind?: EggCollectionEntryKind;
  notes?: string | null;
}

export type EggMovementType =
  | "collection"
  | "sale"
  | "reservation"
  | "consumption"
  | "breakage";

export type EggMovementReferenceType = "collection" | "sale" | "order" | "manual";

export interface EggInventoryMovement {
  id: EntityId;
  movementType: EggMovementType;
  quantity: number;
  occurredAt: ISODateOnlyString;
  referenceType: EggMovementReferenceType;
  referenceId?: EntityId | null;
  coopId?: EntityId | null;
  groupId?: EntityId | null;
  notes?: string | null;
  createdAt: ISODateString;
  updatedAt?: ISODateString | null;
}

export interface EggStockSummary {
  collectedGross: number;
  collectedNet: number;
  available: number;
  sold: number;
  reserved: number;
  consumed: number;
  broken: number;
}

export interface ProductionMetrics {
  today: number;
  todayStatus: ProductionDayStatus;
  yesterdayDate: ISODateOnlyString;
  yesterdayStatus: ProductionDayStatus;
  lastTodayCollection: EggCollection | null;
  last7Days: number;
  loggedDays7d: number;
  thisMonth: number;
  thisYear: number;
  dailyAverage7d: number;
  previous7Days: number;
  evolutionPercent: number | null;
  dailySeries7d: { date: ISODateOnlyString; total: number; status: ProductionDayStatus }[];
  byCoop: { coopId: string; coopName: string; total: number }[];
  byGroup: { groupId: string; groupName: string; total: number }[];
}
