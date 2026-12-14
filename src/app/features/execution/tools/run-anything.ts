import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { RunAnythingOptions } from "#src/pipeline/kinds/execution/tools/run-anything.js";
import { RunAnythingMessageType, runAnythingSuggestionsSchema } from "#src/protocol/areas/execution/run-anything.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";

// A command may build or deploy for long: it is reported as stuck only after a day
const RUN_TIMEOUT_MS = 86_400_000;

/**
 * Answers the host's `runAnythingSuggest` with a provider's `suggest`, and runs its `run` for `runAnythingRun`.
 *
 * @example
 * runPlugin({ features: [runAnythingFeature({ deploy: { run: command => deploy(command) } })] });
 * @param providers - The Run Anything providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function runAnythingFeature(providers: Readonly<Record<string, Pick<RunAnythingOptions, "suggest" | "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "run-anything",
      providers
    });
    const runCommand = createProviderRunner({
      kind: "run-anything",
      providers,
      timeoutMs: RUN_TIMEOUT_MS
    });
    const stops = [
      link.onMessage(RunAnythingMessageType.RUN_ANYTHING_SUGGEST, async ({ data: { provider, text } }) => {
        await connected;
        return answer({
          provider,
          schema: runAnythingSuggestionsSchema,
          fallback: [],
          async call({ suggest }) {
            return (await suggest?.(text)) ?? [];
          }
        });
      }),
      link.onMessage(RunAnythingMessageType.RUN_ANYTHING_RUN, async ({ data: { provider, command } }) => {
        await connected;
        await runCommand({
          provider,
          schema: nothingSchema,
          fallback: null,
          async call({ run }) {
            await run(command);
            return null;
          }
        });
      })
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  };
}
