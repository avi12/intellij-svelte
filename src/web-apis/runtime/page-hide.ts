// `pagehide`, the web's last word before a page goes: here, before the plugin stops.

import { holdUntilStop } from "#src/ide/session.js";

const PAGE_HIDE = "pagehide";

type PageHideListener = (event: Event) => void;

const listening = new Map<PageHideListener, () => void>();

/**
 * Runs a listener when the plugin is about to stop (the project closed, or `dev` runs it again): for what the plugin
 * started itself, like a process or a timer.
 *
 * @example
 *   addEventListener("pagehide", () => child.kill());
 */
export function addEventListener(type: typeof PAGE_HIDE, listener: PageHideListener) {
  const isKnown = listening.has(listener);
  const isIgnored = type !== PAGE_HIDE || isKnown;
  if (isIgnored) {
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
 * Takes a `pagehide` listener away.
 *
 * @example
 *   removeEventListener("pagehide", onPageHide);
 */
export function removeEventListener(type: typeof PAGE_HIDE, listener: PageHideListener) {
  const isOtherType = type !== PAGE_HIDE;
  if (isOtherType) {
    return;
  }

  listening.get(listener)?.();
  listening.delete(listener);
}
