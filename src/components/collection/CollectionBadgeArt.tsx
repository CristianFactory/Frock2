import { Sparkles } from "lucide-react";
import React from "react";
import type { CollectionBadgeId } from "../../core/collection/collectionConfig";
import { getCollectionCopy } from "../../i18n/collectionCopy";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { ModalSheet } from "../ui/ModalSheet";

export const BADGE_ASSET_PATHS: Record<CollectionBadgeId, string> = {
  explorer: "/flock-collection/badges/explorer.png",
  expert: "/flock-collection/badges/expert.png",
  poultry_master: "/flock-collection/badges/poultry_master.png",
};

/**
 * Embroidered-patch badge artwork for OILOAK's 3 collection ranks:
 * - Explorador de gallinas (10 breeds)
 * - Experto de gallinas (25 breeds)
 * - Maestro de gallinas (50 breeds)
 */
export function CollectionBadgeArt({
  badgeId,
  earned,
  size = 64,
}: {
  badgeId: CollectionBadgeId;
  earned: boolean;
  size?: number;
}) {
  const { locale } = useTranslation();
  const copy = getCollectionCopy(locale);
  const src = BADGE_ASSET_PATHS[badgeId];

  return (
    <img
      src={src}
      alt={copy.badges[badgeId].name}
      width={size}
      height={size}
      loading="lazy"
      className="object-contain select-none pointer-events-none shrink-0 transition-all duration-200"
      style={{
        width: size,
        height: size,
        opacity: earned ? 1 : 0.45,
        filter: earned ? "drop-shadow(0 2px 4px rgba(0,0,0,0.16))" : "grayscale(90%)",
      }}
    />
  );
}

export function BadgeCelebrationModal({
  badgeId,
  onClose,
}: {
  badgeId: CollectionBadgeId | null;
  onClose: () => void;
}) {
  const { palette } = useFlockTheme();
  const { locale } = useTranslation();
  const copy = getCollectionCopy(locale);

  if (!badgeId) return null;
  const badgeInfo = copy.badges[badgeId];

  return (
    <ModalSheet
      visible={Boolean(badgeId)}
      title={copy.badgeUnlockedToastTitle}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="px-6 py-2.5 rounded-xl text-sm font-extrabold cursor-pointer"
          style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
        >
          {copy.creditsModal.closeCta}
        </button>
      }
    >
      <div className="flex flex-col items-center text-center py-4 gap-3 animate-flock-pop">
        <div
          className="w-32 h-32 rounded-full flex items-center justify-center border-2 shadow-sm p-2"
          style={{
            backgroundColor: palette.goldSoft,
            borderColor: palette.gold,
          }}
        >
          <CollectionBadgeArt badgeId={badgeId} earned size={108} />
        </div>
        <div
          className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider"
          style={{ color: palette.gold }}
        >
          <Sparkles size={14} />
          <span>{badgeInfo.thresholdText}</span>
        </div>
        <h3 className="text-xl font-extrabold break-words max-w-full" style={{ color: palette.text }}>
          {badgeInfo.name}
        </h3>
        <p className="text-sm leading-relaxed max-w-xs break-words" style={{ color: palette.textSecondary }}>
          {copy.badgeUnlockedToastBody(badgeInfo.name)} {badgeInfo.subtitle}.
        </p>
      </div>
    </ModalSheet>
  );
}
