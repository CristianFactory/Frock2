import type {
  EntityId,
  ISODateOnlyString,
  ISODateString,
  ManagementMode,
  SyncMetadata,
} from "./common";

export type FlockPurpose = "laying" | "meat" | "dual" | "ornamental";
export type BirdSex = "female" | "male" | "unknown";
export type HenStatus = "active" | "sick" | "deceased" | "sold";

export type LossReason = "predator" | "illness" | "sale" | "natural" | "other";

export interface Coop extends SyncMetadata {
  id: EntityId;
  name: string;
  capacity: number;
  locationNote?: string | null;
  managementMode: ManagementMode;
  isActive: boolean;
  notes?: string | null;
}

export interface FlockGroup extends SyncMetadata {
  id: EntityId;
  coopId: EntityId;
  name: string;
  breed: string;
  birdCount: number;
  purpose: FlockPurpose;
  acquiredAt: ISODateOnlyString;
  approxAgeMonths?: number | null;
  hatchDate?: ISODateOnlyString | null;
  notes?: string | null;
}

export interface Hen extends SyncMetadata {
  id: EntityId;
  coopId: EntityId;
  groupId?: EntityId | null;
  name?: string | null;
  ringCode: string;
  photoUri?: string | null;
  breed: string;
  sex: BirdSex;
  hatchDate?: ISODateOnlyString | null;
  approxAgeMonths?: number | null;
  acquiredAt?: ISODateOnlyString | null;
  status: HenStatus;
  notes?: string | null;
}

export type FlockHistoryEntityType = "coop" | "group" | "hen";

export type FlockHistoryEventType =
  | "created"
  | "updated"
  | "mode_changed"
  | "quantity_updated"
  | "loss_recorded"
  | "status_changed"
  | "deleted";

export interface FlockHistoryEntry {
  id: EntityId;
  entityType: FlockHistoryEntityType;
  entityId: EntityId;
  coopId?: EntityId | null;
  eventType: FlockHistoryEventType;
  quantityDelta?: number | null;
  reason?: string | null;
  summary: string;
  createdAt: ISODateString;
}
