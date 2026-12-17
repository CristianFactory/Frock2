import { AsyncStorage, createRuntimeBackendProxy } from "../platform/webStorage";
import {
  DEFAULT_NOTIFICATION_PREFS,
  type EntityId,
  type NotificationCategoryPrefs,
  type Reminder,
  type ReminderCategory,
  type ReminderFrequency,
  type ReminderTargetType,
} from "../models";
import {
  cancelScheduledNotification,
  computeNextDueDate,
  scheduleReminderNotification,
} from "../notifications/notificationService";
import type { DatabaseDriver } from "./driver";
import type { KeyValueStore } from "./flockRepository";
import { runMigrations } from "./migrations";
import { ExpoSqliteDriver } from "./sqliteDriver";

export interface CreateReminderInput {
  title: string;
  category: ReminderCategory;
  dueAt: string;
  dueTime?: string | null;
  frequency: ReminderFrequency;
  customIntervalDays?: number | null;
  targetType?: ReminderTargetType | null;
  targetId?: EntityId | null;
  notes?: string | null;
}

export class ReminderValidationError extends Error {
  public readonly code: "REMINDER_TITLE_REQUIRED" | "REMINDER_DATE_REQUIRED" | "NOT_FOUND";
  constructor(code: ReminderValidationError["code"]) {
    super(code);
    this.code = code;
  }
}

export interface ReminderRepository {
  listReminders(): Promise<Reminder[]>;
  createReminder(input: CreateReminderInput): Promise<Reminder>;
  completeReminder(id: EntityId): Promise<Reminder | null>;
  snoozeReminder(id: EntityId, days: number): Promise<Reminder>;
  cancelReminder(id: EntityId): Promise<void>;
  getNotificationPrefs(): Promise<NotificationCategoryPrefs>;
  saveNotificationPrefs(prefs: NotificationCategoryPrefs): Promise<void>;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

const PREFS_KEY = "flock:notification_prefs:v1";

export class SqliteReminderRepository implements ReminderRepository {
  private driver: DatabaseDriver | null = null;

  constructor(driver?: DatabaseDriver) {
    if (driver) this.driver = driver;
  }

  private async ensureDriver(): Promise<DatabaseDriver> {
    if (!this.driver) {
      this.driver = await ExpoSqliteDriver.open("flock.db");
      await runMigrations(this.driver);
    }
    return this.driver;
  }

  private mapRow(r: Record<string, unknown>): Reminder {
    return {
      id: String(r.id),
      title: String(r.title),
      category: String(r.category) as ReminderCategory,
      dueAt: String(r.due_at),
      dueTime: r.due_time ? String(r.due_time) : null,
      frequency: String(r.frequency) as ReminderFrequency,
      customIntervalDays:
        r.custom_interval_days !== null && r.custom_interval_days !== undefined
          ? Number(r.custom_interval_days)
          : null,
      targetType: r.target_type ? (String(r.target_type) as ReminderTargetType) : null,
      targetId: r.target_id ? String(r.target_id) : null,
      notificationId: r.notification_id ? String(r.notification_id) : null,
      isCompleted: Number(r.is_completed) === 1,
      isCancelled: Number(r.is_cancelled ?? 0) === 1,
      completedAt: r.completed_at ? String(r.completed_at) : null,
      notes: r.notes ? String(r.notes) : null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      deletedAt: r.deleted_at ? String(r.deleted_at) : null,
    };
  }

  async listReminders(): Promise<Reminder[]> {
    const driver = await this.ensureDriver();
    const rows = await driver.getAllAsync<Record<string, unknown>>(
      "SELECT * FROM reminders WHERE deleted_at IS NULL AND id NOT LIKE 'demo-%' ORDER BY due_at ASC, created_at DESC"
    );
    return rows.map((r) => this.mapRow(r));
  }

