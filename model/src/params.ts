import type { BlockParams } from "@platforma-open/milaboratories.3d-structure-prediction.kind";
import { clonotypeCountInputKey } from "./clonotypeCount";
import type { BlockData } from "./types";

/**
 * The init-params projection — the inverse of {@link applyParams}. It names
 * exactly the fields the kind's `BlockParams` declares, so exporting a block to a
 * template and applying that template round-trips.
 *
 * The input selections go with the settings, so a project made from the
 * template folds the clonotypes of the block the original one read. View state
 * is absent because it is not configuration.
 */
export function deriveTemplateParams(data: BlockData): BlockParams {
  return {
    dataset: data.dataset,
    heavyChainRef: data.heavyChainRef,
    lightChainRef: data.lightChainRef,
    mode: data.mode,
    species: data.species,
    confidenceMetric: data.confidenceMetric,
    confidenceThresholdAngstroms: data.confidenceThresholdAngstroms,
  };
}

/** The settings a block holds until the user or the params set them. */
export const DEFAULT_MODE = "NanoBodyBuilder2" as const;
export const DEFAULT_CONFIDENCE_METRIC = "cdrh3Mean" as const;
export const DEFAULT_CONFIDENCE_THRESHOLD_ANGSTROMS = 2.5;

/**
 * Puts params onto block data — the inverse of {@link deriveTemplateParams}. A
 * block created from params gets them on top of its defaults; a block
 * reconfigured by them gets them on top of its current data.
 *
 * Every field the params name is written from them, and one they leave out is
 * the default: the selections and `species` become unset, the settings take
 * their default. Run settings the params do not name (`batchSize`, `torchSeed`),
 * the label and the view state stay as they are.
 *
 * The mirrored clonotype count belongs to the selection it was counted on. When
 * the params pick another selection it is dropped together with its "being
 * checked" flag, leaving the block as one no window has counted: an open window
 * counts the new selection, and without one the block runs unchecked rather than
 * on a stale count.
 */
export function applyParams(data: BlockData, params: BlockParams): BlockData {
  const next: BlockData = {
    ...data,
    dataset: params.dataset,
    heavyChainRef: params.heavyChainRef,
    lightChainRef: params.lightChainRef,
    mode: params.mode ?? DEFAULT_MODE,
    species: params.species,
    confidenceMetric: params.confidenceMetric ?? DEFAULT_CONFIDENCE_METRIC,
    confidenceThresholdAngstroms:
      params.confidenceThresholdAngstroms ?? DEFAULT_CONFIDENCE_THRESHOLD_ANGSTROMS,
  };
  if (clonotypeCountInputKey(next) === clonotypeCountInputKey(data)) return next;
  return { ...next, lastClonotypeCount: undefined, clonotypeCountPending: undefined };
}
