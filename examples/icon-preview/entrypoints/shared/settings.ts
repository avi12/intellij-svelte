import { defineSettings } from "intellij-svelte/settings";
import { z } from "zod";

// What the user chooses on Settings > Icon preview; the providers read it when they run, the page edits it
export const settings = defineSettings({
  schema: z.object({
    isLoadingRemote: z.boolean().default(true),
    isReadingOutsideProject: z.boolean().default(false)
  })
});
