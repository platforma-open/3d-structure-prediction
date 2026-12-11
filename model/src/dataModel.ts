import { kind } from "@platforma-open/milaboratories.3d-structure-prediction.kind";
import { createPlDataTableStateV2, DataModelBuilder } from "@platforma-sdk/model";
import {
  DEFAULT_CONFIDENCE_METRIC,
  DEFAULT_CONFIDENCE_THRESHOLD_ANGSTROMS,
  DEFAULT_MODE,
} from "./params";
import type { BlockData, BlockData_Ver_v1 } from "./types";

const initialGraphState = (title: string, fillColor: string) =>
  ({
    title,
    template: "bins",
    currentTab: null,
    layersSettings: { bins: { fillColor } },
    axesSettings: {
      axisY: { axisLabelsAngle: 0 as const, scale: "linear" },
      other: { binsCount: 30 },
    },
  }) satisfies import("@milaboratories/graph-maker").GraphMakerState;

export const blockDataModel = new DataModelBuilder({ kind })
  .from<BlockData_Ver_v1>("v1")
  // v1 predates `species`. Existing projects keep the historical "human"
  // assumption so their Run stays unlocked; only fresh blocks start unset.
  .migrate<BlockData>("v2", (prev) => ({ ...prev, species: "human" as const }))
  // Defaults only. A block created from params is `applyParams` (in
  // `params.ts`) over these, so `init` never sees params.
  //
  // `species` stays undefined. That is the deliberate unset state: `.args()`
  // throws until the user picks one, so they see the species accuracy guidance
  // before Run unlocks.
  .init(() => ({
    customBlockLabel: "",

    dataset: undefined,
    heavyChainRef: undefined,
    lightChainRef: undefined,

    mode: DEFAULT_MODE,
    species: undefined,
    confidenceMetric: DEFAULT_CONFIDENCE_METRIC,
    confidenceThresholdAngstroms: DEFAULT_CONFIDENCE_THRESHOLD_ANGSTROMS,
    batchSize: 50,
    torchSeed: 42,

    tableState: createPlDataTableStateV2(),
    graphStateMeanV2: initialGraphState("Mean error distribution", "#7da3d1"),
    graphStateCdrh3V2: initialGraphState("CDR-H3 error distribution", "#e5a06f"),
    scFvAlertDismissed: false,
    failureAlertDismissed: false,
  }));
