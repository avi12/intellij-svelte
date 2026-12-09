import type { PluginFeatureContext } from "#src/app/feature.js";
import type { ReferencesOptions } from "#src/pipeline/kinds/language/insight/references.js";
import { ReferencesMessageType, referencesSchema } from "#src/protocol/areas/language/insight/references.js";

import { createProviderRunner } from "./provider-runner.ts";

/**
 * Answers the host's `references` with the links a provider finds in a document.
 *
 * @param providers - The references providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function referencesFeature(providers: Readonly<Record<string, Pick<ReferencesOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "references",
      providers
    });
    return link.onMessage(ReferencesMessageType.REFERENCES, async ({ data: { provider, ...document } }) => {
      await connected;
      return answer({
        provider,
        schema: referencesSchema,
        fallback: [],
        call: ({ run }) => run(document)
      });
    });
  };
}
