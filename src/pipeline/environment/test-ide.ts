import { z } from "zod";

import { runStep, toolchain } from "#src/toolchain/addon.js";
import { thisMachine } from "#src/toolchain/machine.js";

/**
 * The folder of the one test IDE of `dev --sandbox` for an IDE install, one per product and version, outside every
 * plugin.
 *
 * @param options - The IDE's folder.
 * @returns The folder, which the first run makes.
 * @example
 *   const folder = testIdeFolder({ ideHome: ide.home }); // .../intellij-svelte/test-ide/WebStorm2026.3
 */
export function testIdeFolder({ ideHome }: { ideHome: string }) {
  return runStep({
    step: toolchain().testIdeFolder,
    input: {
      ideHome,
      machine: thisMachine()
    },
    schema: z.string()
  });
}
