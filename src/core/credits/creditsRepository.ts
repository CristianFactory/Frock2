import { COLLECTION_CONFIG } from "../collection/collectionConfig";
import type { KeyValueStore } from "../database/flockRepository";
import { AsyncStorage } from "../platform/webStorage";

export const CREDITS_STORAGE_KEY = "flock:credits:v1";

export type CreditTransactionReason =
  | "welcome_bonus"
  | "breed_unlock"
  | "rewarded_ad"
  | "backup_restore"
  | "adjustment";

export interface CreditTransaction {
  id: string;
  delta: number;
  creditsAdded?: number;
  creditsDeducted?: number;
  balanceAfter: number;
  reason: CreditTransactionReason;
  referenceId?: string | null;
  createdAt: string;
}

export interface CreditsState {
  version: 1;
  initialized: boolean;
  balance: number;
  transactions: CreditTransaction[];
}

export class InsufficientCreditsError extends Error {
  public readonly code = "INSUFFICIENT_CREDITS" as const;
  public readonly required: number;
  public readonly available: number;

  constructor(required: number, available: number) {
    super(`Insufficient credits: required ${required}, available ${available}`);
    this.required = required;
    this.available = available;
  }
}

export class InvalidCreditAmountError extends Error {
  public readonly code = "INVALID_CREDIT_AMOUNT" as const;

  constructor(amount: number) {
    super(`Invalid credit amount: ${amount}`);
  }
}

function makeTxId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function createInitialState(initialBalance = COLLECTION_CONFIG.initialCredits): CreditsState {
  const safeInitial = Math.max(0, Math.floor(initialBalance));
  const now = new Date().toISOString();
  return {
    version: 1,
    initialized: true,
    balance: safeInitial,
    transactions:
      safeInitial > 0
        ? [
            {
              id: makeTxId("cred_init"),
              delta: safeInitial,
              creditsAdded: safeInitial,
              creditsDeducted: 0,
              balanceAfter: safeInitial,
              reason: "welcome_bonus",
              referenceId: "initial_welcome",
              createdAt: now,
            },
          ]
        : [],
  };
}

export class CreditsRepository {
  private store: KeyValueStore;
  private storageKey: string;
  private listeners = new Set<(state: CreditsState) => void>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(store: KeyValueStore = AsyncStorage, storageKey = CREDITS_STORAGE_KEY) {
    this.store = store;
    this.storageKey = storageKey;
  }

