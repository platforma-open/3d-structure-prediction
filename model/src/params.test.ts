import type { BlockParams } from "@platforma-open/milaboratories.3d-structure-prediction.kind";
import type { SUniversalPColumnId } from "@platforma-sdk/model";
import {
  createDatasetSelection,
  createPlDataTableStateV2,
  createPlRef,
  createPrimaryRef,
} from "@platforma-sdk/model";
import { describe, expect, test } from "vitest";
import { blockDataModel } from "./dataModel";
import { applyParams, deriveTemplateParams } from "./params";
import type { BlockData } from "./types";

const defaults = (): BlockData => blockDataModel.getDefaultData().data;

/** Params as the block receives them: they cross a JSON boundary, which drops undefined keys. */
const viaJson = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const chainColumn = (chain: string) =>
  JSON.stringify({
    name: "pl7.app/vdj/sequence",
    domain: { "pl7.app/alphabet": "aminoacid", "pl7.app/vdj/feature": "VDJRegion" },
    axes: [{ anchor: "main", idx: 1, domain: { "pl7.app/vdj/chain": chain } }],
  }) as SUniversalPColumnId;

const heavy = chainColumn("IGHeavy");
const light = chainColumn("IGLight");

const clonesOfA = createDatasetSelection(
  createPrimaryRef(
    createPlRef("block-clonotyping-a", "clones"),
    createPlRef("block-lead-selection", "leads"),
  ),
);
const clonesOfB = createDatasetSelection(
  createPrimaryRef(createPlRef("block-clonotyping-b", "clones")),
);

/** Everything the user set that the params describe. */
const pairedParams: BlockParams = {
  dataset: clonesOfA,
  heavyChainRef: heavy,
  lightChainRef: light,
  mode: "ABodyBuilder2",
  species: "mouse",
  confidenceMetric: "overallMean",
  confidenceThresholdAngstroms: 3.5,
};

/** A single-chain configuration that leaves the light chain and the metric out. */
const nanobodyParams: BlockParams = {
  dataset: clonesOfB,
  heavyChainRef: heavy,
  mode: "NanoBodyBuilder2",
  species: "camelid",
  confidenceThresholdAngstroms: 1.5,
};

/** A block the user configured, ran and looked at: everything filled. */
function filled(): BlockData {
  const data = defaults();
  return {
    ...data,
    ...pairedParams,
    customBlockLabel: "Leads, mouse",
    batchSize: 20,
    torchSeed: 7,
    tableState: {
      ...createPlDataTableStateV2(),
      stateCache: [
        {
          sourceId: "structures",
          gridState: {},
          sorting: [],
          hiddenColIds: [],
          sheetsState: [],
          filtersState: null,
          defaultFiltersState: null,
        },
      ],
    },
    graphStateMeanV2: { ...data.graphStateMeanV2, title: "Mean error, leads" },
    graphStateCdrh3V2: { ...data.graphStateCdrh3V2, currentTab: "settings" },
    scFvAlertDismissed: true,
    failureAlertDismissed: true,
    lastClonotypeCount: 420,
    clonotypeCountPending: false,
  };
}

/** A block in the middle of counting a selection a window just made. */
function counting(): BlockData {
  return { ...filled(), lastClonotypeCount: undefined, clonotypeCountPending: true };
}

const dataCases: [string, () => BlockData][] = [
  ["defaults", defaults],
  ["filled data", filled],
  ["data being counted", counting],
];

const paramsCases: [string, BlockParams][] = [
  ["no params", {}],
  ["paired params", pairedParams],
  ["nanobody params", nanobodyParams],
];

describe("applyParams(d, templateParams(d)) is d", () => {
  for (const [name, data] of dataCases) {
    test(name, () => {
      const d = data();
      expect(applyParams(d, viaJson(deriveTemplateParams(d)))).toEqual(d);
    });
  }
});

describe("templateParams(applyParams(d, p)) does not depend on d", () => {
  for (const [dataName, data] of dataCases) {
    for (const [paramsName, params] of paramsCases) {
      test(`${paramsName} onto ${dataName}`, () => {
        const p = viaJson(params);
        expect(viaJson(deriveTemplateParams(applyParams(data(), p)))).toEqual(
          viaJson(deriveTemplateParams(applyParams(defaults(), p))),
        );
      });
    }
  }
});

describe("applyParams", () => {
  test("onto the defaults, builds what init built from the same params", () => {
    expect(applyParams(defaults(), viaJson(pairedParams))).toEqual({
      ...defaults(),
      dataset: clonesOfA,
      heavyChainRef: heavy,
      lightChainRef: light,
      mode: "ABodyBuilder2",
      species: "mouse",
      confidenceMetric: "overallMean",
      confidenceThresholdAngstroms: 3.5,
    });
    expect(applyParams(defaults(), viaJson(nanobodyParams))).toEqual({
      ...defaults(),
      dataset: clonesOfB,
      heavyChainRef: heavy,
      mode: "NanoBodyBuilder2",
      species: "camelid",
      confidenceMetric: "cdrh3Mean",
      confidenceThresholdAngstroms: 1.5,
    });
  });

  test("onto the defaults, with no params, is the defaults", () => {
    expect(applyParams(defaults(), {})).toEqual(defaults());
  });

  test("sets what the params leave out to its default", () => {
    const result = applyParams(filled(), viaJson(nanobodyParams));
    expect(result.lightChainRef).toBeUndefined();
    expect(result.confidenceMetric).toBe("cdrh3Mean");

    const cleared = applyParams(filled(), {});
    expect(cleared.dataset).toBeUndefined();
    expect(cleared.heavyChainRef).toBeUndefined();
    expect(cleared.species).toBeUndefined();
    expect(cleared.mode).toBe("NanoBodyBuilder2");
    expect(cleared.confidenceThresholdAngstroms).toBe(2.5);
  });

  test("keeps the label, run settings and view state", () => {
    const data = filled();
    const result = applyParams(data, viaJson(nanobodyParams));
    expect(result.customBlockLabel).toBe(data.customBlockLabel);
    expect(result.batchSize).toBe(data.batchSize);
    expect(result.torchSeed).toBe(data.torchSeed);
    expect(result.tableState).toEqual(data.tableState);
    expect(result.graphStateMeanV2).toEqual(data.graphStateMeanV2);
    expect(result.graphStateCdrh3V2).toEqual(data.graphStateCdrh3V2);
    expect(result.scFvAlertDismissed).toBe(true);
    expect(result.failureAlertDismissed).toBe(true);
  });

  test("keeps the clonotype count while the selection stays", () => {
    const result = applyParams(filled(), viaJson({ ...pairedParams, species: "human" }));
    expect(result.lastClonotypeCount).toBe(420);
    expect(result.clonotypeCountPending).toBe(false);
  });

  test("drops the clonotype count of a selection the params replace", () => {
    for (const data of [filled(), counting()]) {
      const result = applyParams(data, viaJson(nanobodyParams));
      expect(result.lastClonotypeCount).toBeUndefined();
      expect(result.clonotypeCountPending).toBeUndefined();
    }
  });
});
