import { z } from "zod";

import { IDE_HOME_VARIABLE } from "#src/metadata/loader.js";
import { runStep, toolchain } from "#src/toolchain/addon.js";
import { thisMachine } from "#src/toolchain/machine.js";

const foundIdeSchema = z.strictObject({
  home: z.string(),
  name: z.string(),
  buildNumber: z.string()
});

/**
 * The IDE a plugin is built against and run in: `--ide`, then the `INTELLIJ_SVELTE_IDE_HOME` and `WEBSTORM_HOME`
 * variables, then the best IDE installed in the usual places. Fails naming the flag and the variable.
 *
 * @example
 * const ide = resolveIdeHome({ flag: values.ide });
 * console.log(`Using ${ide.name} at ${ide.home}`);
 *
 * @param options - The `--ide` value.
 */
export function resolveIdeHome({ flag }: { flag?: string | undefined }) {
  return runStep({
    step: toolchain().resolveIdeHome,
    input: {
      flag,
      variable: IDE_HOME_VARIABLE,
      machine: thisMachine()
    },
    schema: foundIdeSchema
  });
}

/** `resolveIdeHome`, or nothing when no IDE can be found: for commands that can go without one. */
export function tryResolveIdeHome(flag?: string) {
  try {
    return resolveIdeHome({ flag });
  } catch {
    return undefined;
  }
}
