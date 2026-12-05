// An addon that only a plugin which imports its area ships: loaded on the first use, built and watched by a dev run,
// and with everything open on it closed before it is swapped or the plugin stops.

import { holdUntilStop } from "#src/ide/session.js";

import { shippedAddonFile } from "./current.ts";
import { loadAddonFile } from "./load.ts";
import type { AddonKind } from "./load.ts";

/** The addon and what is open on it, shared by every copy of a module a dev run serves. */
export interface OptionalState<Exports> {
  current: Exports | undefined;
  /** In a dev run, what builds and watches the addon on the first use. */
  provide: (() => void) | undefined;
  open: Set<() => void>;
}

/**
 * The state before anything was used.
 *
 * @example
 *   globalThis.intellijSvelteDevices ??= emptyOptionalState<DevicesExports>();
 */
export function emptyOptionalState<Exports>() {
  const current: Exports | undefined = undefined;
  return {
    current,
    provide: undefined,
    open: new Set<() => void>()
  };
}

/**
 * The handle on one optional addon.
 *
 * @example
 *   const devices = createOptionalAddon({ kind: DEVICES_ADDON, state: devicesState });
 *   devices.load().listSerialPorts();
 */
export function createOptionalAddon<Exports>({
  kind,
  state
}: {
  kind: AddonKind<Exports>;
  state: () => OptionalState<Exports>;
}) {
  function load() {
    const shared = state();
    shared.provide?.();
    shared.current ??= loadAddonFile({
      file: shippedAddonFile({ addon: kind.addon }),
      kind
    });
    return shared.current;
  }

  return {
    load,
    /** Makes `addon` the current one, closing everything open on the previous one first. */
    install(addon: Exports) {
      const shared = state();
      for (const close of shared.open) {
        close();
      }

      shared.current = addon;
    },
    /** Sets what a dev run calls before each use of the addon. */
    setProvider(provide: (() => void) | undefined) {
      state().provide = provide;
    },
    /**
     * Holds something open: `close` runs once, when the returned function is called, when the plugin (or the part of
     * it a dev run replaces) stops, or when the addon is swapped.
     */
    track(close: () => void) {
      const { open } = state();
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
  };
}
