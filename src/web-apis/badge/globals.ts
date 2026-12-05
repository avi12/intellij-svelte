import type { WebGlobals } from "#src/web-apis/web-globals.js";

import { clearAppBadge, setAppBadge } from "./badge.ts";

/** What this group puts where a browser has it. */
export const BADGE_GLOBALS: WebGlobals = {
  global: {},
  navigator: {
    setAppBadge,
    clearAppBadge
  }
};
