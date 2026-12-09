import type { WebGlobals } from "#src/web-apis/web-globals.js";

import { IdleDetector } from "./environment/idle-detector.ts";
import { addEventListener, removeEventListener } from "./environment/page-hide.ts";
import { userAgentData } from "./environment/user-agent-data.ts";

/** `IdleDetector`, the `pagehide` listeners and `navigator.userAgentData`, where a browser has them. */
export const RUNTIME_GLOBALS: WebGlobals = {
  global: {
    IdleDetector,
    addEventListener,
    removeEventListener
  },
  navigator: {
    userAgentData
  }
};
