# @platforma-open/milaboratories.3d-structure-prediction.model

## 1.4.9

### Patch Changes

- Updated dependencies [490c8e6]
  - @platforma-open/milaboratories.3d-structure-prediction.kind@1.1.1

## 1.4.0

### Minor Changes

- 3b1fad5: The block can now take params onto an existing block: the dataset, chain columns and prediction settings are set as the params say, while the label, run settings and table and graph state stay. A clonotype count taken on a selection the params replace is dropped.

### Patch Changes

- e623784: Update the block SDK (model, UI, test) to 1.97.

## 1.3.3

### Patch Changes

- 087dd48: Run without the block's window being opened. The block's arguments waited for the clonotype count, and only an open window writes that count into the data. A block made from a project template, or started by "Run All", had no window to do it and was left out with "Checking dataset size…". A missing count now holds the run back only while a window is checking it, after a person changed the dataset, its subset or the heavy chain there. A count above 10,000 clonotypes holds the run back as before. The cost: a block that no window has opened runs without the size check.
- 18ff332: Keep the input dataset and the chains in a project template. A project made from a template came with 3D Structure Prediction without its dataset and chain columns, so they had to be picked by hand. The kind now carries `dataset`, `heavyChainRef` and `lightChainRef`, and the block made from a template points at the dataset and the sequence columns the original project folded.
- Updated dependencies [18ff332]
  - @platforma-open/milaboratories.3d-structure-prediction.kind@1.1.0

## 1.3.2

### Patch Changes

- 5c6e726: Amplicon scFV support

## 1.3.1

### Patch Changes

- 0ab0462: Release every package through npm trusted publishing (OIDC) so each package's trusted publisher is used before it expires.

## 1.3.0

### Minor Changes

- f7ec7ea: Warn when the input defines sub-regions, and when any prediction fails

  Two advisory alerts. Neither gates Run, and neither needs a workflow change, so
  projects already computed benefit without re-running.

  **Sub-regions in the input.** A synthetic-repertoire-profiler run whose region
  partition has children produces variants that are designed constructs — a grafted
  insert occupying a CDR slot, say — rather than plain V domains. ImmuneBuilder and
  the ANARCI numbering step it relies on assume canonical VDJ architecture, so such
  sequences may fold with unreliable geometry. The alert sits under the dataset
  selector, where its cause is, and appears before the user works down to Run.

  The check is spec-only. The profiler emits its
  `pl7.app/repertoire/subdividedRegions` column _only_ when some parent actually
  subdivides something, so the column's presence in the result pool is the whole
  answer — no data read and no workflow round-trip, which is what lets the warning
  land before a fold is paid for rather than after. It is scoped by
  `pl7.app/repertoire/extractionRunId`, the profiler block's own id, so a second
  profiler elsewhere in the project cannot trigger it. That column sits on
  `[parentId]` and shares no axis with the dataset anchor, so no anchored query can
  reach it — the same reason antibody-sequence-liabilities resolves it with a bare
  `wf.query`. That block needs per-variant, per-region detail because it skips
  individual liability rules per region; this one folds the whole variant sequence,
  so dataset-level presence is all the warning needs.

  **Failures in the results.** The per-clonotype "Failure reason" column is
  annotated `optional`, so it is off until the user adds it from the columns panel —
  a run with failures looked identical to a clean one. An alert above the table now
  says when the column holds anything, and points at it.

  That check costs one call: `getColumnUniqueValues` has the PFrame driver compute
  the column's distinct values server-side, so neither the model nor the page ever
  walks the rows. The model contributes only a single-column pFrame and the column's
  id, mirroring the existing `meanErrorPf` / `meanErrorSpec` pair. Blank cells are
  filtered explicitly — a run where every prediction succeeded still writes one row
  per clonotype with the reason left empty, so the blank comes back as a legitimate
  distinct value and counting it would have fired the alert on every successful run.
  The limit sits above one for the same reason, so a real reason cannot be crowded
  out of the set by an empty string and a null both appearing.

  No counts and no reason list: those would mean pulling the whole column, and the
  column itself carries the detail once it is switched on. The wording deliberately
  covers predictions that succeeded but fall above the confidence threshold — those
  carry a failure reason too, and have no exported structure either.

## 1.2.1

### Patch Changes

