import { CapacitorSQLite, SQLiteConnection, type SQLiteDBConnection } from "@capacitor-community/sqlite";
import { Capacitor } from "@capacitor/core";
import type { DatabaseDriver, SqlBindValue, SqlRunResult } from "./driver";

export interface SqliteConnectionLike {
  checkConnectionsConsistency?(): Promise<{ result?: boolean }>;
  isConnection(database: string, readonly: boolean): Promise<{ result?: boolean }>;
  retrieveConnection(database: string, readonly: boolean): Promise<SqliteDbConnectionLike>;
  createConnection(
    database: string,
    encrypted: boolean,
    mode: string,
    version: number,
    readonly: boolean
  ): Promise<SqliteDbConnectionLike>;
}

export interface SqliteDbConnectionLike {
  isDBOpen(): Promise<{ result?: boolean }>;
  open(): Promise<void>;
  close(): Promise<void>;
  beginTransaction(): Promise<unknown>;
  commitTransaction(): Promise<unknown>;
  rollbackTransaction(): Promise<unknown>;
  execute(statements: string, transaction?: boolean): Promise<{ changes?: { changes?: number } }>;
  query(statement: string, values?: unknown[]): Promise<{ values?: unknown[] }>;
  run(
    statement: string,
    values?: unknown[],
    transaction?: boolean
  ): Promise<{ changes?: { changes?: number; lastId?: number } }>;
}

function normalizeDbName(databaseName: string): string {
  const trimmed = databaseName.trim() || "flock";
  return trimmed.endsWith(".db") ? trimmed.slice(0, -3) : trimmed;
}

function sanitizeBindParams(params: SqlBindValue[] = []): (string | number | null)[] {
  return params.map((v) => {
    if (v === undefined || v === null) return null;
    if (typeof v === "boolean") return v ? 1 : 0;
    return v;
  });
}

function shouldRunOutsideAutoTransaction(sql: string): boolean {
  const trimmed = sql.trim();
  return /^PRAGMA\b/i.test(trimmed);
}

const sharedDriverPromises = new Map<string, Promise<CapacitorSqliteDriver>>();

export class CapacitorSqliteDriver implements DatabaseDriver {
  private readonly connection: SqliteDbConnectionLike;
  private topLevelQueue: Promise<void> = Promise.resolve();
  private txQueue: Promise<void> = Promise.resolve();
  private txDepth = 0;

  constructor(connection: SqliteDbConnectionLike) {
    this.connection = connection;
  }

  static async open(
    databaseName = "flock.db",
    options?: {
      sqliteConnection?: SqliteConnectionLike;
      isNative?: () => boolean;
    }
  ): Promise<CapacitorSqliteDriver> {
    const dbKey = normalizeDbName(databaseName);
    const hasCustomOptions = Boolean(options?.sqliteConnection || options?.isNative);

    if (!hasCustomOptions) {
      const existing = sharedDriverPromises.get(dbKey);
      if (existing) {
        return existing;
      }
    }

    const openTask = (async () => {
      const isNative = options?.isNative ? options.isNative() : Capacitor.isNativePlatform();
      if (!isNative && !options?.sqliteConnection) {
        throw new Error(
          "CapacitorSqliteDriver requires a native Capacitor runtime (Android) or an injected SQLite connection."
        );
      }

      const sqlite: SqliteConnectionLike =
        options?.sqliteConnection ??
        (new SQLiteConnection(CapacitorSQLite) as unknown as SqliteConnectionLike);

      try {
        await sqlite.checkConnectionsConsistency?.();
      } catch {
        // Ignore consistency check errors when initializing first connection
      }

      let dbConn: SqliteDbConnectionLike;
      const connCheck = await sqlite.isConnection(dbKey, false);
      if (connCheck?.result) {
        dbConn = await sqlite.retrieveConnection(dbKey, false);
      } else {
        dbConn = await sqlite.createConnection(dbKey, false, "no-encryption", 1, false);
      }

      const openCheck = await dbConn.isDBOpen();
      if (!openCheck?.result) {
        await dbConn.open();
      }

      // Enforce SQLite foreign key constraints on every opened connection
      await dbConn.execute("PRAGMA foreign_keys = ON;", false);
      return new CapacitorSqliteDriver(dbConn);
    })();

    if (!hasCustomOptions) {
      sharedDriverPromises.set(dbKey, openTask);
      openTask.catch(() => {
        if (sharedDriverPromises.get(dbKey) === openTask) {
          sharedDriverPromises.delete(dbKey);
        }
      });
    }

    return openTask;
  }

