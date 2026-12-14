// `navigator.setAppBadge`: the badge on the IDE's icon in the taskbar or dock.

import { ideLink } from "#src/ide/connection.js";
import { holdUntilStop } from "#src/ide/session.js";
import { BadgeMessageType } from "#src/protocol/areas/web/windows/badge.js";

const FLAG = "•";

let release: (() => void) | null = null;

function show(text: string | null) {
  release?.();
  release = null;

  if (text !== null) {
    // The module that set the badge takes it away when it is replaced
    release = holdUntilStop(() => {
      release = null;
      ideLink().notify(BadgeMessageType.SET_APP_BADGE, { text: null });
    });
  }

  return ideLink().sendMessage(BadgeMessageType.SET_APP_BADGE, { text });
}

/**
 * Puts a number on the IDE's icon, or a dot without one; `0` takes it away. Where the system draws no text badge,
 * nothing shows.
 *
 * @example
 *   await setAppBadge(3);
 */
export async function setAppBadge(contents?: number) {
  const isValid = contents === undefined || (Number.isSafeInteger(contents) && contents >= 0);
  if (!isValid) {
    throw new TypeError("setAppBadge takes a whole number of 0 or more");
  }

  const text = contents === undefined ? FLAG : String(contents);
  const isCleared = contents === 0;
  await show(isCleared ? null : text);
}

/**
 * Takes the badge away.
 *
 * @example
 *   await clearAppBadge();
 */
export async function clearAppBadge() {
  await show(null);
}
