export type EntityId = string;

export type ISODateString = string;
export type ISODateOnlyString = string;

export type CurrencyCode = "EUR" | "USD" | "GBP";

export type DateFormatPreference = "DD/MM/YYYY" | "YYYY-MM-DD" | "MM/DD/YYYY";

export type ManagementMode = "group" | "individual" | "hybrid";

export interface SyncMetadata {
  createdAt: ISODateString;
  updatedAt: ISODateString;
  deletedAt?: ISODateString | null;
}