  private enqueueTopLevel<T>(task: () => Promise<T>): Promise<T> {
    const run = this.topLevelQueue.then(task, task);
    this.topLevelQueue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  private enqueueTxOp<T>(task: () => Promise<T>): Promise<T> {
    const run = this.txQueue.then(task, task);
    this.txQueue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  private executeScoped<T>(task: () => Promise<T>): Promise<T> {
    if (this.txDepth > 0) {
      return this.enqueueTxOp(task);
    }
    return this.enqueueTopLevel(task);
  }

  async execAsync(sql: string): Promise<void> {
    const trimmed = sql.trim();
    if (!trimmed) return;
    await this.executeScoped(async () => {
      const useAutoTxn = this.txDepth === 0 && !shouldRunOutsideAutoTransaction(trimmed);
      await this.connection.execute(trimmed, useAutoTxn);
    });
  }

  async runAsync(sql: string, params: SqlBindValue[] = []): Promise<SqlRunResult> {
    const trimmed = sql.trim();
    if (!trimmed) return { changes: 0, lastInsertRowId: 0 };
    const cleanParams = sanitizeBindParams(params);
    return this.executeScoped(async () => {
      const useAutoTxn = this.txDepth === 0 && !shouldRunOutsideAutoTransaction(trimmed);
      const res = await this.connection.run(trimmed, cleanParams, useAutoTxn);
      return {
        changes: Number(res?.changes?.changes ?? 0),
        lastInsertRowId: Number(res?.changes?.lastId ?? 0),
      };
    });
  }

  async getAllAsync<T>(sql: string, params: SqlBindValue[] = []): Promise<T[]> {
    const trimmed = sql.trim();
    if (!trimmed) return [];
    const cleanParams = sanitizeBindParams(params);
    return this.executeScoped(async () => {
      const res = await this.connection.query(trimmed, cleanParams);
      return (Array.isArray(res?.values) ? res.values : []) as T[];
    });
  }

  async getFirstAsync<T>(sql: string, params: SqlBindValue[] = []): Promise<T | null> {
    const rows = await this.getAllAsync<T>(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    if (this.txDepth > 0) {
      // Nested transaction inside active top-level transaction: use SQLite SAVEPOINT
      const spName = `flock_sp_${this.txDepth}`;
      await this.enqueueTxOp(async () => {
        await this.connection.execute(`SAVEPOINT ${spName};`, false);
      });
      this.txDepth += 1;
      try {
        await task();
        await this.enqueueTxOp(async () => {
          await this.connection.execute(`RELEASE SAVEPOINT ${spName};`, false);
        });
      } catch (err) {
        await this.enqueueTxOp(async () => {
          await this.connection.execute(`ROLLBACK TO SAVEPOINT ${spName};`, false);
          await this.connection.execute(`RELEASE SAVEPOINT ${spName};`, false);
        }).catch(() => {});
        throw err;
      } finally {
        this.txDepth -= 1;
      }
      return;
    }

    await this.enqueueTopLevel(async () => {
      await this.connection.beginTransaction();
      this.txDepth = 1;
      this.txQueue = Promise.resolve();
      try {
        await task();
        await this.enqueueTxOp(async () => {
          await this.connection.commitTransaction();
        });
      } catch (err) {
        await this.enqueueTxOp(async () => {
          await this.connection.rollbackTransaction();
        }).catch(() => {});
        throw err;
      } finally {
        this.txDepth = 0;
      }
    });
  }
}

export const ExpoSqliteDriver = CapacitorSqliteDriver;

export function resetSharedSqliteDriversForTests(): void {
  sharedDriverPromises.clear();
}

export type { SQLiteDBConnection };
