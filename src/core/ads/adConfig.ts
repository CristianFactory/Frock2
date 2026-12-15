import { COLLECTION_CONFIG } from "../collection/collectionConfig";

function readEnv(key: string): string | null {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const val = env?.[key];
    return typeof val === "string" && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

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

export function isAdTestEnvironment(): boolean {
  try {
    const metaEnv = (
      import.meta as unknown as {
        env?: { DEV?: boolean; MODE?: string; PROD?: boolean };
      }
    ).env;
    if (metaEnv?.DEV || metaEnv?.MODE === "test" || metaEnv?.MODE === "development") {
      return true;
    }
  } catch {
    // ignore
  }

  if (typeof process !== "undefined" && process.env) {
    const nodeEnv = process.env.NODE_ENV;
    if (nodeEnv === "test" || nodeEnv === "development") {
      return true;
    }
  }

  if (typeof window !== "undefined" && window.location) {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1" || host.startsWith("ais-dev-")) {
      return true;
    }
  }

  return false;
}

/** Canonical FLOCK Google AdMob production App ID */
export const FLOCK_ADMOB_APP_ID = "ca-app-pub-5760333663325751~5551146788";

/** Canonical FLOCK Google AdMob Rewarded Video Ad Unit ID */
export const FLOCK_ADMOB_REWARDED_UNIT_ID = "ca-app-pub-5760333663325751/2484471060";

export const AD_PLACEMENTS: Record<AdPlacementId, AdPlacementSpec> = {
  collection_earn_credits: {
    id: "collection_earn_credits",
    adType: "rewarded_video",
    adTypeLabelEs: "Anuncio de vídeo bonificado (Rewarded Video)",
    placementLabelEs:
      "Modal voluntario «Conseguir créditos» en «Mi colección» y tarjeta de colección del Inicio",
    triggerLocations: [
      "DashboardCollectionCard (Inicio > Mi colección > Ganar +1 crédito)",
      "CollectionScreen (Mi colección > Ver anuncio y conseguir 1 crédito / Chip de saldo)",
      "UnlockConfirmModal (Desbloquear gallina sin saldo > Conseguir créditos)",
    ],
    rewardCredits: COLLECTION_CONFIG.rewardedAdCredits,
  },
} as const;

export const AD_CONFIG = {
  /** Official Google AdMob Android Test App ID (never use real prod IDs during tests) */
  androidTestAppId: "ca-app-pub-3940256099942544~3347511713",
  /** Official Google AdMob Android Rewarded Test Unit ID for development/debug builds */
  androidTestRewardedUnitId: "ca-app-pub-3940256099942544/5224354917",
  /** Production FLOCK AdMob App ID (overridable via VITE_ADMOB_APP_ID) */
  productionAppId: normalizeAdMobId(readEnv("VITE_ADMOB_APP_ID")) ?? FLOCK_ADMOB_APP_ID,
  /** Production FLOCK AdMob Rewarded Video Unit ID (overridable via VITE_ADMOB_REWARDED_ID) */
  productionRewardedUnitId:
    normalizeAdMobId(readEnv("VITE_ADMOB_REWARDED_ID")) ?? FLOCK_ADMOB_REWARDED_UNIT_ID,
  /** Ad format integrated in FLOCK */
  adType: "rewarded_video" as AdFormatType,
  /** Primary placement identifier */
  defaultPlacement: "collection_earn_credits" as AdPlacementId,
  /** Credits granted strictly upon confirmed rewarded-ad completion (1 credit per completed ad) */
  rewardCreditsAmount: COLLECTION_CONFIG.rewardedAdCredits,
  /** No artificial daily limit or cooldown after valid completed rewards */
  cooldownAfterRewardMs: 0,
  /** Delay before allowing manual retry after NO_FILL (prevents repetitive failed requests) */
  noFillCooldownMs: 15000,
  /** Duration of the interactive web preview when native Android AdMob bridge is absent */
  webPreviewDurationSeconds: 5,
} as const;
