import type { z } from "zod";

import type { RunConfigurationDefinition } from "#src/pipeline/kinds/execution/run-definition.js";
import type { IdeTests } from "#src/pipeline/kinds/execution/tests/ide-test-definition.js";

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

/**
 * Tests of the plugin itself, from `<name>.ide-test.ts`: `intellij-svelte test` runs them in a real IDE with the
 * plugin installed (`--watch` reruns a file as you edit it). Assert with `node:assert`.
 *
 * @example
 * export const ideTests = defineIdeTests({
 *   "suggests TODO": async ({ openFile }) => {
 *     const file = await openFile({ name: "a.todo", text: "TO<caret>" });
 *     assert.ok((await file.complete()).includes("TODO"));
 *   }
 * });
 */
export function defineIdeTests(tests: IdeTests) {
  return tests;
}
