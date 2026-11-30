import type { PluginFeatureContext } from "#src/app/feature.js";
import type { DiagnosticsOptions } from "#src/pipeline/kinds/language/diagnostics.js";
import { DiagnosticsMessageType, diagnosticsSchema } from "#src/protocol/areas/language/diagnostics.js";

import { createProviderRunner } from "./provider-runner.ts";

/**
 * Answers the host's `diagnose` with the problems a provider finds.
 *
 * @param providers - The diagnostics providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function diagnosticsFeature(providers: Readonly<Record<string, Pick<DiagnosticsOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "diagnostics",
      providers
    });
    return link.onMessage(DiagnosticsMessageType.DIAGNOSE, async ({ data: { provider, ...document } }) => {
      await connected;
      return answer({
        provider,
        schema: diagnosticsSchema,
        fallback: [],
        call: ({ run }) => run(document)
      });
    });
  };
}
