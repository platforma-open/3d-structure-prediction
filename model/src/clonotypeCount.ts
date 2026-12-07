import type { BlockData } from "./types";

/**
 * Canonical fingerprint of the selections that determine the clonotype count:
 * dataset column, optional filter, and heavy-chain pick. Stamped onto the
 * `clonotypeCount` output and re-derived from live `data` in the UI, so a
 * stale output (from a prior selection, mid async-recompute) can be detected
 * and rejected before it re-arms the Run gate. Only column identity matters
 * (`blockId`/`name`); `requireEnrichments` doesn't change the counted rows.
 */
export function clonotypeCountInputKey(data: Pick<BlockData, "dataset" | "heavyChainRef">): string {
  const col = data.dataset?.primary.column;
  const filter = data.dataset?.primary.filter;
  return JSON.stringify({
    column: col ? [col.blockId, col.name] : null,
    filter: filter ? [filter.blockId, filter.name] : null,
    heavyChainRef: data.heavyChainRef ?? null,
  });
}
