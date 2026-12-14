import type { z } from "zod";

import type { RunConfigurationDefinition } from "#src/pipeline/kinds/execution/run-definition.js";
import type { IdeTests } from "#src/pipeline/kinds/execution/tests/ide-test-definition.js";
import type { TestFilesOptions } from "#src/pipeline/kinds/execution/tests/test-files.js";
import type { RunAnythingOptions } from "#src/pipeline/kinds/execution/tools/run-anything.js";
import type { ServicesOptions } from "#src/pipeline/kinds/execution/tools/services.js";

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

/**
 * Which file tests which, from `<name>.tests.ts`: Navigate > Test (Ctrl+Shift+T) opens what `findTests` returns, and
 * from a file `testPatterns` call a test, Navigate > Test Subject opens what `findSubject` returns. When nothing is
 * found, Create New Test writes the file `createTest` returns and opens it. Paths are absolute or relative to the
 * file's folder.
 *
 * @example
 * export const tests = defineTests({
 *   filePatterns: ["*.ts"],
 *   findTests: path => [path.replace(/\.ts$/u, ".test.ts")],
 *   createTest: ({ path }) => ({ path: path.replace(/\.ts$/u, ".test.ts"), text: "" })
 * });
 * @param options - The files, which of them are tests, and how to find and write them.
 * @returns The options.
 * @see https://www.jetbrains.com/help/webstorm/navigating-between-test-and-test-subject.html
 */
export function defineTests(options: TestFilesOptions) {
  return options;
}

/**
 * Commands for Run Anything (Ctrl twice), from `<name>.run-anything.ts`: typing the `prefix` (the entrypoint's name
 * by default) and a space offers what `suggest` returns for the rest, and Enter gives the command to `run`, which the
 * IDE does not wait for.
 *
 * @example
 * export const runAnything = defineRunAnything({
 *   suggest: text => ["staging", "production"].filter(target => target.startsWith(text)).map(command => ({ command })),
 *   run: command => deploy(command)
 * });
 * @param options - The prefix, the suggestions and the command to run.
 * @returns The options.
 */
export function defineRunAnything(options: RunAnythingOptions) {
  return options;
}

/**
 * A group of the Services tool window, from `<name>.services.ts`: `items` is asked when it shows and again after
 * `refreshProviders("services")`; a double click opens an item's `path`, or calls `onOpen` with the item.
 *
 * @example
 * export const services = defineServices({
 *   title: "Dev servers",
 *   items: () => servers.map(({ port }) => ({ id: String(port), label: `localhost:${port}`, icon: "AllIcons.Webreferences.Server" }))
 * });
 * @param options - The group's title, its items and what opening one does.
 * @returns The options.
 */
export function defineServices(options: ServicesOptions) {
  return options;
}
