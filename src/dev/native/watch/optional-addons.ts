import { spawnSync } from "node:child_process";

import { ensureAddonBuild } from "#src/native-addon/building/build.js";
import { watchAddonBuild } from "#src/native-addon/building/dev-watch.js";
import type { AddonKind } from "#src/native-addon/load.js";
import { DEVICES_ADDON, installDevicesAddon, setDevicesProvider } from "#src/web-apis/devices/addon/load.js";
import { GPU_ADDON, installGpuAddon, setGpuProvider } from "#src/web-apis/gpu/addon/load.js";

// Stdout is the link to the IDE, so cargo writes everything to stderr
function runCargoOnStderr({ args, cwd }: { args: string[]; cwd: string }) {
  return spawnSync("cargo", args, {
    cwd,
    stdio: ["ignore", process.stderr.fd, process.stderr.fd]
  });
}

function buildOf<Exports>(kind: AddonKind<Exports>) {
  return () =>
    ensureAddonBuild({
      addon: kind.addon,
      cargo: runCargoOnStderr
    });
}

/** How a test replaces the build and the watch. */
interface OnUseOptions {
  build?: () => string;
  watchOptions?: Partial<Pick<Parameters<typeof watchAddonBuild>[0], "cacheDir" | "open">>;
}

// Builds and loads an optional addon the first time a dev run's plugin uses it, so an import added while it runs
// works without a restart, then swaps in every rebuild
function watchOnUse<Exports>({
  kind,
  install,
  setProvider,
  build = buildOf(kind),
  watchOptions = {}
}: OnUseOptions & {
  kind: AddonKind<Exports>;
  install: (addon: Exports) => void;
  setProvider: (provide: (() => void) | undefined) => void;
}) {
  let addonWatch: ReturnType<typeof watchAddonBuild> | undefined;
  setProvider(() => {
    addonWatch ??= watchAddonBuild({
      ...watchOptions,
      artifact: build(),
      kind,
      install
    });
  });
  return {
    /** Loads a rebuild now, as the watch would. */
    check: () => addonWatch?.check() ?? false,
    close() {
      setProvider(undefined);
      addonWatch?.close();
    }
  };
}

/**
 * Builds, loads and then watches the devices addon on the first use of a device.
 *
 * @returns What stops watching.
 * @example
 *   const stop = watchDevicesAddonOnUse();
 */
export function watchDevicesAddonOnUse(options: OnUseOptions = {}) {
  return watchOnUse({
    ...options,
    kind: DEVICES_ADDON,
    install: installDevicesAddon,
    setProvider: setDevicesProvider
  });
}

/**
 * Builds, loads and then watches the GPU addon on the first use of the GPU; a swap destroys every device first.
 *
 * @returns What stops watching.
 * @example
 *   const stop = watchGpuAddonOnUse();
 */
export function watchGpuAddonOnUse(options: OnUseOptions = {}) {
  return watchOnUse({
    ...options,
    kind: GPU_ADDON,
    install: installGpuAddon,
    setProvider: setGpuProvider
  });
}
