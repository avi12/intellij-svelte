import { z } from "zod";

/**
 * `bridge` in `intellij-svelte.config.ts`:
 *
 * - `allowInternal`: lets calls into `@ApiStatus.Internal` and `@ApiStatus.OverrideOnly` members through. The IDE may
 *   change or remove those in any update, which is why the bridge refuses them until a plugin says it accepts that.
 * - `classes`: full names of classes to write typings for into `<outDir>/bridge` (from the IDE's metadata model), beyond
 *   the ones `intellij-svelte/bridge/types` already has.
 */
export const bridgeSchema = z.object({
  allowInternal: z.boolean().default(false),
  classes: z.array(z.string().min(1)).readonly().default([])
});
