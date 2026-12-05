import { createOptionalAddon, emptyOptionalState } from "#src/native-addon/optional.js";
import type { OptionalState } from "#src/native-addon/optional.js";
import { Addon } from "#src/native-addon/platform.js";

import { parseDevicesExports } from "./exports.ts";
import type { DevicesExports } from "./exports.ts";

/** The addon of the devices, which only a plugin that imports them ships. */
export const DEVICES_ADDON = {
  addon: Addon.DEVICES,
  parse: parseDevicesExports
};

declare global {
  var intellijSvelteDevices: OptionalState<DevicesExports> | undefined;
}

function devicesState() {
  globalThis.intellijSvelteDevices ??= emptyOptionalState();
  return globalThis.intellijSvelteDevices;
}

const devices = createOptionalAddon({
  kind: DEVICES_ADDON,
  state: devicesState
});

/**
 * The devices addon, loaded on the first use: the one a dev run provides, else the one shipped beside the bundle.
 *
 * @throws {Error} When the plugin ships none for this platform, naming the file looked for.
 * @example
 *   const ports = devicesAddon().listSerialPorts();
 */
export const devicesAddon = devices.load;

/**
 * Makes `addon` the current one. Every device open on the previous one is closed first, so a swapped build never
 * shares a port with old code; the plugin opens it again.
 *
 * @example
 *   installDevicesAddon(loadHashedCopy({ file, kind: DEVICES_ADDON, cacheDir }).addon);
 */
export const installDevicesAddon = devices.install;

/**
 * Sets what a dev run calls before each use of the addon.
 *
 * @example
 *   setDevicesProvider(() => installDevicesAddon(fake));
 */
export const setDevicesProvider = devices.setProvider;

/**
 * Holds an open device: `close` runs once, when the returned function is called, when the plugin (or the part of it a
 * dev run replaces) stops, or when the addon is swapped.
 *
 * @returns What closes it.
 * @example
 *   const dispose = trackDevice(() => handle.close());
 */
export const trackDevice = devices.track;
