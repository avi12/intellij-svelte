import { defineSettings, StorageScope } from "intellij-svelte/settings";
import { z } from "zod";

import { PackageManager } from "./scripts.ts";

// Saved per project: one repository uses bun, the next npm
export const settings = defineSettings({
  scope: StorageScope.PROJECT,
  schema: z.object({
    packageManager: z.enum(PackageManager).default(PackageManager.NPM),
    lastScript: z.string().default("")
  })
});
