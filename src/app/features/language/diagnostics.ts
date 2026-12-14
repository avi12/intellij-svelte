import type { PluginFeatureContext } from "#src/app/feature.js";
import type { DiagnosticsOptions } from "#src/pipeline/kinds/language/insight/diagnostics.js";
import { describeOptions } from "#src/pipeline/kinds/language/insight/inspection-options.js";
import { DiagnosticsMessageType, diagnosticsSchema } from "#src/protocol/areas/language/insight/diagnostics.js";

import { trackFixCommands } from "./fixes.ts";
import { createProviderRunner } from "./provider-runner.ts";

/**
 * Answers the host's `diagnose` with the problems a provider finds, each fix's `command` kept for `fixCommand`.
 *
 * @param providers - The diagnostics providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function diagnosticsFeature(providers: Readonly<Record<string, Pick<DiagnosticsOptions, "options" | "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "diagnostics",
      providers
    });
    return link.onMessage(
      DiagnosticsMessageType.DIAGNOSE,
      async ({ data: { provider, options: chosen, ...document } }) => {
        await connected;
        return answer({
          provider,
          schema: diagnosticsSchema,
          fallback: [],
          async call({ options, run }) {
            const toWire = trackFixCommands(`diagnostics:${provider}:${document.path}`);
            const found = await run({
              ...document,
              options: {
                ...Object.fromEntries(describeOptions(options).map(({ key, value }) => [key, value])),
                ...chosen
              }
            });
            return found.map(({ fixes, ...diagnostic }) =>
              fixes === undefined
                ? diagnostic
                : {
                    ...diagnostic,
                    fixes: fixes.map(toWire)
                  }
            );
          }
        });
      }
    );
  };
}
