import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";

export const NATIVE_PREFS_MIGRATION_KEY = "flock:native_pref_migration_v1";

export const KNOWN_FLOCK_STORAGE_KEYS = [
  "flock:app_settings:v1",
  "flock:entities:v2",
  "flock:eggs:v3",
  "flock:health:v4",
  "flock:feed:v5",
  "flock:economy:v6",
  "flock:chicken_collection:v1",
  "flock:credits:v1",
  "flock:last_backup_meta:v1",
  "flock:auto_safety_backup:v1",
  "flock:dashboard_shortcuts:v1",
  "flock:weather_state:v1",
] as const;

export interface PreferencesLike {
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
  remove(options: { key: string }): Promise<void>;
  keys?(): Promise<{ keys: string[] }>;
}

export interface SyncStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  length?: number;
  key?(index: number): string | null;
}

export function isNativePlatformRuntime(): boolean {
  try {
    return typeof window !== "undefined" && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isNativeAndroidRuntime(): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      Capacitor.isNativePlatform() &&
      Capacitor.getPlatform() === "android"
    );
  } catch {
    return false;
  }
}

function getBrowserLocalStorage(): SyncStorageLike | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // ignore storage access issues
  }
  return null;
}

function collectCandidateKeys(local: SyncStorageLike | null): string[] {
  const keys = new Set<string>(KNOWN_FLOCK_STORAGE_KEYS);
  if (local && typeof local.length === "number" && typeof local.key === "function") {
    for (let i = 0; i < local.length; i++) {
      const k = local.key(i);
      if (k && k.startsWith("flock:")) {
        keys.add(k);
      }
    }
  }
  return Array.from(keys);
}

/**
 * Safely and idempotently migrates any pre-existing WebView localStorage OILOAK data
 * into native Android SharedPreferences (@capacitor/preferences):
 * - Runs once (guarded by NATIVE_PREFS_MIGRATION_KEY).
 * - Never overwrites existing native values.
 * - Verifies each write by reading it back before marking migration complete.
 * - Keeps localStorage intact as a fallback so zero data can be lost on failure.
 */
export async function migrateLocalStorageToPreferences(
  prefs: PreferencesLike,
  local: SyncStorageLike | null
): Promise<{ migratedCount: number; skippedAlreadyDone: boolean }> {
  try {
    const flag = await prefs.get({ key: NATIVE_PREFS_MIGRATION_KEY });
    if (flag.value === "1") {
      return { migratedCount: 0, skippedAlreadyDone: true };
    }
  } catch {
    return { migratedCount: 0, skippedAlreadyDone: false };
  }

  if (!local) {
    try {
      await prefs.set({ key: NATIVE_PREFS_MIGRATION_KEY, value: "1" });
    } catch {
      // ignore
    }
    return { migratedCount: 0, skippedAlreadyDone: false };
  }

  let migratedCount = 0;
  const candidateKeys = collectCandidateKeys(local);

  for (const key of candidateKeys) {
    if (key === NATIVE_PREFS_MIGRATION_KEY) continue;
    try {
      const existingNative = await prefs.get({ key });
      if (existingNative.value !== null && existingNative.value !== undefined) {
        continue;
      }
      const webVal = local.getItem(key);
      if (webVal === null || webVal === undefined) {
        continue;
      }
      await prefs.set({ key, value: webVal });
      const verified = await prefs.get({ key });
      if (verified.value !== webVal) {
        // Abort marking complete if verification failed; leave all data untouched
        return { migratedCount, skippedAlreadyDone: false };
      }
      migratedCount += 1;
    } catch {
      return { migratedCount, skippedAlreadyDone: false };
    }
  }

  try {
    await prefs.set({ key: NATIVE_PREFS_MIGRATION_KEY, value: "1" });
  } catch {
    // Will safely retry idempotently next launch
  }

  return { migratedCount, skippedAlreadyDone: false };
}

/**
 * Creates a resilient KeyValue storage adapter backed by @capacitor/preferences on native
 * and window.localStorage on Web/PWA, with safe migration and recovery.
 */
export function createAdaptiveAsyncStorage(options?: {
  isNative?: () => boolean;
  prefs?: PreferencesLike;
  local?: SyncStorageLike | null;
}) {
  const isNative = options?.isNative ?? isNativePlatformRuntime;
  const prefs = options?.prefs ?? Preferences;
  const getLocal = () =>
    options && "local" in options ? (options.local ?? null) : getBrowserLocalStorage();

  let migrationPromise: Promise<unknown> | null = null;

  const ensureNativeMigrated = async () => {
    if (!isNative()) return;
    if (!migrationPromise) {
      migrationPromise = migrateLocalStorageToPreferences(prefs, getLocal()).catch(
        () => undefined
      );
    }
    await migrationPromise;
  };

  return {
    async ensureReady(): Promise<void> {
      await ensureNativeMigrated();
    },

    async getItem(key: string): Promise<string | null> {
      const local = getLocal();
      if (isNative()) {
        await ensureNativeMigrated();
        try {
          const nativeRes = await prefs.get({ key });
          if (nativeRes.value !== null && nativeRes.value !== undefined) {
            return nativeRes.value;
          }
        } catch {
          // Fall back to localStorage below
        }
      }
      try {
        return local ? local.getItem(key) : null;
      } catch {
        return null;
      }
    },

    async setItem(key: string, value: string): Promise<void> {
      const local = getLocal();
      if (isNative()) {
        await ensureNativeMigrated();
        try {
          await prefs.set({ key, value });
        } catch {
          // Continue to local mirror fallback
        }
      }
      try {
        local?.setItem(key, value);
      } catch {
        // Ignore quota or storage restrictions
      }
    },

    async removeItem(key: string): Promise<void> {
      const local = getLocal();
      if (isNative()) {
        await ensureNativeMigrated();
        try {
          await prefs.remove({ key });
        } catch {
          // ignore
        }
      }
      try {
        local?.removeItem(key);
      } catch {
        // ignore
      }
    },
  };
}

/**
 * Resolves the active platform dynamically so Capacitor Android selects native SQLite
 * + Preferences + Filesystem while Browser/PWA and Node unit tests continue using localStorage.
 */
export const Platform = {
  get OS(): "android" | "ios" | "web" {
    if (isNativeAndroidRuntime()) return "android";
    if (isNativePlatformRuntime()) return "ios";
    return "web";
  },
};

export function createRuntimeBackendProxy<T extends object>(
  createWeb: () => T,
  createNative: () => T
): T {
  let webInstance: T | null = null;
  let nativeInstance: T | null = null;

  const getActive = (): T => {
    if (Platform.OS !== "web") {
      if (!nativeInstance) nativeInstance = createNative();
      return nativeInstance;
    }
    if (!webInstance) webInstance = createWeb();
    return webInstance;
  };

  return new Proxy({} as T, {
    get(_target, prop) {
      const instance = getActive();
      const value = Reflect.get(instance, prop, instance);
      if (typeof value === "function") {
        return value.bind(instance);
      }
      return value;
    },
  });
}

export const AsyncStorage = createAdaptiveAsyncStorage();
