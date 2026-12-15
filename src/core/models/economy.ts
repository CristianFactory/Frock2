import type { CurrencyCode, EntityId, ISODateOnlyString, ISODateString, SyncMetadata } from "./common";

export interface EggPricingConfig {
  packSize: number;
  packPriceCents: number;
  currency: CurrencyCode;
}

export const DEFAULT_EGG_PRICING: EggPricingConfig = {
  packSize: 12,
  packPriceCents: 250, // 2,50 EUR
  currency: "EUR",
};

export type CustomerStatus = "active" | "inactive";
export type CustomerNeedState = "needs" | "not_now" | "paused";
export type EggQuantityUnit = "eggs" | "half_dozen" | "dozen" | "custom";
export type RecurrenceFrequency = "weekly" | "biweekly" | "monthly" | "custom";
export type DeliveryPrepStatus = "pending" | "prepared" | "delivered" | "skipped";

export type BuyerHistoryEventType =
  | "registered"
  | "quantity_changed"
  | "paused"
  | "resumed"
  | "need_changed"
  | "frequency_changed"
  | "status_changed"
  | "delivery"
  | "delivery_updated"
  | "delivery_cancelled"
  | "payment";

export interface Buyer extends SyncMetadata {
  id: EntityId;
  name: string;
  phone?: string | null;
  email?: string | null;
  addressNote?: string | null;
  preferredPackSize?: number | null;
  notes?: string | null;

  // Regular / recurring customer fields (all optional for sporadic buyers)
  isRegular?: boolean;
  customerStatus?: CustomerStatus;
  needState?: CustomerNeedState;
  usualQuantity?: number | null;
  quantityUnit?: EggQuantityUnit | null;
  customUnitSize?: number | null;
  usualEggCount?: number | null;
  recurrenceFrequency?: RecurrenceFrequency | null;
  customIntervalDays?: number | null;
  preferredDayOfWeek?: number | null; // 0 = Sunday .. 6 = Saturday
  agreedPackSize?: number | null;
  agreedPackPriceCents?: number | null;
  nextDeliveryDate?: ISODateOnlyString | null;
  lastPurchaseAt?: ISODateOnlyString | null;
  registeredAt?: ISODateOnlyString | null;
  defaultPaymentMethod?: PaymentMethod | null;
}

export type OrderStatus = "pending" | "prepared" | "delivered" | "cancelled";

export interface Order extends SyncMetadata {
  id: EntityId;
  buyerId: EntityId;
  buyerNameNote?: string | null;
  orderDate: ISODateOnlyString;
  dueDate?: ISODateOnlyString | null;
  dueTime?: string | null;
  eggQuantity: number;
  agreedTotalCents: number;
  deliveredEggQuantity?: number | null;
  deliveredAt?: ISODateOnlyString | null;
  saleId?: EntityId | null;
  status: OrderStatus;
  notes?: string | null;
}

export type PaymentStatus = "paid" | "partial" | "pending";

export interface Sale extends SyncMetadata {
  id: EntityId;
  buyerId?: EntityId | null;
  orderId?: EntityId | null;
  deliveryPlanId?: EntityId | null;
  isRecurringDelivery?: boolean;
  soldAt: ISODateOnlyString;
  eggQuantity: number;
  unitPackSize: number;
  unitPackPriceCents: number;
  totalCents: number;
  paidCents: number;
  paymentStatus: PaymentStatus;
  isCancelled?: boolean;
  notes?: string | null;
}

export type ExpenseCategory =
  | "feed"
  | "health"
  | "equipment"
  | "birds"
  | "maintenance"
  | "transport"
  | "other";

export interface Expense extends SyncMetadata {
  id: EntityId;
  category: ExpenseCategory;
  customCategory?: string | null;
  coopId?: EntityId | null;
  title: string;
  amountCents: number;
  incurredAt: ISODateOnlyString;
  supplier?: string | null;
  sourceMovementId?: string | null;
  notes?: string | null;
}

export type PaymentMethod = "cash" | "transfer" | "bizum" | "other";

