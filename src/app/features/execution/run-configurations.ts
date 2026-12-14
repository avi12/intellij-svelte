import { readFile } from "node:fs/promises";
import path from "node:path";

import type { Component } from "svelte";
import { writable } from "svelte/store";
import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { trackEmbedClose } from "#src/ide/editor/embeds/embed-closes.js";
import { parseLcov } from "#src/ide/editor/highlights/coverage.js";
import { runConfigurationSchema } from "#src/pipeline/kinds/execution/run-definition.js";
import type { RunConfiguration } from "#src/pipeline/kinds/execution/run-definition.js";
import { testLocationUrl } from "#src/pipeline/kinds/execution/tests/test-results.js";
import { RUN_EDITOR_SURFACE_PREFIX, runCommandSchema } from "#src/protocol/areas/execution/run.js";
import { RunMessageType } from "#src/protocol/areas/execution/run.js";
import { TestingMessageType } from "#src/protocol/areas/execution/testing.js";
import { ProvidersMessageType } from "#src/protocol/areas/language/document/providers.js";

import { attachDebugging } from "./debug-sessions.ts";
import { createTestOutput } from "./tests/test-output.ts";

type Options = Record<string, unknown>;

const jsonOptionsSchema = z.record(z.string(), z.json());

/** The definitions of the running plugin, by run type: read as the IDE asks, so a replaced one is the next answer. */
const registry = new Map<string, RunConfiguration>();

/** Has the IDE read the run icons again; set while the feature is attached. */
let askAgain: (() => void) | undefined;

function checked({ type, definition }: { type: string; definition: unknown }) {
  const parsed = runConfigurationSchema.safeParse(definition);
  if (!parsed.success) {
    throw new Error(`${type}.run: ${z.prettifyError(parsed.error)}`);
  }

  return parsed.data;
}

function definitionOf(type: string) {
  const definition = registry.get(type);
  if (!definition) {
    throw new Error(`no run configuration "${type}" is registered: is there a ${type}.run.ts entrypoint?`);
  }

  return definition;
}

/** The stored options checked by the schema: one that no longer fits takes its default, the others are kept. */
function readOptions({ schema, stored }: { schema: z.ZodObject; stored: Options }) {
  const parsed = schema.safeParse(stored);
  if (parsed.success) {
    return parsed.data;
  }

  const unfit = new Set(parsed.error.issues.map(issue => String(issue.path[0])));
  const kept = schema.safeParse(Object.fromEntries(Object.entries(stored).filter(([key]) => !unfit.has(key))));
  return kept.success ? kept.data : schema.parse({});
}

function problemOf({ definition, options }: { definition: RunConfiguration; options: Options }) {
  const parsed = definition.options.safeParse(options);
  return parsed.success ? (definition.validate?.(parsed.data) ?? null) : z.prettifyError(parsed.error);
}

/**
 * Swaps one edited run configuration into the running plugin; what is open and the other types stay. The build
 * lists this in the generated entry of a development run; plugin code never calls it.
 *
 * @param options - The run type, and the new definition, or nothing when the edited module did not load, which keeps
 *   the one before it.
 * @example
 *   replaceRunConfigurationInDevelopment({ type: "script", definition: module?.runConfiguration });
 */
export function replaceRunConfigurationInDevelopment({ type, definition }: { type: string; definition: unknown }) {
  if (definition === undefined) {
    return;
  }

  registry.set(
    type,
    checked({
      type,
      definition
    })
  );
  console.error(`[hot] run configuration ${type} replaced`);
  askAgain?.();
}

/**
 * Answers the IDE's questions about run configurations and mounts their editors. The build lists this in the
 * generated entry for the `.run.ts` entrypoints; plugin code never calls it.
 *
 * @param definitions - The export of each `.run.ts` file, by the file's name.
 * @returns The feature `runPlugin` attaches.
 * @example
 *   runPlugin({ features: [runConfigurationsFeature({ script: runConfiguration })] });
 */
