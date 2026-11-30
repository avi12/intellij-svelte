import { defineSettings } from "intellij-svelte/settings";
import { z } from "zod";

// One typed object for the whole plugin: the settings page, the toggle action and the tool window all read this
export const settings = defineSettings({
  schema: z.object({
    isShowingDone: z.boolean().default(true)
  })
});
