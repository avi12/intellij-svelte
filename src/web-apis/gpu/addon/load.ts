import { createOptionalAddon, emptyOptionalState } from "#src/native-addon/optional.js";
import type { OptionalState } from "#src/native-addon/optional.js";
import { Addon } from "#src/native-addon/platform.js";

import { parseGpuExports } from "./exports.ts";
import type { GpuExports } from "./exports.ts";

/** WebGPU's addon, which only a plugin that imports it ships. */
export const GPU_ADDON = {
  addon: Addon.GPU,
  parse: parseGpuExports
};

declare global {
  var intellijSvelteGpu: OptionalState<GpuExports> | undefined;
}

function gpuState() {
  globalThis.intellijSvelteGpu ??= emptyOptionalState();
  return globalThis.intellijSvelteGpu;
}

const gpuAddonHandle = createOptionalAddon({
  kind: GPU_ADDON,
  state: gpuState
});

/**
 * The GPU addon, loaded on the first use.
 *
 * @throws {Error} When the plugin ships none for this platform, naming the file looked for.
 * @example
 *   const adapter = await gpuAddon().requestAdapter("{}");
 */
export const gpuAddon = gpuAddonHandle.load;

/**
 * Makes `addon` the current one, destroying every device of the previous one first.
 *
 * @example
 *   installGpuAddon(loadHashedCopy({ file, kind: GPU_ADDON, cacheDir }).addon);
 */
export const installGpuAddon = gpuAddonHandle.install;

/**
 * Sets what a dev run calls before each use of the addon.
 *
 * @example
 *   setGpuProvider(() => installGpuAddon(built));
 */
export const setGpuProvider = gpuAddonHandle.setProvider;

/**
 * Holds a device or a canvas: `close` runs when the returned function is called, when the plugin (or the part of it a
 * dev run replaces) stops, or when the addon is swapped.
 *
 * @example
 *   const dispose = trackGpu(() => device.destroy());
 */
export const trackGpu = gpuAddonHandle.track;
