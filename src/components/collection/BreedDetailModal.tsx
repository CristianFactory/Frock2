import { Calendar, Egg, Feather, Globe, Heart, Info, Scale, Sparkles } from "lucide-react";
import React from "react";
import {
  getBreedsCatalogUi,
  getLocalizedBreed,
  type ChickenBreedRecord,
} from "../../core/collection/breedsCatalog";
import { formatDateShort } from "../../core/utils/formatting";
import { getCollectionCopy } from "../../i18n/collectionCopy";
import { useTranslation } from "../../i18n/I18nProvider";
import { useFlockTheme } from "../../theme/ThemeProvider";
import { ModalSheet } from "../ui/ModalSheet";

export function BreedDetailModal({
  breed,
  unlockedAt,
  onClose,
}: {
  breed: ChickenBreedRecord | null;
  unlockedAt?: string;
  onClose: () => void;
}) {
  const { palette, resolvedScheme } = useFlockTheme();
  const { locale } = useTranslation();
  const catalogUi = getBreedsCatalogUi(locale);
  const collectionCopy = getCollectionCopy(locale);

  if (!breed) return null;

  const localized = getLocalizedBreed(breed, locale);
  const categoryLabel = catalogUi.categories[localized.category] ?? localized.category;
  const sizeLabel = catalogUi.sizes[localized.size] ?? localized.size;
  const unlockedDateLabel = unlockedAt
    ? formatDateShort(unlockedAt.slice(0, 10), locale)
    : null;

  const detailBlocks: {
    key: string;
    label: string;
    value: string;
    icon: React.ReactNode;
  }[] = [
    {
      key: "origin",
      label: catalogUi.fields.origin,
      value: localized.origin,
      icon: <Globe size={15} color={palette.primaryMid} />,
    },
    {
      key: "size",
      label: catalogUi.fields.size,
      value: sizeLabel,
      icon: <Scale size={15} color={palette.primaryMid} />,
    },
    {
      key: "weight",
      label: catalogUi.fields.weightKg,
      value: localized.weightKg,
      icon: <Scale size={15} color={palette.gold} />,
    },
    {
      key: "annualEggs",
      label: catalogUi.fields.annualEggs,
      value: localized.annualEggs,
      icon: <Egg size={15} color={palette.gold} />,
    },
    {
      key: "eggColor",
      label: catalogUi.fields.eggColor,
      value: localized.eggColor,
      icon: <Egg size={15} color={palette.primaryMid} />,
    },
    {
      key: "temperament",
      label: catalogUi.fields.temperament,
      value: localized.temperament,
      icon: <Heart size={15} color={palette.primaryMid} />,
    },
  ];

  return (
    <ModalSheet
      visible={Boolean(breed)}
      title={localized.name}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-2.5 rounded-xl text-sm font-extrabold cursor-pointer"
          style={{ backgroundColor: palette.primary, color: palette.onPrimary }}
        >
          {collectionCopy.creditsModal.closeCta}
        </button>
      }
    >
      <div className="flex flex-col gap-4 py-1">
        {/* Hero Illustration Stage */}
        <div
          className="rounded-2xl border p-4 flex flex-col items-center text-center gap-2 relative overflow-hidden"
          style={{
            backgroundColor: resolvedScheme === "dark" ? "#1E2D26" : "#FAF8F4",
            borderColor: palette.crestBorder,
          }}
        >
          <img
            src={localized.imageUrl}
            alt={localized.name}
            className="w-44 h-44 sm:w-52 sm:h-52 object-contain select-none"
            loading="eager"
          />
          <div className="flex flex-col items-center gap-0.5">
            <div className="text-lg font-extrabold tracking-tight" style={{ color: palette.text }}>
              {localized.name}
            </div>
            {localized.popularName && localized.popularName !== localized.name ? (
              <div className="text-xs font-semibold" style={{ color: palette.textSecondary }}>
                {localized.popularName}
              </div>
            ) : null}
            <div className="text-[11px] font-semibold mt-0.5" style={{ color: palette.primaryMid }}>
              {localized.origin} · {categoryLabel}
            </div>
            {unlockedDateLabel ? (
              <div
                className="inline-flex items-center gap-1 text-[11px] font-medium mt-1"
                style={{ color: palette.textMuted }}
              >
                <Calendar size={11} />
                <span>{collectionCopy.unlockedOnLabel(unlockedDateLabel)}</span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Brief Description */}
        <div
          className="rounded-2xl border p-3.5"
          style={{ backgroundColor: palette.surfaceWarm, borderColor: palette.border }}
        >
          <div className="text-[11px] font-extrabold uppercase tracking-wider mb-1" style={{ color: palette.textMuted }}>
            {catalogUi.fields.description}
          </div>
          <p className="text-sm leading-relaxed" style={{ color: palette.text }}>
            {localized.description}
          </p>
        </div>

        {/* Physical Characteristics & Plumage */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div
            className="rounded-2xl border p-3.5"
            style={{ backgroundColor: palette.surface, borderColor: palette.border }}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider mb-1" style={{ color: palette.textMuted }}>
              <Info size={13} color={palette.primaryMid} />
              <span>{catalogUi.fields.appearance}</span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: palette.text }}>
              {localized.appearance}
            </p>
          </div>

          <div
            className="rounded-2xl border p-3.5"
            style={{ backgroundColor: palette.surface, borderColor: palette.border }}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider mb-1" style={{ color: palette.textMuted }}>
              <Feather size={13} color={palette.primaryMid} />
              <span>{catalogUi.fields.plumage}</span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: palette.text }}>
              {localized.plumage}
            </p>
          </div>
        </div>

        {/* Structured Breed Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {detailBlocks.map((item) => (
            <div
              key={item.key}
              className="rounded-xl border px-3 py-2.5 flex flex-col gap-0.5"
              style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-bold" style={{ color: palette.textMuted }}>
                {item.icon}
                <span>{item.label}</span>
              </div>
              <div className="text-xs font-semibold leading-snug" style={{ color: palette.text }}>
                {item.value}
              </div>
            </div>
          ))}
        </div>

        {/* Curiosity Callout */}
        <div
          className="rounded-2xl border p-3.5"
          style={{ backgroundColor: palette.primarySoft, borderColor: palette.crestBorder }}
        >
          <div
            className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider mb-1"
            style={{ color: palette.primary }}
          >
            <Sparkles size={13} />
            <span>{catalogUi.fields.curiosity}</span>
          </div>
          <p className="text-xs leading-relaxed font-medium" style={{ color: palette.text }}>
            {localized.curiosity}
          </p>
        </div>

        <p className="text-[11px] leading-relaxed" style={{ color: palette.textMuted }}>
          {catalogUi.fields.approximateNote}
        </p>
      </div>
    </ModalSheet>
  );
}
