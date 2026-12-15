import type { HealthRecord } from "./health";
import type { EggCollection } from "./production";
import type { Reminder } from "./reminder";

export interface DashboardSummary {
  isDemoData: boolean;
  activeCoopsCount: number;
  totalBirdsCount: number;
  flockGroupsCount: number;
  individualHensCount: number;
  eggsToday: number;
  eggsLast7Days: number;
  availableEggs: number;
  dailyAverage7d: number;
  evolutionPercent: number | null;
  healthActiveIssuesCount: number;
  healthActiveTreatmentsCount: number;
  healthUpcomingPreventionCount: number;
  healthKitAlertsCount: number;
  healthAlertItems: HealthRecord[];
  pendingOrdersCount: number;
  pendingReceivablesCents: number;
  monthlyIncomeCents: number;
  monthlyExpensesCents: number;
  upcomingRemindersCount: number;
  recentCollections: EggCollection[];
  upcomingReminders: Reminder[];
}
