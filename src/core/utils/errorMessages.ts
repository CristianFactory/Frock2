import type { TranslationDictionary } from "../../i18n/types";
import { EconomyValidationError } from "../database/economyRepository";
import { EggValidationError } from "../database/eggRepository";
import { FeedValidationError } from "../database/feedRepository";
import { RepositoryValidationError } from "../database/flockRepository";
import { HealthValidationError } from "../database/healthRepository";

export function mapRepositoryError(
  err: unknown,
  errors: TranslationDictionary["flock"]["errors"]
): string {
  if (!(err instanceof RepositoryValidationError)) {
    return errors.generic;
  }
  switch (err.code) {
    case "COOP_NAME_REQUIRED":
      return errors.coopNameRequired;
    case "COOP_CAPACITY_INVALID":
      return errors.coopCapacityInvalid;
    case "COOP_DUPLICATE_NAME":
      return errors.coopDuplicateName;
    case "GROUP_NAME_REQUIRED":
      return errors.groupNameRequired;
    case "GROUP_BREED_REQUIRED":
      return errors.groupBreedRequired;
    case "GROUP_COUNT_INVALID":
      return errors.groupCountInvalid;
    case "GROUP_DUPLICATE_NAME":
      return errors.groupDuplicateName;
    case "LOSS_COUNT_INVALID":
      return errors.lossCountInvalid;
    case "HEN_RING_REQUIRED":
      return errors.henRingRequired;
    case "HEN_BREED_REQUIRED":
      return errors.henBreedRequired;
    case "HEN_DUPLICATE_RING":
      return errors.henDuplicateRing;
    default:
      return errors.generic;
  }
}

export function mapEggError(
  err: unknown,
  errors: TranslationDictionary["eggs"]["errors"]
): string {
  if (!(err instanceof EggValidationError)) {
    return errors.generic;
  }
  switch (err.code) {
    case "EGG_QUANTITY_INVALID":
      return errors.quantityInvalid;
    case "EGG_BROKEN_EXCEEDS_QUANTITY":
      return errors.brokenInvalid;
    case "EGG_DATE_REQUIRED":
      return errors.dateRequired;
    case "EGG_INSUFFICIENT_STOCK":
      return errors.insufficientStock;
    case "EGG_DUPLICATE_MOVEMENT":
      return errors.duplicateMovement;
    case "EGG_DATE_HAS_PRODUCTION":
      return errors.dateHasProduction ?? errors.generic;
    default:
      return errors.generic;
  }
}

export function mapHealthError(
  err: unknown,
  errors: TranslationDictionary["health"]["errors"]
): string {
  if (!(err instanceof HealthValidationError)) {
    return errors.generic;
  }
  switch (err.code) {
    case "HEALTH_TITLE_REQUIRED":
      return errors.titleRequired;
    case "HEALTH_TARGET_REQUIRED":
      return errors.targetRequired;
    case "HEALTH_DATE_REQUIRED":
      return errors.dateRequired;
    case "KIT_NAME_REQUIRED":
      return errors.kitNameRequired;
    case "KIT_QUANTITY_INVALID":
      return errors.kitQuantityInvalid;
    case "KIT_INSUFFICIENT_STOCK":
      return errors.kitInsufficientStock;
    default:
      return errors.generic;
  }
}

export function mapFeedError(
  err: unknown,
  errors: TranslationDictionary["feed"]["errors"]
): string {
  if (!(err instanceof FeedValidationError)) {
    return errors.generic;
  }
  switch (err.code) {
    case "FEED_NAME_REQUIRED":
      return errors.nameRequired;
    case "FEED_QUANTITY_INVALID":
      return errors.quantityInvalid;
    case "FEED_COST_INVALID":
      return errors.costInvalid;
    case "FEED_INSUFFICIENT_STOCK":
      return errors.insufficientStock;
    case "FEED_DATE_REQUIRED":
      return errors.dateRequired;
    case "CARE_TITLE_REQUIRED":
      return errors.careTitleRequired;
    default:
      return errors.generic;
  }
}

export function mapEconomyError(
  err: unknown,
  errors: TranslationDictionary["economy"]["errors"]
): string {
  if (!(err instanceof EconomyValidationError)) {
    return errors.generic;
  }
  switch (err.code) {
    case "ECON_BUYER_NAME_REQUIRED":
      return errors.buyerNameRequired;
    case "ECON_QUANTITY_INVALID":
      return errors.quantityInvalid;
    case "ECON_AMOUNT_INVALID":
      return errors.amountInvalid;
    case "ECON_DATE_REQUIRED":
      return errors.dateRequired;
    case "ECON_INSUFFICIENT_EGG_STOCK":
      return errors.insufficientEggStock;
    case "ECON_PAYMENT_EXCEEDS_DEBT":
      return errors.paymentExceedsDebt;
    case "ECON_EXPENSE_TITLE_REQUIRED":
      return errors.expenseTitleRequired;
    case "ECON_DUPLICATE_DELIVERY":
      return errors.duplicateDelivery ?? errors.generic;
    default:
      return errors.generic;
  }
}
