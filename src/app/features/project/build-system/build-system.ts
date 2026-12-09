import { resolve } from "node:path";

import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import type { BuildSystemOptions } from "#src/pipeline/kinds/project/build-system.js";
import {
  BuildProblemSeverity,
  buildProjectSchema,
  BuildSystemMessageType
} from "#src/protocol/areas/project/build-system.js";
import type { BuildTaskRun } from "#src/protocol/areas/project/build-system.js";

import { createStepRunner } from "./build-steps.ts";
import type { StepSink } from "./build-steps.ts";

type Providers = Readonly<Record<string, Pick<BuildSystemOptions, "resolve" | "run">>>;

async function resolveProject({
  providers,
  provider,
  projectPath
}: {
  providers: Providers;
  provider: string;
  projectPath: string;
}) {
  const found = providers[provider];
  if (found === undefined) {
    return { error: missing(provider) };
  }

  try {
    const parsed = buildProjectSchema.safeParse(await found.resolve({ projectPath }));
    return parsed.success
      ? { project: parsed.data }
      : { error: `resolve() of "${provider}" returned an invalid project:\n${z.prettifyError(parsed.error)}` };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

function missing(provider: string) {
  return `The build system "${provider}" is not part of the running plugin: build it again`;
}

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

/** Runs the tasks one after the other, and says why the run failed instead of throwing. */
async function runTasks({
  providers,
  provider,
  tasks,
  context,
  sink
}: {
  providers: Providers;
  provider: string;
  tasks: readonly string[];
  context: Pick<BuildTaskRun, "args" | "env" | "projectPath" | "signal">;
  sink: StepSink;
}) {
  const found = providers[provider];
  if (found === undefined) {
    return { error: missing(provider) };
  }

  if (found.run === undefined) {
    return { error: `The build system "${provider}" cannot run tasks: give defineBuildSystem a run function` };
  }

  const { runStep } = createStepRunner({
    sink,
    signal: context.signal
  });
  try {
    for (const task of tasks) {
      context.signal.throwIfAborted();
      // Each task is a node of the Build tree, which its own steps hang under
      await runStep({
        title: task,
        parentId: null,
        work: step =>
          found.run?.({
            ...context,
            task,
            write: step.write,
            writeError: step.writeError,
            problem: step.problem,
            step: options => step.step(options)
          })
      });
    }

    return { error: null };
  } catch (error) {
    return { error: messageOf(error) };
  }
}

/**
 * Answers the host's `resolveBuildProject` with a build system entrypoint's project, and runs its tasks on
 * `runBuildTasks`. A failure is answered, not thrown, so the IDE's sync and run views say why.
 *
 * @example
 * runPlugin({ features: [buildSystemFeature({ notes: buildSystem })] });
 * @param providers - The build system entrypoints, by name.
 * @returns The feature `runPlugin` attaches.
 */
export function buildSystemFeature(providers: Providers) {
  return ({ link, connected }: PluginFeatureContext) => {
    const running = new Map<string, AbortController>();
    const listeners = [
      link.onMessage(BuildSystemMessageType.RESOLVE_BUILD_PROJECT, async ({ data }) => {
        await connected;
        return resolveProject({
          providers,
          ...data
        });
      }),
      link.onMessage(BuildSystemMessageType.RUN_BUILD_TASKS, async ({ data }) => {
        const { runId, provider, tasks, args, env, projectPath } = data;
        const controller = new AbortController();
        // Before anything is awaited, so a stop that follows right away finds it
        running.set(runId, controller);
        const sink: StepSink = {
          problem: ({ stepId, message, path, line = 0, column = 0, severity = BuildProblemSeverity.ERROR, detail }) =>
            link.notify(BuildSystemMessageType.BUILD_TASK_PROBLEM, {
              runId,
              stepId,
              message,
              path: resolve(projectPath, path),
              line,
              column,
              severity,
              detail: detail ?? null
            }),
          step: update =>
            link.notify(BuildSystemMessageType.BUILD_TASK_STEP, {
              runId,
              ...update
            }),
          output: ({ stepId, text, isError }) =>
            link.notify(BuildSystemMessageType.BUILD_TASK_OUTPUT, {
              runId,
              stepId,
              text,
              isError
            })
        };

        try {
          await connected;
          return await runTasks({
            providers,
            provider,
            tasks,
            sink,
            context: {
              args,
              env,
              projectPath,
              signal: controller.signal
            }
          });
        } finally {
          running.delete(runId);
        }
      }),
      link.onMessage(BuildSystemMessageType.CANCEL_BUILD_TASKS, ({ data: { runId } }) => {
        running.get(runId)?.abort();
      })
    ];

    return () => {
      for (const controller of running.values()) {
        controller.abort();
      }

      for (const stop of listeners) {
        stop();
      }
    };
  };
}