- cf1b0d2: Accept synthetic-repertoire-profiler VDJ datasets

  The dataset picker now admits a `pl7.app/variantKey` row axis that declares
  `pl7.app/modality: vdj`, alongside the existing import-vdj-data sets. Only the
  amino-acid-keyed side of a profiler run is offered — the nucleotide one carries
  no AA sequence to fold.

  Sequence discovery follows the producer. The profiler names its columns
  `pl7.app/sequence` with a `pl7.app/feature` domain, not `pl7.app/vdj/sequence`
  with `pl7.app/vdj/feature`, so the chain dropdowns match on the profiler's names
  for a profiler dataset. Only the whole-variant sequence is offered; the per-region
  columns (FR1 … CDR3 … FR4) are not foldable on their own.

  A profiler run frames variants against a single parent and carries no chain key,
  so it yields one sequence column. Such a dataset runs in NanoBodyBuilder2 mode;
  ABodyBuilder2 has no column for the light slot and Run stays disabled.

- 87ed719: Migrate to the latest block template and add the mandatory kind package

  Refreshed onto block-tools 2.14.3 via `upgrade-sdk`, and added the `kind/`
  package every block must now declare. The kind carries the block's identity
  (`{name}@{version}`, read from its own `package.json`) and its init-params
  contract.

  `BlockParams` is the four settings that change what a prediction produces:
  `mode`, `species`, `confidenceMetric` and `confidenceThresholdAngstroms`. All
  are optional, so a project template can seed any subset and the model's `init`
  keeps a default behind each. `.templateParams` projects the same four back, so
  export and apply are inverses. Input selections are excluded by construction —
  `dataset`, `heavyChainRef` and `lightChainRef` are anchor-bound references that
  cannot travel between projects. The three setting vocabularies moved from
  `model/src/types.ts` into the kind, which owns them; the model re-exports them
  so every consumer keeps working.

  Author-code fixes the upgrade required:

  - `OutputColumnProvider` is gone from `@platforma-sdk/model`. The structures
    table now uses `AccessorColumnsProvider` (a memoised factory, not a
    constructor) and `getColumns()` / `getSpec()`.
  - The test used the facade's old `blockSpec` export, which the slim facade
    replaced with a from-pack-v2 `BlockPointer`.
  - `@platforma-sdk/ui-vue` is on 1.83.3, which publishes the
    `dist/components/*.vue.d.ts` its own `lib.d.ts` re-exports again. 1.83.1 had
    dropped them, and the slim facade inlines the model's whole public type
    surface, so `BlockData`'s `GraphMakerState` reached those missing files
    through graph-maker and the facade build failed.
  - The model declares `@platforma-sdk/ui-vue` directly so graph-maker's peer
    resolves to the catalog version instead of floating to the newest published
    one.

  The software package moves from `pl-pkg` to `block-tools software build`.

## 1.2.0

### Minor Changes

- 2c439e0: Accept imported antibody sets keyed on `pl7.app/variantKey`

  The dataset selector admitted only `pl7.app/vdj/clonotypeKey` and
  `pl7.app/vdj/scClonotypeKey` row axes. `import-vdj-data` now emits bare antibody sets —
  amino-acid variable domains with no gene calls and no counts — on the shared
  `pl7.app/variantKey` axis, so such a set never appeared in the picker at all: an empty
  dropdown rather than an error.

  The axis name alone cannot admit them. Three producers key on `pl7.app/variantKey` and only
  the run-id in the axis domain separates them: `pl7.app/peptide/extractionRunId` for
  peptide-extraction, `pl7.app/repertoire/extractionRunId` for synthetic-repertoire-profiler,
  and `pl7.app/vdj/clonotypingRunId` for imported receptor sets. Only the last is foldable;
  matching on the name would offer peptides and amplicon variants to an antibody structure
  predictor. The test lives in `isFoldableRowAxis`.

  Nothing else changes. The sequence matchers already find the imported amino-acid
  `VDJRegionInFrame` columns, the label column resolves through the same anchored selector, and
  the workflow takes its batch key from the input spec, so output columns land on whichever axis
  the dataset uses.

  `isSingleCell` stays `false` for an imported paired set, and `isScFvSuspect` stays keyed on
  `clonotypeKey`; both are correct as they stand and are now commented with why.

## 1.1.4

### Patch Changes

