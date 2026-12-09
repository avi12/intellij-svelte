import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { MarkersOptions } from "#src/pipeline/kinds/editor/line-markers.js";
import { LineMarkersMessageType, lineMarkersSchema } from "#src/protocol/areas/editor/markers/line-markers.js";

const answerSchema = z.preprocess(value => value ?? [], lineMarkersSchema);

/**
 * Answers the host's `lineMarkers` with a provider's gutter icons for a document.
 *
 * @example
 * runPlugin({ features: [markersFeature({ links: { run: () => [{ offset: 0 }] } })] });
 * @param providers - The line marker providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function markersFeature(providers: Readonly<Record<string, Pick<MarkersOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "markers",
      providers
    });
    return link.onMessage(LineMarkersMessageType.LINE_MARKERS, async ({ data: { provider, ...document } }) => {
      await connected;
      return answer({
        provider,
        schema: answerSchema,
        fallback: [],
        call: ({ run }) => run(document)
      });
    });
  };
}
