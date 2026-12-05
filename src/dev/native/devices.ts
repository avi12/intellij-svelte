import { spawnSync } from "node:child_process";

import { ensureAddonBuild } from "#src/native-addon/build.js";
import { watchAddonBuild } from "#src/native-addon/dev-watch.js";
import { Addon } from "#src/native-addon/platform.js";
import { DEVICES_ADDON, installDevicesAddon, setDevicesProvider } from "#src/web-apis/devices/addon/load.js";

// Stdout is the link to the IDE, so cargo writes everything to stderr
function runCargoOnStderr({ args, cwd }: { args: string[]; cwd: string }) {
  return spawnSync("cargo", args, {
    cwd,
    stdio: ["ignore", process.stderr.fd, process.stderr.fd]
  });
}

function buildDevicesAddon() {
  return ensureAddonBuild({
    addon: Addon.DEVICES,
    cargo: runCargoOnStderr
  });
}

/**
 * Builds and loads the devices addon the first time a dev run's plugin touches a device, so an import added while it
 * runs works without a restart, then swaps in every rebuild.
 *
 * @returns What stops watching.
 * @example
 *   const stop = watchDevicesAddonOnUse();
 */
export function watchDevicesAddonOnUse({
  build = buildDevicesAddon,
  watchOptions = {}
}: {
  build?: () => string;
  watchOptions?: Partial<Pick<Parameters<typeof watchAddonBuild>[0], "cacheDir" | "open">>;
} = {}) {
  let addonWatch: ReturnType<typeof watchAddonBuild> | undefined;
  setDevicesProvider(() => {
    addonWatch ??= watchAddonBuild({
      ...watchOptions,
      artifact: build(),
      kind: DEVICES_ADDON,
      install: installDevicesAddon
    });
  });
  return {
    /** Loads a rebuild now, as the watch would. */
    check: () => addonWatch?.check() ?? false,
    close() {
      setDevicesProvider(undefined);
      addonWatch?.close();
    }
  };
}
