import { z } from "zod";

import { PackageManager } from "./scripts.ts";

/** What each run configuration saves; a new one starts with the defaults. */
export const options = z.object({
  script: z.string().default(""),
  packageManager: z.enum(PackageManager).default(PackageManager.NPM)
});

export type Options = z.output<typeof options>;
