import type { WebGlobals } from "#src/web-apis/web-globals.js";

import { caches } from "./cache-storage.ts";
import { Cache } from "./cache.ts";
import { storageManager } from "./storage-manager.ts";

/** What this group puts where a browser has it. */
export const ORIGIN_GLOBALS: WebGlobals = {
  global: {
    Cache,
    caches
  },
  navigator: {
    storage: storageManager
  }
};
