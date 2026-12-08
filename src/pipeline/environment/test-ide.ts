// The one test IDE of `dev --sandbox`: its settings, caches and logs live outside every plugin, so that what is accepted
// in it once (a license, a trust prompt) holds for every plugin and every later run.

import { homedir } from "node:os";
import path from "node:path";

import { NodePlatform } from "#src/lib/node-platform.js";

import { ideDataDirectory } from "./ide-home.ts";

const FOLDER = path.join("intellij-svelte", "test-ide");

function dataFolder({ platform, home, env }: { platform: NodeJS.Platform; home: string; env: NodeJS.ProcessEnv }) {
  if (platform === NodePlatform.WINDOWS) {
    return env["LOCALAPPDATA"] ?? path.join(home, "AppData", "Local");
  }

  if (platform === NodePlatform.MAC) {
    return path.join(home, "Library", "Application Support");
  }

  return env["XDG_DATA_HOME"] ?? path.join(home, ".local", "share");
}

/**
 * The folder of the test IDE for an IDE install, one per product and version.
 *
 * @param options - The IDE's folder; the OS, home folder and environment, which tests replace.
 * @returns The folder, which the first run makes.
 * @example
 *   const folder = testIdeFolder({ ideHome: ide.home }); // .../intellij-svelte/test-ide/WebStorm2026.3
 */
export function testIdeFolder({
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
  const data = dataFolder({
    platform,
    home,
    env
  });
  return path.join(data, FOLDER, ideDataDirectory(ideHome) ?? path.basename(ideHome));
}
