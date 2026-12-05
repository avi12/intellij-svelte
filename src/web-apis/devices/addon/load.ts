import { holdUntilStop } from "#src/ide/session.js";
import { shippedAddonFile } from "#src/native-addon/current.js";
import { loadAddonFile } from "#src/native-addon/load.js";
import { Addon } from "#src/native-addon/platform.js";

import { parseDevicesExports } from "./exports.ts";
import type { DevicesExports } from "./exports.ts";

/** The addon of the devices, which only a plugin that imports them ships. */
export const DEVICES_ADDON = {
  addon: Addon.DEVICES,
  parse: parseDevicesExports
};

/** The addon and what is open on it, shared by every copy of this module a dev run serves. */
interface DevicesState {
  current: DevicesExports | undefined;
  /** In a dev run, what builds and watches the addon on the first use. */
  provide: (() => void) | undefined;
  open: Set<() => void>;
}

declare global {
  var intellijSvelteDevices: DevicesState | undefined;
}

function devicesState() {
  globalThis.intellijSvelteDevices ??= {
    current: undefined,
    provide: undefined,
    open: new Set()
  };
  return globalThis.intellijSvelteDevices;
}

/**
 * The devices addon, loaded on the first use: the one a dev run provides, else the one shipped beside the bundle.
 *
 * @throws {Error} When the plugin ships none for this platform, naming the file looked for.
 * @example
 *   const ports = devicesAddon().listSerialPorts();
 */
export function devicesAddon() {
  const state = devicesState();
  state.provide?.();
  state.current ??= loadAddonFile({
    file: shippedAddonFile({ addon: Addon.DEVICES }),
    kind: DEVICES_ADDON
  });
  return state.current;
}

/**
 * Makes `addon` the current one. Every device open on the previous one is closed first, so a swapped build never
 * shares a port with old code; the plugin opens it again.
 *
 * @example
 *   installDevicesAddon(loadHashedCopy({ file, kind: DEVICES_ADDON, cacheDir }).addon);
 */
export function installDevicesAddon(addon: DevicesExports) {
  const state = devicesState();
  for (const close of state.open) {
    close();
  }

  state.current = addon;
}

/**
 * Sets what a dev run calls before each use of the addon.
 *
 * @example
 *   setDevicesProvider(() => installDevicesAddon(fake));
 */
export function setDevicesProvider(provide: (() => void) | undefined) {
  devicesState().provide = provide;
}

/**
 * Holds an open device: `close` runs once, when the returned function is called, when the plugin (or the part of it a
 * dev run replaces) stops, or when the addon is swapped.
 *
 * @returns What closes it.
 * @example
 *   const dispose = trackDevice(() => handle.close());
 */
export function trackDevice(close: () => void) {
  const { open } = devicesState();
  function dispose() {
    if (!open.delete(dispose)) {
      return;
    }

    letGo();
    close();
  }

  open.add(dispose);
  const letGo = holdUntilStop(dispose);
  return dispose;
}
