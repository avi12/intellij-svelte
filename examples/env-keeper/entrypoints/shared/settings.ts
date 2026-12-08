import { defineSettings } from "intellij-svelte/settings";
import { z } from "zod";

// One typed object that the settings page and the table editor both read
export const settings = defineSettings({
  schema: z.object({
    isMasking: z.boolean().default(true)
  })
});
