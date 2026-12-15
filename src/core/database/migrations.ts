import type { DatabaseDriver } from "./driver";

export interface DatabaseMigration {
  version: number;
  name: string;
  up: string[];
}

export const LATEST_SCHEMA_VERSION = 11;

export const MIGRATIONS: DatabaseMigration[] = [
  {
    version: 1,
    name: "initial_flock_schema",
    up: [
      `PRAGMA foreign_keys = ON;`,
      `CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS coops (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        capacity INTEGER NOT NULL DEFAULT 0,
        location_note TEXT,
        management_mode TEXT NOT NULL DEFAULT 'hybrid',
        is_active INTEGER NOT NULL DEFAULT 1,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS flock_groups (
        id TEXT PRIMARY KEY NOT NULL,
        coop_id TEXT NOT NULL REFERENCES coops(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        breed TEXT NOT NULL,
        bird_count INTEGER NOT NULL DEFAULT 0,
        purpose TEXT NOT NULL DEFAULT 'laying',
        acquired_at TEXT NOT NULL,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS hens (
        id TEXT PRIMARY KEY NOT NULL,
        coop_id TEXT NOT NULL REFERENCES coops(id) ON DELETE CASCADE,
        group_id TEXT REFERENCES flock_groups(id) ON DELETE SET NULL,
        name TEXT NOT NULL,
        ring_code TEXT,
        breed TEXT NOT NULL,
        sex TEXT NOT NULL DEFAULT 'female',
        hatch_date TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS egg_collections (
        id TEXT PRIMARY KEY NOT NULL,
        coop_id TEXT REFERENCES coops(id) ON DELETE SET NULL,
        group_id TEXT REFERENCES flock_groups(id) ON DELETE SET NULL,
        hen_id TEXT REFERENCES hens(id) ON DELETE SET NULL,
        collected_at TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 0,
        broken_count INTEGER NOT NULL DEFAULT 0,
        dirty_count INTEGER NOT NULL DEFAULT 0,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS health_records (
        id TEXT PRIMARY KEY NOT NULL,
        target_type TEXT NOT NULL,
        target_id TEXT NOT NULL,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        medication TEXT,
        dosage TEXT,
        withdrawal_days INTEGER,
        status TEXT NOT NULL DEFAULT 'active',
        recorded_at TEXT NOT NULL,
        next_due_at TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS feed_supplies (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        quantity REAL NOT NULL DEFAULT 0,
        unit TEXT NOT NULL DEFAULT 'kg',
        low_stock_threshold REAL NOT NULL DEFAULT 0,
        cost_per_unit_cents INTEGER NOT NULL DEFAULT 0,
        last_restocked_at TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS feed_consumption_logs (
        id TEXT PRIMARY KEY NOT NULL,
        supply_id TEXT NOT NULL REFERENCES feed_supplies(id) ON DELETE CASCADE,
        coop_id TEXT REFERENCES coops(id) ON DELETE SET NULL,
        group_id TEXT REFERENCES flock_groups(id) ON DELETE SET NULL,
        quantity_used REAL NOT NULL DEFAULT 0,
        logged_at TEXT NOT NULL,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS buyers (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        address_note TEXT,
        preferred_pack_size INTEGER,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY NOT NULL,
        buyer_id TEXT NOT NULL REFERENCES buyers(id) ON DELETE CASCADE,
        order_date TEXT NOT NULL,
        due_date TEXT,
        egg_quantity INTEGER NOT NULL DEFAULT 0,
        agreed_total_cents INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending',
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS sales (
        id TEXT PRIMARY KEY NOT NULL,
        buyer_id TEXT REFERENCES buyers(id) ON DELETE SET NULL,
        order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
        sold_at TEXT NOT NULL,
        egg_quantity INTEGER NOT NULL DEFAULT 0,
        unit_pack_size INTEGER NOT NULL DEFAULT 12,
        unit_pack_price_cents INTEGER NOT NULL DEFAULT 250,
        total_cents INTEGER NOT NULL DEFAULT 0,
        paid_cents INTEGER NOT NULL DEFAULT 0,
        payment_status TEXT NOT NULL DEFAULT 'pending',
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS expenses (
        id TEXT PRIMARY KEY NOT NULL,
        category TEXT NOT NULL,
        title TEXT NOT NULL,
        amount_cents INTEGER NOT NULL DEFAULT 0,
        incurred_at TEXT NOT NULL,
        supplier TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY NOT NULL,
        buyer_id TEXT REFERENCES buyers(id) ON DELETE SET NULL,
        sale_id TEXT REFERENCES sales(id) ON DELETE SET NULL,
        order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
        amount_cents INTEGER NOT NULL DEFAULT 0,
        paid_at TEXT NOT NULL,
        method TEXT NOT NULL DEFAULT 'cash',
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS reminders (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        due_at TEXT NOT NULL,
        frequency TEXT NOT NULL DEFAULT 'once',
        is_completed INTEGER NOT NULL DEFAULT 0,
        completed_at TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE INDEX IF NOT EXISTS idx_egg_collections_date ON egg_collections(collected_at);`,
      `CREATE INDEX IF NOT EXISTS idx_sales_sold_at ON sales(sold_at);`,
      `CREATE INDEX IF NOT EXISTS idx_expenses_incurred_at ON expenses(incurred_at);`,
      `CREATE INDEX IF NOT EXISTS idx_reminders_due_at ON reminders(due_at);`,
    ],
  },
  {
    version: 2,
    name: "coops_hens_history",
    up: [
      `ALTER TABLE hens ADD COLUMN photo_uri TEXT;`,
      `ALTER TABLE hens ADD COLUMN approx_age_months INTEGER;`,
      `ALTER TABLE hens ADD COLUMN acquired_at TEXT;`,
      `CREATE TABLE IF NOT EXISTS flock_history (
        id TEXT PRIMARY KEY NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        coop_id TEXT,
        event_type TEXT NOT NULL,
        quantity_delta INTEGER,
        reason TEXT,
        summary TEXT NOT NULL,
        created_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_flock_history_entity ON flock_history(entity_type, entity_id);`,
      `CREATE INDEX IF NOT EXISTS idx_flock_history_coop ON flock_history(coop_id, created_at);`,
    ],
  },
  {
    version: 3,
    name: "egg_production_and_inventory",
    up: [
      `ALTER TABLE egg_collections ADD COLUMN collected_time TEXT;`,
      `CREATE TABLE IF NOT EXISTS egg_inventory_movements (
        id TEXT PRIMARY KEY NOT NULL,
        movement_type TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 0,
        occurred_at TEXT NOT NULL,
        reference_type TEXT NOT NULL DEFAULT 'manual',
        reference_id TEXT,
        notes TEXT,
        created_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_egg_movements_date ON egg_inventory_movements(occurred_at);`,
      `CREATE INDEX IF NOT EXISTS idx_egg_movements_ref ON egg_inventory_movements(reference_type, reference_id);`,
    ],
  },
  {
    version: 4,
    name: "health_treatments_and_medicine_kit",
    up: [
      `ALTER TABLE health_records ADD COLUMN severity TEXT NOT NULL DEFAULT 'medium';`,
      `ALTER TABLE health_records ADD COLUMN symptoms TEXT;`,
      `ALTER TABLE health_records ADD COLUMN start_date TEXT;`,
      `ALTER TABLE health_records ADD COLUMN end_date TEXT;`,
      `CREATE TABLE IF NOT EXISTS medicine_kit_items (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        quantity REAL NOT NULL DEFAULT 0,
        unit TEXT NOT NULL DEFAULT 'unit',
        low_stock_threshold REAL NOT NULL DEFAULT 0,
        expires_at TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS medicine_kit_usage (
        id TEXT PRIMARY KEY NOT NULL,
        item_id TEXT NOT NULL REFERENCES medicine_kit_items(id) ON DELETE CASCADE,
        quantity_used REAL NOT NULL DEFAULT 0,
        used_at TEXT NOT NULL,
        health_record_id TEXT REFERENCES health_records(id) ON DELETE SET NULL,
        notes TEXT,
        created_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_health_records_target ON health_records(target_type, target_id);`,
      `CREATE INDEX IF NOT EXISTS idx_health_records_status ON health_records(status, next_due_at);`,
      `CREATE INDEX IF NOT EXISTS idx_medicine_usage_item ON medicine_kit_usage(item_id, used_at);`,
    ],
  },
  {
    version: 5,
    name: "feed_water_care_and_expenses_link",
    up: [
      `ALTER TABLE feed_consumption_logs ADD COLUMN hen_id TEXT REFERENCES hens(id) ON DELETE SET NULL;`,
      `ALTER TABLE feed_consumption_logs ADD COLUMN estimated_cost_cents INTEGER NOT NULL DEFAULT 0;`,
      `ALTER TABLE expenses ADD COLUMN source_movement_id TEXT;`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_expenses_source_movement ON expenses(source_movement_id) WHERE source_movement_id IS NOT NULL;`,
      `CREATE TABLE IF NOT EXISTS feed_inventory_movements (
        id TEXT PRIMARY KEY NOT NULL,
        supply_id TEXT NOT NULL REFERENCES feed_supplies(id) ON DELETE CASCADE,
        movement_type TEXT NOT NULL,
        quantity_delta REAL NOT NULL DEFAULT 0,
        total_cost_cents INTEGER NOT NULL DEFAULT 0,
        supplier TEXT,
        occurred_at TEXT NOT NULL,
        notes TEXT,
        created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS water_care_logs (
        id TEXT PRIMARY KEY NOT NULL,
        coop_id TEXT REFERENCES coops(id) ON DELETE SET NULL,
        care_type TEXT NOT NULL,
        logged_at TEXT NOT NULL,
        logged_time TEXT,
        notes TEXT,
        created_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_feed_movements_supply ON feed_inventory_movements(supply_id, occurred_at);`,
      `CREATE INDEX IF NOT EXISTS idx_water_care_date ON water_care_logs(logged_at);`,
    ],
  },
  {
    version: 6,
    name: "economy_sales_orders_debts_and_expenses",
    up: [
      `ALTER TABLE expenses ADD COLUMN coop_id TEXT REFERENCES coops(id) ON DELETE SET NULL;`,
      `ALTER TABLE expenses ADD COLUMN custom_category TEXT;`,
      `ALTER TABLE sales ADD COLUMN is_cancelled INTEGER NOT NULL DEFAULT 0;`,
      `ALTER TABLE orders ADD COLUMN buyer_name_note TEXT;`,
      `CREATE INDEX IF NOT EXISTS idx_payments_sale ON payments(sale_id);`,
      `CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status, due_date);`,
    ],
  },
  {
    version: 7,
    name: "reminders_and_notifications",
    up: [
      `ALTER TABLE reminders ADD COLUMN due_time TEXT;`,
      `ALTER TABLE reminders ADD COLUMN custom_interval_days INTEGER;`,
      `ALTER TABLE reminders ADD COLUMN target_type TEXT;`,
      `ALTER TABLE reminders ADD COLUMN target_id TEXT;`,
      `ALTER TABLE reminders ADD COLUMN notification_id TEXT;`,
      `ALTER TABLE reminders ADD COLUMN is_cancelled INTEGER NOT NULL DEFAULT 0;`,
    ],
  },
  {
    version: 8,
    name: "regular_buyers_and_delivery_planning",
    up: [
      `ALTER TABLE buyers ADD COLUMN is_regular INTEGER NOT NULL DEFAULT 0;`,
      `ALTER TABLE buyers ADD COLUMN customer_status TEXT NOT NULL DEFAULT 'active';`,
      `ALTER TABLE buyers ADD COLUMN need_state TEXT NOT NULL DEFAULT 'needs';`,
      `ALTER TABLE buyers ADD COLUMN usual_quantity REAL;`,
      `ALTER TABLE buyers ADD COLUMN quantity_unit TEXT NOT NULL DEFAULT 'dozen';`,
      `ALTER TABLE buyers ADD COLUMN custom_unit_size INTEGER;`,
      `ALTER TABLE buyers ADD COLUMN usual_egg_count INTEGER;`,
      `ALTER TABLE buyers ADD COLUMN recurrence_frequency TEXT;`,
      `ALTER TABLE buyers ADD COLUMN custom_interval_days INTEGER;`,
      `ALTER TABLE buyers ADD COLUMN preferred_day_of_week INTEGER;`,
      `ALTER TABLE buyers ADD COLUMN agreed_pack_size INTEGER;`,
      `ALTER TABLE buyers ADD COLUMN agreed_pack_price_cents INTEGER;`,
      `ALTER TABLE buyers ADD COLUMN next_delivery_date TEXT;`,
      `ALTER TABLE buyers ADD COLUMN last_purchase_at TEXT;`,
      `ALTER TABLE buyers ADD COLUMN registered_at TEXT;`,
      `ALTER TABLE sales ADD COLUMN delivery_plan_id TEXT;`,
      `ALTER TABLE sales ADD COLUMN is_recurring_delivery INTEGER NOT NULL DEFAULT 0;`,
      `CREATE TABLE IF NOT EXISTS delivery_plans (
        id TEXT PRIMARY KEY NOT NULL,
        buyer_id TEXT NOT NULL REFERENCES buyers(id) ON DELETE CASCADE,
        scheduled_date TEXT NOT NULL,
        planned_eggs INTEGER NOT NULL DEFAULT 0,
        prep_status TEXT NOT NULL DEFAULT 'pending',
        sale_id TEXT REFERENCES sales(id) ON DELETE SET NULL,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_delivery_plans_buyer_date ON delivery_plans(buyer_id, scheduled_date) WHERE deleted_at IS NULL;`,
      `CREATE INDEX IF NOT EXISTS idx_delivery_plans_date ON delivery_plans(scheduled_date);`,
      `CREATE TABLE IF NOT EXISTS buyer_history_events (
        id TEXT PRIMARY KEY NOT NULL,
        buyer_id TEXT NOT NULL REFERENCES buyers(id) ON DELETE CASCADE,
        event_type TEXT NOT NULL,
        previous_value TEXT,
        new_value TEXT,
        egg_quantity INTEGER,
        amount_cents INTEGER,
        sale_id TEXT,
        payment_id TEXT,
        notes TEXT,
        occurred_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_buyer_history_buyer_date ON buyer_history_events(buyer_id, occurred_at);`,
    ],
  },
  {
    version: 9,
    name: "quick_orders_and_delivery_link",
    up: [
      `ALTER TABLE orders ADD COLUMN due_time TEXT;`,
      `ALTER TABLE orders ADD COLUMN delivered_egg_quantity INTEGER;`,
      `ALTER TABLE orders ADD COLUMN delivered_at TEXT;`,
      `ALTER TABLE orders ADD COLUMN sale_id TEXT;`,
      `ALTER TABLE buyers ADD COLUMN default_payment_method TEXT;`,
      `CREATE INDEX IF NOT EXISTS idx_orders_sale ON orders(sale_id);`,
    ],
  },
  {
    version: 10,
    name: "egg_collection_entry_kind_and_date_index",
    up: [
      `ALTER TABLE egg_collections ADD COLUMN entry_kind TEXT NOT NULL DEFAULT 'collection';`,
      `CREATE INDEX IF NOT EXISTS idx_egg_collections_date_active ON egg_collections(collected_at, deleted_at);`,
    ],
  },
  {
    version: 11,
    name: "group_age_and_egg_movement_source",
    up: [
      `ALTER TABLE flock_groups ADD COLUMN approx_age_months INTEGER;`,
      `ALTER TABLE flock_groups ADD COLUMN hatch_date TEXT;`,
      `ALTER TABLE egg_inventory_movements ADD COLUMN coop_id TEXT;`,
      `ALTER TABLE egg_inventory_movements ADD COLUMN group_id TEXT;`,
      `ALTER TABLE egg_inventory_movements ADD COLUMN updated_at TEXT;`,
    ],
  },
];

interface UserVersionRow {
  user_version: number;
}

export async function runMigrations(driver: DatabaseDriver): Promise<number> {
  const row = await driver.getFirstAsync<UserVersionRow>("PRAGMA user_version;");
  let currentVersion = row?.user_version ?? 0;

  const pending = MIGRATIONS.filter((m) => m.version > currentVersion).sort(
    (a, b) => a.version - b.version
  );

  for (const migration of pending) {
    await driver.withTransactionAsync(async () => {
      for (const statement of migration.up) {
        await driver.execAsync(statement);
      }
      await driver.execAsync(`PRAGMA user_version = ${migration.version};`);
    });
    currentVersion = migration.version;
  }

  return currentVersion;
}
