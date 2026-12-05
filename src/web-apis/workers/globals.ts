import type { WebGlobals } from "#src/web-apis/web-globals.js";

import { Worker } from "./worker.ts";

/** What this group puts where a browser has it. */
export const WORKER_GLOBALS: WebGlobals = {
  global: {
    Worker
  },
  navigator: {}
};
