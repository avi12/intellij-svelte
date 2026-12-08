import { existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

import { NodePlatform } from "#src/lib/node-platform.js";

import { ideDataDirectory } from "./ide-home.ts";

const VENDOR = "JetBrains";
const PLUGINS = "plugins";

/** The settings folder and the plugins folder an IDE of this data directory name uses on this OS. */
function userFolders({
  name,
  platform,
  home,
  env
}: {
  name: string;
  platform: NodeJS.Platform;
  home: string;
  env: NodeJS.ProcessEnv;
}) {
  if (platform === NodePlatform.WINDOWS) {
    const settings = path.join(env["APPDATA"] ?? path.join(home, "AppData", "Roaming"), VENDOR, name);
    return {
      settings,
      plugins: path.join(settings, PLUGINS)
    };
  }

  if (platform === NodePlatform.MAC) {
    const settings = path.join(home, "Library", "Application Support", VENDOR, name);
    return {
      settings,
      plugins: path.join(settings, PLUGINS)
    };
  }

  return {
    settings: path.join(home, ".config", VENDOR, name),
    plugins: path.join(home, ".local", "share", VENDOR, name)
  };
}

/**
 * The plugins folder of the developer's own IDE: that of the install `ideHome`, as its `product-info.json` names it.
 *
 * @param options - The IDE's folder; the OS, home folder and environment, which tests replace.
 * @returns The folder, which a fresh IDE may not have made yet.
 * @throws {Error} When that IDE has no settings of this user, saying what to pass instead.
 * @example
 *   const plugins = userPluginsFolder({ ideHome: ide.home });
 */
export function userPluginsFolder({
  ideHome,
  platform = process.platform,
  home = homedir(),
  env = process.env
}: {
  ideHome: string;
  platform?: NodeJS.Platform;
  home?: string;
  env?: NodeJS.ProcessEnv;
}) {
  const name = ideDataDirectory(ideHome);
  const folders =
    name === undefined
      ? undefined
      : userFolders({
          name,
          platform,
          home,
          env
        });
  const isUsed = folders !== undefined && existsSync(folders.settings);
  if (!isUsed) {
    const missing = folders === undefined ? "its product-info.json names no data directory" : `no ${folders.settings}`;
    throw new Error(
      `cannot find your own IDE's plugins folder for ${ideHome} (${missing}): start that IDE once, ` +
        "pass --attach <plugins folder>, or run a sandbox IDE with --sandbox"
    );
  }

  return folders.plugins;
}