- 9f50d67: Remove the pre-flight prerun; derive the clonotype-count size check synchronously in the model.

  The distinct-clonotype count that gates the Run button is now computed in the
  `clonotypeCount` model output via `getNumberOfRows`, which reads Parquet chunk
  row stats from result-pool resource metadata without a workflow round-trip.
  When a lead-selection filter is applied, the clonotype-keyed subset column's
  row count is used; otherwise the heavy-chain column's. The prerun template and
  `wf.setPreRun` wiring are removed. The 10,000-clonotype hard gate (and the
  `data.lastClonotypeCount` mirror that feeds `.args()`) are unchanged — the size
  check just resolves near-instantly instead of waiting on a prerun.

  The `clonotypeCount` output now carries an `inputKey` fingerprint of the
  selections it was computed from. The UI mirrors the count into
  `data.lastClonotypeCount` only when that fingerprint matches the live
  selection, closing a race where a stale count from the previous dataset
  (observed during the output's async recompute) could re-arm the Run gate on a
  freshly-swapped, much larger input.

## 1.1.3

### Patch Changes

- 4da9f99: Migrate block onto the structurer (block-tools 2.11.0). Adopts the canonical tool-managed
  layout — tsconfig, oxlint/oxfmt, turbo, block index, workflow/test config — and bumps the SDK
  to latest (model/ui-vue 1.79.x, workflow-tengo 6.6.2, tengo-builder 4.0.8, @platforma-sdk/test
  1.79.12). Adds the root `upgrade-sdk` script for future SDK upgrades.

## 1.1.2

### Patch Changes

- 671e8b8: Fix species/mode warning banners flashing a stale prediction mode

  The accuracy warning banners now read the executed mode (`data.mode`) instead of
  a lagging server-derived output, and mode auto-selection is keyed on the instant
  local light-chain selection. Picking a species (e.g. camelid) no longer briefly
  shows the ABodyBuilder2 "human and mouse" warning, and a manual override in
  Advanced settings now sticks until the light chain selection next changes.

## 1.1.1

### Patch Changes

- 0979056: Species selector now starts unset and is genuinely required — removed the implicit "human" default and added an `.args()` gate so Run stays disabled until the user picks a species. Existing pre-species projects keep migrating to "human" so their Run stays unlocked. Accuracy-guidance banners no longer render with an empty species.

## 1.1.0

### Minor Changes

- 35caf17: Make subset columns (`confident`, `predictionSuccessful`) distinguishable per block instance. The spec domain now carries `pl7.app/structure/prediction/blockId`, so two 3D-prediction instances on the same dataset no longer collapse into one entry in downstream dataset selectors. The trace label uses the instance's `customBlockLabel` / `defaultBlockLabel` instead of the hardcoded `"3D Structure Prediction"`, so consumers can tell instances apart.

## 1.0.4

### Patch Changes

- 49b6d30: Update workflow version

## 1.0.3

### Patch Changes

- 0aae4c9: Add a pre-flight clonotype-count check. The prerun counts distinct clonotypes in the selected dataset (after the optional filter) and disables Run with an explanatory alert when the count exceeds 10 000.

## 1.0.2

### Patch Changes

- ffe0150: SDK Update

## 1.0.1

### Patch Changes

- 4438d9d: Clarify NanoBodyBuilder2 usage in the settings panel: relabel the light chain dropdown as optional with a tooltip, and expand the mode-info alert to note that NanoBodyBuilder2 is camelid-VHH-trained, so for conventional heavy-only inputs (e.g. human bulk IGH-only) the produced structure has VHH-biased framework geometry.

  Drop the user-facing CPU and memory inputs (per-batch resources are fixed). Each prediction batch now requests 4 CPU cores and 4 GiB of memory.

  Stop writing a wall-clock `prediction-date` REMARK into emitted PDBs. The timestamp made every PDB byte-different on every run, breaking the platforma backend's content-addressed caching — downstream nodes that consumed merged PDB ResourceMaps hit `CIDConflictError`. The other provenance REMARKs (immunebuilder version, torch seed, block version, numbering scheme) plus the seeded ensemble fully determine the prediction.

  Make the saved Python wrapper log byte-stable for identical inputs: drop the per-line UTC timestamp prefix and remove every wall-clock duration printed by `_log` (`predictor ready in Xs`, `predicted in Xs`, `elapsed=Xs`). The exec template saves stdout via `saveStdoutStream()` into the regular file output set, so its content hash flows into the resource CID; timestamped logs would re-introduce the same `CIDConflictError` failure mode as the PDB date.

  Set `stepCache: 30 * times.minute` on the `processColumn` call so per-batch outputs stay reachable for the dedup/recovery path across project re-renders, matching the convention used by mixcr-clonotyping and miltenyi-tcr-bcr-clonotyping.

  Add the species selector (spec R44): `human | mouse | camelid | rat | rabbit | other`, default `human`. Species is included in the block subtitle (R56) alongside the engine. The mode-info banner now splits into two cases: when the species is `camelid` and the light chain is unset we treat it as a true VHH input (informational); for any other species combined with heavy-only input we surface a warning that NanoBodyBuilder2's framework geometry is biased away from conventional VH. A separate warning fires for ABodyBuilder2 runs on species outside the training distribution (anything other than human or mouse). Species is held in `BlockData` only — the workflow does not consume it yet, so switching species does not invalidate cached predictions. Upstream clonotyping blocks do not propagate species through PColumn specs today, so the selector is user-supplied; once upstream wires `pl7.app/species` onto the clonotype-axis domain, this block can pre-fill the default.