export interface Payment extends SyncMetadata {
  id: EntityId;
  buyerId?: EntityId | null;
  saleId?: EntityId | null;
  orderId?: EntityId | null;
  amountCents: number;
  paidAt: ISODateOnlyString;
  method: PaymentMethod;
  notes?: string | null;
}

export interface DeliveryPlanEntry extends SyncMetadata {
  id: EntityId;
  buyerId: EntityId;
  scheduledDate: ISODateOnlyString;
  plannedEggs: number;
  prepStatus: DeliveryPrepStatus;
  saleId?: EntityId | null;
  notes?: string | null;
}

export interface BuyerHistoryEvent {
  id: EntityId;
  buyerId: EntityId;
  eventType: BuyerHistoryEventType;
  previousValue?: string | null;
  newValue?: string | null;
  eggQuantity?: number | null;
  amountCents?: number | null;
  saleId?: EntityId | null;
  paymentId?: EntityId | null;
  notes?: string | null;
  occurredAt: ISODateOnlyString;
  createdAt: ISODateString;
}

export interface DebtSummary {
  buyerId: EntityId;
  buyerName: string;
  totalPurchasedCents: number;
  totalOwedCents: number;
  unpaidSalesCount: number;
}

export interface BuyerFinancialSummary extends DebtSummary {
  totalEggsPurchased: number;
  totalPaidCents: number;
  lastPurchaseAt: ISODateOnlyString | null;
  lastPaymentAt: ISODateOnlyString | null;
}

export interface RegularCustomersOverview {
  activeRegularCount: number;
  needingEggsCount: number;
  scheduledUpcomingCount: number;
  pendingDeliveriesCount: number;
  customersWithDebtCount: number;
  committedEggs: number;
  committedDozens: number;
}

export interface WeeklyDeliveryItem {
  key: string;
  planId: EntityId | null;
  buyer: Buyer;
  scheduledDate: ISODateOnlyString;
  plannedEggs: number;
  deliveredEggs: number;
  prepStatus: DeliveryPrepStatus;
  deliveryStatus: "pending" | "partial" | "delivered" | "skipped";
  paymentStatus: PaymentStatus | "unbilled";
  saleId: EntityId | null;
  totalCents: number;
  paidCents: number;
  isOverdue: boolean;
}

export interface WeeklyDeliverySchedule {
  weekStart: ISODateOnlyString;
  weekEnd: ISODateOnlyString;
  items: WeeklyDeliveryItem[];
  totalPlannedEggs: number;
  totalRemainingEggs: number;
  availableEggs: number;
  shortageEggs: number;
}

export interface EggAllocationBreakdown {
  availableEggs: number;
  requestedRecurringEggs: number;
  reservedOrderEggs: number;
  deliveredEggs: number;
  billedCents: number;
  collectedCents: number;
  pendingReceivablesCents: number;
}

export interface BuyerTimelineEntry {
  id: string;
  kind: "order" | "delivery" | "payment" | "config_event";
  occurredAt: ISODateOnlyString;
  sortKey: string;
  eventType?: BuyerHistoryEventType;
  previousValue?: string | null;
  newValue?: string | null;
  eggQuantity?: number | null;
  amountCents?: number | null;
  paidCents?: number | null;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  orderStatus?: OrderStatus;
  isCancelled?: boolean;
  saleId?: EntityId | null;
  orderId?: EntityId | null;
  notes?: string | null;
}

export interface ProfitabilityMetrics {
  totalIncomeCents: number;
  totalExpensesCents: number;
  netProfitCents: number;
  pendingReceivablesCents: number;
  estimatedCostPerEggCents: number | null;
  estimatedCostPerDozenCents: number | null;
}

export interface EconomySummary {
  totalSalesCollectedCents: number;
  totalSalesBilledCents: number;
  totalExpensesCents: number;
  netProfitCents: number;
  pendingReceivablesCents: number;
  pendingOrdersCount: number;
  totalEggsSold: number;
  availableEggs: number;
  estimatedStockValueCents: number;
}
