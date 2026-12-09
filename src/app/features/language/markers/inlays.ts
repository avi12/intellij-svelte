import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { InlaysOptions } from "#src/pipeline/kinds/language/insight/inlays.js";
import { InlaysMessageType, inlaysSchema } from "#src/protocol/areas/language/insight/inlays.js";

/**
 * Answers the host's `inlays` with the pictures a provider puts in a document.
 *
 * @param providers - The inlays providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function inlaysFeature(providers: Readonly<Record<string, Pick<InlaysOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "inlays",
      providers
    });
    return link.onMessage(InlaysMessageType.INLAYS, async ({ data: { provider, ...document } }) => {
      await connected;
      return answer({
        provider,
        schema: inlaysSchema,
        fallback: [],
        call: ({ run }) => run(document)
      });
    });
  };
}
