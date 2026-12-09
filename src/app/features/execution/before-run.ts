import type { PluginFeatureContext } from "#src/app/feature.js";
import { errorText } from "#src/lib/errors.js";
import type { BeforeRunOptions } from "#src/pipeline/kinds/execution/before-run.js";
import { BeforeRunMessageType } from "#src/protocol/areas/execution/before-run.js";

/**
 * Runs the before-run task the IDE names. A task that throws or returns `false` stops the run with its reason.
 *
 * @example
 * runPlugin({ features: [beforeRunFeature({ codegen: { run: () => {} } })] });
 * @param providers - The before-run tasks, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function beforeRunFeature(providers: Readonly<Record<string, Pick<BeforeRunOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) =>
    link.onMessage(BeforeRunMessageType.BEFORE_RUN_TASK, async ({ data: { provider, ...context } }) => {
      await connected;
      try {
        const task = providers[provider];
        if (task === undefined) {
          throw new Error("the entrypoint is gone");
        }

        const isRefused = (await task.run(context)) === false;
        return { problem: isRefused ? `the before-run task "${provider}" stopped the run` : null };
      } catch (error) {
        return { problem: `the before-run task "${provider}" failed: ${errorText(error)}` };
      }
    });
}
