import { awaitStableState, tplTest } from "@platforma-sdk/test";
import { deepStrictEqual } from "node:assert";
import { resolve } from "node:path";

// Build the workflow first. Rendering a plan requires a backend, but runs no jobs.
tplTest.skipIf(!process.env.PL_ADDRESS)(
  "Prediction retains four CPUs across both batch memory retries",
  async ({ helper }) => {
    const result = await helper.renderTemplate(
      false,
      {
        type: "from-file",
        path: resolve(
          __dirname,
          "../dist/tengo/tpl/test.requests.test.plj.gz",
        ),
      },
      ["attempts"],
      () => ({}),
    );
    const attempts = await awaitStableState(
      result.computeOutput("attempts", (a) => a?.getDataAsJson()),
      30000,
    );
    const GiB = 2 ** 30;
    const large = 3 * GiB + 11000 * 2 ** 20;
    deepStrictEqual(attempts, [
      { cpu: 4, small: 4 * GiB, large },
      { cpu: 4, small: 8 * GiB, large: 2 * large },
      { cpu: 4, small: 16 * GiB, large: 4 * large },
    ]);
  },
);
