import type { DatabaseDriver, SqlBindValue, SqlRunResult } from "./driver";

export class ExpoSqliteDriver implements DatabaseDriver {
  static async open(_databaseName = "flock.db"): Promise<ExpoSqliteDriver> {
    return new ExpoSqliteDriver();
  }
  async execAsync(_sql: string): Promise<void> {}
  async runAsync(_sql: string, _params: SqlBindValue[] = []): Promise<SqlRunResult> {
    return { changes: 0, lastInsertRowId: 0 };
  }
  async getAllAsync<T>(_sql: string, _params: SqlBindValue[] = []): Promise<T[]> {
    return [];
  }
  async getFirstAsync<T>(_sql: string, _params: SqlBindValue[] = []): Promise<T | null> {
    return null;
  }
  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    await task();
  }
}