  private runSerialized<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.queue.then(fn, fn);
    this.queue = next.catch(() => undefined);
    return next;
  }

  subscribe(listener: (state: CreditsState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(state: CreditsState): void {
    for (const listener of this.listeners) {
      listener(state);
    }
  }

  private async readOrInitState(): Promise<CreditsState> {
    const raw = await this.store.getItem(this.storageKey);
    if (!raw) {
      const initial = createInitialState();
      await this.store.setItem(this.storageKey, JSON.stringify(initial));
      return initial;
    }
    try {
      const parsed = JSON.parse(raw) as Partial<CreditsState>;
      const balance =
        typeof parsed.balance === "number" && Number.isFinite(parsed.balance)
          ? Math.max(0, Math.floor(parsed.balance))
          : 0;
      const rawTxs = Array.isArray(parsed.transactions) ? parsed.transactions : [];
      const transactions: CreditTransaction[] = rawTxs
        .filter((tx): tx is CreditTransaction => Boolean(tx && typeof tx.delta === "number"))
        .map((tx) => ({
          ...tx,
          creditsAdded:
            typeof tx.creditsAdded === "number" ? tx.creditsAdded : tx.delta > 0 ? tx.delta : 0,
          creditsDeducted:
            typeof tx.creditsDeducted === "number"
              ? tx.creditsDeducted
              : tx.delta < 0
                ? Math.abs(tx.delta)
                : 0,
        }));
      return {
        version: 1,
        initialized: true,
        balance,
        transactions,
      };
    } catch {
      const initial = createInitialState();
      await this.store.setItem(this.storageKey, JSON.stringify(initial));
      return initial;
    }
  }

  private async writeState(state: CreditsState): Promise<CreditsState> {
    const safeState: CreditsState = {
      version: 1,
      initialized: true,
      balance: Math.max(0, Math.floor(state.balance)),
      transactions: state.transactions.slice(-1500),
    };
    await this.store.setItem(this.storageKey, JSON.stringify(safeState));
    this.notify(safeState);
    return safeState;
  }

  async getState(): Promise<CreditsState> {
    return this.runSerialized(() => this.readOrInitState());
  }

  async getBalance(): Promise<number> {
    const state = await this.getState();
    return state.balance;
  }

  async getTransactions(): Promise<CreditTransaction[]> {
    const state = await this.getState();
    return [...state.transactions].reverse();
  }

  async spendCredits(
    amount: number,
    reason: CreditTransactionReason,
    referenceId?: string | null
  ): Promise<{ state: CreditsState; spent: boolean; transaction: CreditTransaction | null }> {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new InvalidCreditAmountError(amount);
    }

    return this.runSerialized(async () => {
      const current = await this.readOrInitState();

      if (referenceId) {
        const existingTx = current.transactions.find(
          (tx) => tx.reason === reason && tx.referenceId === referenceId && tx.delta < 0
        );
        if (existingTx) {
          return { state: current, spent: false, transaction: existingTx };
        }
      }

      if (current.balance < amount) {
        throw new InsufficientCreditsError(amount, current.balance);
      }

      const nextBalance = current.balance - amount;
      const tx: CreditTransaction = {
        id: makeTxId("cred_sp"),
        delta: -amount,
        creditsAdded: 0,
        creditsDeducted: amount,
        balanceAfter: nextBalance,
        reason,
        referenceId: referenceId ?? null,
        createdAt: new Date().toISOString(),
      };

      const saved = await this.writeState({
        ...current,
        balance: nextBalance,
        transactions: [...current.transactions, tx],
      });
      return { state: saved, spent: true, transaction: tx };
    });
  }

  async grantCredits(
    amount: number,
    reason: CreditTransactionReason,
    claimId?: string | null
  ): Promise<{ state: CreditsState; granted: boolean; transaction: CreditTransaction | null }> {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new InvalidCreditAmountError(amount);
    }

    return this.runSerialized(async () => {
      const current = await this.readOrInitState();

      if (claimId) {
        const existingTx = current.transactions.find(
          (tx) => tx.reason === reason && tx.referenceId === claimId && tx.delta > 0
        );
        if (existingTx) {
          return { state: current, granted: false, transaction: existingTx };
        }
      }

      const nextBalance = current.balance + amount;
      const tx: CreditTransaction = {
        id: makeTxId("cred_gr"),
        delta: amount,
        creditsAdded: amount,
        creditsDeducted: 0,
        balanceAfter: nextBalance,
        reason,
        referenceId: claimId ?? null,
        createdAt: new Date().toISOString(),
      };

      const saved = await this.writeState({
        ...current,
        balance: nextBalance,
        transactions: [...current.transactions, tx],
      });
      return { state: saved, granted: true, transaction: tx };
    });
  }

  async seedBalanceForTests(balance: number): Promise<CreditsState> {
    const safeBalance = Math.max(0, Math.floor(balance));
    return this.runSerialized(() =>
      this.writeState({
        version: 1,
        initialized: true,
        balance: safeBalance,
        transactions:
          safeBalance > 0
            ? [
                {
                  id: makeTxId("cred_seed"),
                  delta: safeBalance,
                  creditsAdded: safeBalance,
                  creditsDeducted: 0,
                  balanceAfter: safeBalance,
                  reason: "adjustment",
                  referenceId: "test_seed",
                  createdAt: new Date().toISOString(),
                },
              ]
            : [],
      })
    );
  }

  async restoreState(incoming: CreditsState): Promise<CreditsState> {
    return this.runSerialized(() =>
      this.writeState({
        version: 1,
        initialized: true,
        balance: Math.max(0, Math.floor(incoming.balance ?? 0)),
        transactions: Array.isArray(incoming.transactions) ? incoming.transactions : [],
      })
    );
  }
}

export const creditsRepository = new CreditsRepository();
