import type { WebGlobals } from "#src/web-apis/web-globals.js";

import { EventSource } from "./event-source.ts";
import { fetch } from "./fetch.ts";

/** What this group puts where a browser has it. */
export const NETWORK_GLOBALS: WebGlobals = {
  global: {
    EventSource,
    fetch
  },
  navigator: {}
};