  async createReminder(input: CreateReminderInput): Promise<Reminder> {
    const title = input.title.trim();
    if (!title) throw new ReminderValidationError("REMINDER_TITLE_REQUIRED");
    const dueAt = input.dueAt.trim();
    if (!dueAt) throw new ReminderValidationError("REMINDER_DATE_REQUIRED");

    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    const reminder: Reminder = {
      id: generateId("rem"),
      title,
      category: input.category,
      dueAt,
      dueTime: input.dueTime?.trim() || "09:00",
      frequency: input.frequency,
      customIntervalDays: input.customIntervalDays ?? null,
      targetType: input.targetType ?? null,
      targetId: input.targetId ?? null,
      notificationId: null,
      isCompleted: false,
      isCancelled: false,
      completedAt: null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    reminder.notificationId = await scheduleReminderNotification(reminder);

    await driver.runAsync(
      `INSERT INTO reminders
       (id, title, category, due_at, due_time, frequency, custom_interval_days, target_type, target_id, notification_id, is_completed, is_cancelled, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)`,
      [
        reminder.id,
        reminder.title,
        reminder.category,
        reminder.dueAt,
        reminder.dueTime ?? null,
        reminder.frequency,
        reminder.customIntervalDays ?? null,
        reminder.targetType ?? null,
        reminder.targetId ?? null,
        reminder.notificationId ?? null,
        reminder.notes ?? null,
        now,
        now,
      ]
    );
    return reminder;
  }

  async completeReminder(id: EntityId): Promise<Reminder | null> {
    const list = await this.listReminders();
    const current = list.find((r) => r.id === id);
    if (!current) return null;

    await cancelScheduledNotification(current.notificationId);
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    await driver.runAsync(
      "UPDATE reminders SET is_completed = 1, completed_at = ?, notification_id = NULL, updated_at = ? WHERE id = ?",
      [now, now, id]
    );

    const nextDue = computeNextDueDate(
      current.dueAt,
      current.frequency,
      current.customIntervalDays
    );
    if (nextDue) {
      return this.createReminder({
        title: current.title,
        category: current.category,
        dueAt: nextDue,
        dueTime: current.dueTime,
        frequency: current.frequency,
        customIntervalDays: current.customIntervalDays,
        targetType: current.targetType,
        targetId: current.targetId,
        notes: current.notes,
      });
    }
    return null;
  }

  async snoozeReminder(id: EntityId, days: number): Promise<Reminder> {
    const list = await this.listReminders();
    const current = list.find((r) => r.id === id);
    if (!current) throw new ReminderValidationError("NOT_FOUND");

    const d = new Date(`${current.dueAt}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + Math.max(1, days));
    const nextDueAt = d.toISOString().slice(0, 10);

    const updated: Reminder = {
      ...current,
      dueAt: nextDueAt,
      updatedAt: new Date().toISOString(),
    };
    updated.notificationId = await scheduleReminderNotification(updated);

    const driver = await this.ensureDriver();
    await driver.runAsync(
      "UPDATE reminders SET due_at = ?, notification_id = ?, updated_at = ? WHERE id = ?",
      [updated.dueAt, updated.notificationId ?? null, updated.updatedAt, id]
    );
    return updated;
  }

  async cancelReminder(id: EntityId): Promise<void> {
    const list = await this.listReminders();
    const current = list.find((r) => r.id === id);
    if (current?.notificationId) {
      await cancelScheduledNotification(current.notificationId);
    }
    const driver = await this.ensureDriver();
    const now = new Date().toISOString();
    await driver.runAsync(
      "UPDATE reminders SET is_cancelled = 1, notification_id = NULL, updated_at = ? WHERE id = ?",
      [now, id]
    );
  }

  async getNotificationPrefs(): Promise<NotificationCategoryPrefs> {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_PREFS };
    try {
      return { ...DEFAULT_NOTIFICATION_PREFS, ...(JSON.parse(raw) as Partial<NotificationCategoryPrefs>) };
    } catch {
      return { ...DEFAULT_NOTIFICATION_PREFS };
    }
  }

  async saveNotificationPrefs(prefs: NotificationCategoryPrefs): Promise<void> {
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  }
}

const WEB_REMINDERS_KEY = "flock:reminders:v7";

export class KeyValueReminderRepository implements ReminderRepository {
  private store: KeyValueStore;

  constructor(store: KeyValueStore = AsyncStorage) {
    this.store = store;
  }

  private async readAll(): Promise<Reminder[]> {
    const raw = await this.store.getItem(WEB_REMINDERS_KEY);
    if (!raw) return [];
    try {
      return JSON.parse(raw) as Reminder[];
    } catch {
      return [];
    }
  }

  private async writeAll(items: Reminder[]): Promise<void> {
    await this.store.setItem(WEB_REMINDERS_KEY, JSON.stringify(items));
  }

  async listReminders(): Promise<Reminder[]> {
    const all = await this.readAll();
    return all
      .filter((r) => !r.deletedAt)
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  }

  async createReminder(input: CreateReminderInput): Promise<Reminder> {
    const title = input.title.trim();
    if (!title) throw new ReminderValidationError("REMINDER_TITLE_REQUIRED");
    const dueAt = input.dueAt.trim();
    if (!dueAt) throw new ReminderValidationError("REMINDER_DATE_REQUIRED");

    const all = await this.readAll();
    const now = new Date().toISOString();
    const reminder: Reminder = {
      id: generateId("rem"),
      title,
      category: input.category,
      dueAt,
      dueTime: input.dueTime?.trim() || "09:00",
      frequency: input.frequency,
      customIntervalDays: input.customIntervalDays ?? null,
      targetType: input.targetType ?? null,
      targetId: input.targetId ?? null,
      notificationId: null,
      isCompleted: false,
      isCancelled: false,
      completedAt: null,
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    reminder.notificationId = await scheduleReminderNotification(reminder);
    all.push(reminder);
    await this.writeAll(all);
    return reminder;
  }

  async completeReminder(id: EntityId): Promise<Reminder | null> {
    const all = await this.readAll();
    const idx = all.findIndex((r) => r.id === id && !r.deletedAt);
    if (idx === -1) return null;

    const current = all[idx];
    await cancelScheduledNotification(current.notificationId);
    const now = new Date().toISOString();
    all[idx] = {
      ...current,
      isCompleted: true,
      completedAt: now,
      notificationId: null,
      updatedAt: now,
    };
    await this.writeAll(all);

    const nextDue = computeNextDueDate(
      current.dueAt,
      current.frequency,
      current.customIntervalDays
    );
    if (nextDue) {
      return this.createReminder({
        title: current.title,
        category: current.category,
        dueAt: nextDue,
        dueTime: current.dueTime,
        frequency: current.frequency,
        customIntervalDays: current.customIntervalDays,
        targetType: current.targetType,
        targetId: current.targetId,
        notes: current.notes,
      });
    }
    return null;
  }

  async snoozeReminder(id: EntityId, days: number): Promise<Reminder> {
    const all = await this.readAll();
    const idx = all.findIndex((r) => r.id === id && !r.deletedAt);
    if (idx === -1) throw new ReminderValidationError("NOT_FOUND");
    const current = all[idx];
    const d = new Date(`${current.dueAt}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + Math.max(1, days));
    const updated: Reminder = {
      ...current,
      dueAt: d.toISOString().slice(0, 10),
      updatedAt: new Date().toISOString(),
    };
    updated.notificationId = await scheduleReminderNotification(updated);
    all[idx] = updated;
    await this.writeAll(all);
    return updated;
  }

  async cancelReminder(id: EntityId): Promise<void> {
    const all = await this.readAll();
    const idx = all.findIndex((r) => r.id === id && !r.deletedAt);
    if (idx === -1) return;
    await cancelScheduledNotification(all[idx].notificationId);
    all[idx] = {
      ...all[idx],
      isCancelled: true,
      notificationId: null,
      updatedAt: new Date().toISOString(),
    };
    await this.writeAll(all);
  }

  async getNotificationPrefs(): Promise<NotificationCategoryPrefs> {
    const raw = await this.store.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_PREFS };
    try {
      return { ...DEFAULT_NOTIFICATION_PREFS, ...(JSON.parse(raw) as Partial<NotificationCategoryPrefs>) };
    } catch {
      return { ...DEFAULT_NOTIFICATION_PREFS };
    }
  }

  async saveNotificationPrefs(prefs: NotificationCategoryPrefs): Promise<void> {
    await this.store.setItem(PREFS_KEY, JSON.stringify(prefs));
  }
}

export const reminderRepository: ReminderRepository =
  createRuntimeBackendProxy<ReminderRepository>(
    () => new KeyValueReminderRepository(),
    () => new SqliteReminderRepository()
  );
