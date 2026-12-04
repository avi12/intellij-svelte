import type { z } from "zod";

import type { RunConfigurationDefinition } from "#src/pipeline/kinds/execution/run-definition.js";

/**
 * A type of run configuration, from `<name>.run.ts`; only `run` is required. The options are persisted with each
 * configuration and typed everywhere; `editor` is a Svelte component bound to them; `producer` offers
 * configurations for files; the output of what `run` names shows in the Run tool window.
 *
 * @example
 * export const runConfiguration = defineRunConfiguration({
 *   options: z.object({ script: z.string().default("dev") }),
 *   run: ({ options }) => ({ command: "npm", args: ["run", options.script] })
 * });
 * @see https://plugins.jetbrains.com/docs/intellij/run-configurations.html
 */
export function defineRunConfiguration<Schema extends z.ZodObject>(definition: RunConfigurationDefinition<Schema>) {
  return definition;
}
