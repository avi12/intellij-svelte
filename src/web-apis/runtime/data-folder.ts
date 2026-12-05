import { mkdirSync } from "node:fs";
import { join } from "node:path";

import { pluginInfo } from "./plugin-info.ts";

/** A folder of the plugin's own data, under the IDE's system directory, made when missing. */
export function dataFolder(name: string) {
  const folder = join(pluginInfo().dataPath, name);
  mkdirSync(folder, { recursive: true });
  return folder;
}
