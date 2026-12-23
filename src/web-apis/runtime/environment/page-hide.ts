// The listeners of the global scope: `pagehide`, the web's last word before a page goes (here, before the plugin
// stops), and `online`/`offline`.

import { holdUntilStop } from "#src/ide/session.js";
import { addConnectivityListener, removeConnectivityListener } from "#src/web-apis/device/connectivity.js";
import type { ConnectivityEventType } from "#src/web-apis/device/enums.js";

const PAGE_HIDE = "pagehide";

type GlobalEventType = typeof PAGE_HIDE | ConnectivityEventType;
type GlobalListener = (event: Event) => void;

const listening = new Map<GlobalListener, () => void>();

/**
 * `pagehide` runs a listener when the plugin is about to stop (the project closed, or `dev` runs it again): for what
 * the plugin started itself, like a process or a timer. `online` and `offline` follow the machine's network.
 * A start that still awaits when the plugin stops adds its listener too late for that stop: start it with
 * `runForPluginLifetime` of `intellij-svelte/ide`, whose `signal` aborts then.
 *
 * @example
 *   addEventListener("pagehide", () => child.kill());
 */
export function addEventListener(type: GlobalEventType, listener: GlobalListener) {
  if (type !== PAGE_HIDE) {
    addConnectivityListener({
      type,
      listener
    });
    return;
  }

  if (listening.has(listener)) {
    return;
  }

  listening.set(
    listener,
    holdUntilStop(() => {
      listening.delete(listener);
      listener(new Event(PAGE_HIDE));
    })
  );
}

/**
 * Takes a listener of the global scope away.
 *
 * @example
 *   removeEventListener("pagehide", onPageHide);
 */
export function removeEventListener(type: GlobalEventType, listener: GlobalListener) {
  if (type !== PAGE_HIDE) {
    removeConnectivityListener(listener);
    return;
  }

  listening.get(listener)?.();
  listening.delete(listener);
}
