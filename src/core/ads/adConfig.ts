import { COLLECTION_CONFIG } from "../collection/collectionConfig";

/**
 * Normalizes Google AdMob IDs (strips accidental display prefixes like "Flockca-app-pub-..."
 * down to canonical "ca-app-pub-...").
 */
export function normalizeAdMobId(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/ca-app-pub-\d+[~/]\d+/);
  return match ? match[0] : trimmed;
}

export type AdPlacementId = "collection_earn_credits";

export type AdFormatType = "rewarded_video";

export interface AdPlacementSpec {
  id: AdPlacementId;
  adType: AdFormatType;
  adTypeLabelEs: string;
  placementLabelEs: string;
  triggerLocations: readonly string[];
  rewardCredits: number;
}

export interface AdEnvironmentSnapshot {
  metaEnv?: { DEV?: boolean; MODE?: string; PROD?: boolean };
  nodeEnv?: string;
  hostname?: string;
}

export function resolveAdTestEnvironment(snapshot?: AdEnvironmentSnapshot): boolean {
  let metaEnv = snapshot?.metaEnv;
  if (!snapshot) {
    try {
      metaEnv = (
        import.meta as unknown as {
          env?: { DEV?: boolean; MODE?: string; PROD?: boolean };
        }
      ).env;
    } catch {
      metaEnv = undefined;
    }
  }

  // Explicit test/dev flags from Vite always take precedence
  if (metaEnv?.MODE === "test" || metaEnv?.MODE === "development" || metaEnv?.DEV === true) {
    return true;
  }

  // Production Vite builds (including Capacitor Android APK/AAB running on https://localhost)
  // MUST NEVER activate Google test ad IDs or initializeForTesting/isTesting flags.
  if (metaEnv?.PROD === true) {
    return false;
  }

  const nodeEnv =
    snapshot?.nodeEnv ??
    (typeof process !== "undefined" && process.env ? process.env.NODE_ENV : undefined);
  if (nodeEnv === "production") {
    return false;
  }
  if (nodeEnv === "test" || nodeEnv === "development") {
    return true;
  }

  // Running inside Node/tsx test runner (no Vite import.meta.env injected)
  if (!metaEnv) {
    return true;
  }

  const host =
    snapshot?.hostname ??
    (typeof window !== "undefined" && window.location ? window.location.hostname : undefined);
  if (host && (host === "localhost" || host === "127.0.0.1" || host.startsWith("ais-dev-"))) {
    return true;
  }

  return false;
}

export function isAdTestEnvironment(): boolean {
  return resolveAdTestEnvironment();
}

function readOptionalViteAdEnv(which: "app" | "rewarded"): string | null {
  try {
    const raw =
      which === "app"
        ? (import.meta as unknown as { env?: { VITE_ADMOB_APP_ID?: string } }).env?.VITE_ADMOB_APP_ID
        : (import.meta as unknown as { env?: { VITE_ADMOB_REWARDED_ID?: string } }).env
            ?.VITE_ADMOB_REWARDED_ID;
    return normalizeAdMobId(raw);
  } catch {
    return null;
  }
}

/** Canonical OILOAK Google AdMob production App ID */
export const FLOCK_ADMOB_APP_ID = "ca-app-pub-5760333663325751~9784636343";

/** Definitive OILOAK Google AdMob Rewarded Video Ad Unit ID */
export const FLOCK_ADMOB_REWARDED_UNIT_ID = "ca-app-pub-5760333663325751/7482585256";

export const AD_PLACEMENTS: Record<AdPlacementId, AdPlacementSpec> = {
  collection_earn_credits: {
    id: "collection_earn_credits",
    adType: "rewarded_video",
    adTypeLabelEs: "Anuncio de vídeo bonificado (Rewarded Video)",
    placementLabelEs:
      "Sección «Consigue créditos gratis» en «Mi colección» y tarjeta de colección del Inicio",
    triggerLocations: [
      "DashboardCollectionCard (Inicio > Mi colección > +1 crédito)",
      "CollectionScreen (Mi colección > Ver anuncio y conseguir 1 crédito / Chip de saldo)",
      "UnlockConfirmModal (Desbloquear gallina sin saldo > Conseguir créditos)",
    ],
    rewardCredits: COLLECTION_CONFIG.rewardedAdCredits,
  },
} as const;

export const AD_CONFIG = {
  /** Official Google AdMob Android Test App ID (used ONLY during development/tests) */
  androidTestAppId: "ca-app-pub-3940256099942544~3347511713",
  /** Official Google AdMob Android Rewarded Test Unit ID (used ONLY during development/tests) */
  androidTestRewardedUnitId: "ca-app-pub-3940256099942544/5224354917",
  /** Production OILOAK AdMob App ID */
  productionAppId: readOptionalViteAdEnv("app") ?? FLOCK_ADMOB_APP_ID,
  /** Production OILOAK AdMob Rewarded Video Unit ID */
  productionRewardedUnitId: readOptionalViteAdEnv("rewarded") ?? FLOCK_ADMOB_REWARDED_UNIT_ID,
  /** Ad format integrated exclusively in OILOAK */
  adType: "rewarded_video" as AdFormatType,
  /** Primary placement identifier */
  defaultPlacement: "collection_earn_credits" as AdPlacementId,
  /** Credits granted strictly upon confirmed rewarded-ad completion (1 credit per completed ad) */
  rewardCreditsAmount: COLLECTION_CONFIG.rewardedAdCredits,
  /** No artificial daily limit or cooldown after valid completed rewards */
  cooldownAfterRewardMs: 0,
  /** Short delay before allowing manual retry after NO_FILL (prevents repetitive failed requests) */
  noFillCooldownMs: 15000,
} as const;
