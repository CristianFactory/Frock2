import type { EntityId, ISODateOnlyString, ISODateString, SyncMetadata } from "./common";

export type HealthTargetType = "coop" | "group" | "hen";

export type HealthRecordType =
  | "illness"
  | "injury"
  | "treatment"
  | "vaccination"
  | "deworming"
  | "prevention"
  | "checkup";

export type HealthRecordStatus = "active" | "monitoring" | "resolved";

export type HealthSeverity = "low" | "medium" | "high";

export interface HealthRecord extends SyncMetadata {
  id: EntityId;
  targetType: HealthTargetType;
  targetId: EntityId;
  type: HealthRecordType;
  title: string;
  symptoms?: string | null;
  severity: HealthSeverity;
  medication?: string | null;
  dosage?: string | null;
  withdrawalDays?: number | null;
  status: HealthRecordStatus;
  recordedAt: ISODateOnlyString;
  startDate?: ISODateOnlyString | null;
  endDate?: ISODateOnlyString | null;
  nextDueAt?: ISODateOnlyString | null;
  notes?: string | null;
}

export type MedicineUnit = "ml" | "g" | "dose" | "unit" | "pack";

export interface MedicineKitItem extends SyncMetadata {
  id: EntityId;
  name: string;
  quantity: number;
  unit: MedicineUnit;
  lowStockThreshold: number;
  expiresAt?: ISODateOnlyString | null;
  notes?: string | null;
}

export interface MedicineUsageLog {
  id: EntityId;
  itemId: EntityId;
  quantityUsed: number;
  usedAt: ISODateOnlyString;
  healthRecordId?: EntityId | null;
  notes?: string | null;
  createdAt: ISODateString;
}

export interface HealthAlertsSummary {
  activeIssuesCount: number;
  activeTreatmentsCount: number;
  endingSoonTreatmentsCount: number;
  upcomingPreventionCount: number;
  kitAlertsCount: number;
  activeIssues: HealthRecord[];
  activeTreatments: HealthRecord[];
  upcomingPreventions: HealthRecord[];
}
