import { defineSettings, StorageScope } from "intellij-svelte/settings";
import { z } from "zod";

// Saved with the project: the rules are the team's, not the person's
export const settings = defineSettings({
  scope: StorageScope.PROJECT,
  schema: z.object({
    isCheckingMessage: z.boolean().default(true),
    isCheckingLeftovers: z.boolean().default(true)
  })
});
