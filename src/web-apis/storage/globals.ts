import type { WebGlobals } from "#src/web-apis/web-globals.js";

import { credentials, PasswordCredential } from "./services/credentials.ts";

/** What this group puts where a browser has it. */
export const STORAGE_GLOBALS: WebGlobals = {
  global: {
    PasswordCredential
  },
  navigator: {
    credentials
  }
};
