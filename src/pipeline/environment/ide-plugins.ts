import { z } from "zod";

import { runStep, toolchain } from "#src/toolchain/addon.js";
import { thisMachine } from "#src/toolchain/machine.js";

/**
 * The plugins folder of the developer's own IDE: that of the install `ideHome`, as its `product-info.json` names it.
 *
 * @param options - The IDE's folder.
 * @returns The folder, which a fresh IDE may not have made yet.
 * @throws {Error} When that IDE has no settings of this user, saying what to pass instead.
 * @example
 *   const plugins = userPluginsFolder({ ideHome: ide.home });
 */
export function userPluginsFolder({ ideHome }: { ideHome: string }) {
  return runStep({
    step: toolchain().userPluginsFolder,
    input: {
      ideHome,
      machine: thisMachine()
    },
    schema: z.string()
  });
}
