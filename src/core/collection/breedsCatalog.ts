import rawBreedsBundle from "../../../public/flock-collection/breeds.json";
import type { SupportedLocale } from "../models";

export type ChickenBreedCategory =
  | "ponedora"
  | "ornamental"
  | "rustica"
  | "doble_proposito"
  | "tradicional";

export type ChickenSize = "pequena" | "mediana" | "grande";

export interface BreedTranslationFields {
  name: string;
  popularName: string;
  origin: string;
  cardTagline: string;
  description: string;
  appearance: string;
  plumage: string;
  weightKg: string;
  temperament: string;
  annualEggs: string;
  eggColor: string;
  curiosity: string;
}

export interface ChickenBreedRecord {
  id: string;
  name: string;
  popularName: string;
  scientificName: string;
  origin: string;
  category: ChickenBreedCategory;
  cardTagline: string;
  description: string;
  appearance: string;
  plumage: string;
  size: ChickenSize;
  weightKg: string;
  temperament: string;
  annualEggs: string;
  eggColor: string;
  curiosity: string;
  image: string;
  imageFile: string;
  translations: Record<SupportedLocale, BreedTranslationFields>;
}

export interface BreedsLocaleUiPack {
  collectionTitle: string;
  collectionSubtitle: string;
  searchPlaceholder: string;
  progressLabel: string;
  unlockedCountLabel: string;
  discoverButton: string;
  unlockButton: string;
  unlockedBadge: string;
  pendingBadge: string;
  filters: Record<"all" | "unlocked" | "pending", string>;
  categories: Record<"all" | ChickenBreedCategory, string>;
  sizes: Record<ChickenSize, string>;
  fields: {
    scientificName: string;
    popularName: string;
    origin: string;
    category: string;
    description: string;
    appearance: string;
    plumage: string;
    size: string;
    weightKg: string;
    temperament: string;
    annualEggs: string;
    eggColor: string;
    curiosity: string;
    approximateNote: string;
  };
  emptyState: string;
}

interface RawBreedsBundle {
  schemaVersion: number;
  collectionId: string;
  totalBreeds: number;
  languages: SupportedLocale[];
  categories: ChickenBreedCategory[];
  categoryCounts: Record<ChickenBreedCategory, number>;
  ui: Record<SupportedLocale, BreedsLocaleUiPack>;
  breeds: ChickenBreedRecord[];
}

const BUNDLE = rawBreedsBundle as unknown as RawBreedsBundle;

export const CHICKEN_COLLECTION_META = {
  schemaVersion: BUNDLE.schemaVersion,
  collectionId: BUNDLE.collectionId,
  totalBreeds: BUNDLE.totalBreeds,
  languages: BUNDLE.languages,
  categories: BUNDLE.categories,
  categoryCounts: BUNDLE.categoryCounts,
} as const;

export const CHICKEN_BREEDS_CATALOG: readonly ChickenBreedRecord[] = BUNDLE.breeds;

const BREED_MAP = new Map<string, ChickenBreedRecord>(
  CHICKEN_BREEDS_CATALOG.map((breed) => [breed.id, breed])
);

export function getBreedById(breedId: string): ChickenBreedRecord | undefined {
  return BREED_MAP.get(breedId);
}

export function getBreedIllustrationUrl(breed: Pick<ChickenBreedRecord, "imageFile">): string {
  const cleanRel = breed.imageFile.replace(/^\/+/, "");
  return `/flock-collection/${cleanRel}`;
}

export function getBreedsCatalogUi(locale: SupportedLocale): BreedsLocaleUiPack {
  return BUNDLE.ui[locale] ?? BUNDLE.ui.es;
}

export function getLocalizedBreed(
  breed: ChickenBreedRecord,
  locale: SupportedLocale
): BreedTranslationFields & {
  id: string;
  scientificName: string;
  category: ChickenBreedCategory;
  size: ChickenSize;
  image: string;
  imageUrl: string;
} {
  const tr = breed.translations?.[locale] ?? breed.translations?.es;
  return {
    id: breed.id,
    scientificName: breed.scientificName,
    category: breed.category,
    size: breed.size,
    image: breed.image,
    imageUrl: getBreedIllustrationUrl(breed),
    name: tr?.name ?? breed.name,
    popularName: tr?.popularName ?? breed.popularName,
    origin: tr?.origin ?? breed.origin,
    cardTagline: tr?.cardTagline ?? breed.cardTagline,
    description: tr?.description ?? breed.description,
    appearance: tr?.appearance ?? breed.appearance,
    plumage: tr?.plumage ?? breed.plumage,
    weightKg: tr?.weightKg ?? breed.weightKg,
    temperament: tr?.temperament ?? breed.temperament,
    annualEggs: tr?.annualEggs ?? breed.annualEggs,
    eggColor: tr?.eggColor ?? breed.eggColor,
    curiosity: tr?.curiosity ?? breed.curiosity,
  };
}
