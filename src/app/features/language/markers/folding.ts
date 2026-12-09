import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { FoldingOptions } from "#src/pipeline/kinds/editor/folding.js";
import { FoldingMessageType, foldingRangesSchema } from "#src/protocol/areas/editor/markers/folding.js";

const answerSchema = z.preprocess(value => value ?? [], foldingRangesSchema);

/**
 * Answers the host's `foldingRanges` with the ranges a provider lets the editor fold.
 *
 * @example
 * runPlugin({ features: [foldingFeature({ sections: { run: () => [{ start: 0, end: 10 }] } })] });
 * @param providers - The folding providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function foldingFeature(providers: Readonly<Record<string, Pick<FoldingOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "folding",
      providers
    });
    return link.onMessage(FoldingMessageType.FOLDING_RANGES, async ({ data: { provider, ...document } }) => {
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
