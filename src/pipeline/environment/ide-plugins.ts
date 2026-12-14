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

const hotswapVmOptionsSchema = z.object({
  file: z.string(),
  line: z.string(),
  before: z.array(z.string()),
  isChanged: z.boolean()
});

/**
 * Makes the developer's own IDE start with the hot-swap agent: its VM options file, found as the IDE's launcher finds
 * it, keeps exactly one `-agentpath` line of ours, naming a copy of `agent` beside `pluginsFolder` and one exchange folder per plugin, so a second plugin adds its own. Other lines stay;
 * the file is written whole, and its first change keeps a `.intellij-svelte.bak` of it.
 *
 * @param options - The IDE's folder, the plugins folder `dev` installs into, the plugin's name, and the agent's library.
 * @returns The file, the line it holds, the lines of ours it held, and whether it changed (from the next IDE start).
 * @example
 *   const { isChanged, file } = startWithHotswapAgent({ ideHome, pluginsFolder, pluginName, agent });
 *   if (isChanged) console.log(`${file} loads the hot-swap agent from your IDE's next start`);
 */
export function startWithHotswapAgent({
  ideHome,
  pluginsFolder,
  pluginName,
  agent
}: {
  ideHome: string;
  pluginsFolder: string;
  pluginName: string;
  agent: string;
}) {
  return runStep({
    step: toolchain().hotswapVmOptions,
    input: {
      ideHome,
      machine: thisMachine(),
      pluginsFolder,
      pluginName,
      agent
    },
    schema: hotswapVmOptionsSchema
  });
}
