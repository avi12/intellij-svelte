import type { WebGlobals } from "#src/web-apis/web-globals.js";

import { getScreenDetails } from "./screen-details.ts";

/** What this group puts where a browser has it. */
export const SCREEN_GLOBALS: WebGlobals = {
  global: {
    getScreenDetails
  },
  navigator: {}
};