export function runConfigurationsFeature(definitions: Readonly<Record<string, unknown>>) {
  return (context: PluginFeatureContext) => {
    const { link, connected, surfaceResolvers } = context;
    const editors = new Map<string, (stored: Options) => void>();
    registry.clear();
    for (const [type, definition] of Object.entries(definitions)) {
      registry.set(
        type,
        checked({
          type,
          definition
        })
      );
    }

    async function openEditor(surface: string) {
      const { type, options: stored } = await link.sendMessage(RunMessageType.READ_RUN_EDITOR, { surface });
      const definition = definitionOf(type);
      const { editor, options: schema } = definition;
      if (!editor) {
        return undefined;
      }

      const store = writable(
        readOptions({
          schema,
          stored
        })
      );
      // What the host sets (opening, Reset) is not an edit of the user's
      let isFromHost = true;
      function report(options: Options) {
        const current = definitionOf(type);
        link.notify(RunMessageType.CHANGE_RUN_EDITOR, {
          surface,
          options: jsonOptionsSchema.parse(options),
          problem: problemOf({
            definition: current,
            options
          }),
          isEdit: !isFromHost
        });
      }

      const unsubscribe = store.subscribe(report);
      isFromHost = false;
      editors.set(surface, next => {
        isFromHost = true;
        store.set(
          readOptions({
            schema: definitionOf(type).options,
            stored: next
          })
        );
        isFromHost = false;
      });
      trackEmbedClose({
        surface,
        onClose() {
          unsubscribe();
          editors.delete(surface);
        }
      });
      const component = editor;
      function bound(...[internals]: Parameters<Component>) {
        return component(internals, { options: store });
      }

      return bound;
    }

    function resolveEditor(surface: string) {
      return surface.startsWith(RUN_EDITOR_SURFACE_PREFIX) ? openEditor(surface) : undefined;
    }

    surfaceResolvers.add(resolveEditor);
    const detachDebugging = attachDebugging({
      context,
      definitionOf
    });
    askAgain = () => link.notify(ProvidersMessageType.REFRESH_PROVIDERS, {});
    const testOutput = createTestOutput();
    const listeners = [
      link.onMessage(RunMessageType.READ_COVERAGE, async ({ data: { path: report, projectPath } }) => ({
        files: parseLcov(await readFile(report, "utf8")).map(({ path: file, lines }) => ({
          path: path.resolve(projectPath ?? path.dirname(report), file),
          lines: [...lines]
        }))
      })),
      link.onMessage(
        RunMessageType.RUN_COMMAND,
        async ({ data: { type, options: stored, projectPath, failed, isCoverage } }) => {
          await connected;
          const definition = definitionOf(type);
          const options = readOptions({
            schema: definition.options,
            stored
          });
          const problem = definition.validate?.(options);
          if (problem !== undefined) {
            throw new Error(problem);
          }

          const context = {
            options,
            projectPath
          };
          const rerun = failed && definition.tests?.rerunFailed;
          const coverage = isCoverage === true ? definition.coverage : undefined;
          const command = runCommandSchema.parse(
            await (rerun
              ? rerun({
                  ...context,
                  failed
                })
              : (coverage?.run ?? definition.run)(context))
          );
          if (!coverage) {
            return command;
          }

          const folder = command.cwd ?? projectPath ?? process.cwd();
          return {
            ...command,
            coverageReport: path.resolve(folder, await coverage.report(context))
          };
        }
      ),
      link.onMessage(
        TestingMessageType.READ_TEST_OUTPUT,
        async ({ data: { type, options: stored, projectPath, ...chunk } }) => {
          await connected;
          const { tests, options: schema } = definitionOf(type);
          return {
            output: testOutput.read({
              ...chunk,
              createReporter() {
                const options = readOptions({
                  schema,
                  stored
                });
                return (
                  tests?.reporter?.({
                    options,
                    projectPath
                  }) ?? (() => undefined)
                );
              }
            })
          };
        }
      ),
      link.onMessage(RunMessageType.PRODUCE_RUN_CONFIGURATION, async ({ data: { type, path, projectPath } }) => {
        await connected;
        const { producer, options: schema } = definitionOf(type);
        const produced = await producer?.produce({
          path,
          projectPath
        });
        if (!produced) {
          return { produced: null };
        }

        return {
          produced: {
            name: produced.name,
            options: jsonOptionsSchema.parse(schema.parse(produced.options ?? {}))
          }
        };
      }),
      link.onMessage(RunMessageType.RUN_GUTTER, async ({ data: { type, path, text, projectPath } }) => {
        await connected;
        const { gutter, options: schema } = definitionOf(type);
        const found =
          (await gutter?.run({
            path,
            text,
            projectPath
          })) ?? [];
        return {
          items: found.map(({ offset, name, options, test }) => ({
            offset,
            name,
            options: jsonOptionsSchema.parse(schema.parse(options ?? {})),
            ...(test && {
              testUrl: testLocationUrl({
                file: path,
                test
              })
            })
          }))
        };
      }),
      link.onMessage(RunMessageType.RESET_RUN_EDITOR, ({ data: { surface, options } }) => {
        editors.get(surface)?.(options);
      })
    ];

    return () => {
      detachDebugging();
      surfaceResolvers.delete(resolveEditor);
      askAgain = undefined;
      editors.clear();
      for (const stop of listeners) {
        stop();
      }
    };
  };
}
