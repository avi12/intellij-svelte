// `navigator.onLine` and the `online`/`offline` events, from the machine's network interfaces.

import { networkInterfaces } from "node:os";

import { holdUntilStop } from "#src/ide/session.js";

import { ConnectivityEventType } from "./enums.ts";

const POLL_MILLISECONDS = 3000;
const SELF_ASSIGNED = /^(?:169\.254\.|fe80:)/iu;

type ConnectivityListener = (event: Event) => void;

const listeners = new Map<
  ConnectivityListener,
  {
    type: ConnectivityEventType;
    letGo: () => void;
  }
>();
const readInterfaces = networkInterfaces;
let timer: NodeJS.Timeout | undefined;
let isLastOnline = true;

/**
 * `navigator.onLine`: whether any network interface has an address that leads somewhere.
 *
 * @example
 *   if (!isOnLine()) console.error("offline");
 */
export function isOnLine() {
  return Object.values(readInterfaces())
    .flatMap(addresses => addresses ?? [])
    .some(({ internal, address }) => !internal && !SELF_ASSIGNED.test(address));
}

function poll() {
  const isNowOnline = isOnLine();
  if (isNowOnline === isLastOnline) {
    return;
  }

  isLastOnline = isNowOnline;
  const type = isNowOnline ? ConnectivityEventType.ONLINE : ConnectivityEventType.OFFLINE;
  for (const [listener, entry] of listeners) {
    if (entry.type === type) {
      listener(new Event(type));
    }
  }
}

/** Forgets a listener, and stops asking the machine once nothing listens. */
export function removeConnectivityListener(listener: ConnectivityListener) {
  listeners.get(listener)?.letGo();
  listeners.delete(listener);

  if (listeners.size === 0) {
    clearInterval(timer);
    timer = undefined;
  }
}

/** Hears the machine go online or offline, until removed or the plugin stops. */
export function addConnectivityListener({
  type,
  listener
}: {
  type: ConnectivityEventType;
  listener: ConnectivityListener;
}) {
  if (listeners.has(listener)) {
    return;
  }

  if (!timer) {
    isLastOnline = isOnLine();
    timer = setInterval(poll, POLL_MILLISECONDS).unref();
  }

  listeners.set(listener, {
    type,
    letGo: holdUntilStop(() => removeConnectivityListener(listener))
  });
}

/** Whether the network is being watched. */
export function isWatchingNetwork() {
  return timer !== undefined;
}
