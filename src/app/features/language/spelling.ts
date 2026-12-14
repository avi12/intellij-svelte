import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { SpellingOptions } from "#src/pipeline/kinds/language/spelling.js";
import { SpellingMessageType, spellingRangesSchema } from "#src/protocol/areas/language/insight/spelling.js";

const answerSchema = z.preprocess(value => value ?? {}, spellingRangesSchema);
const EVERYWHERE = {
  check: null,
  ignore: []
};

/**
 * Answers the host's `spellingRanges` with where a provider lets the spellchecker look in a document.
 *
 * @example
 * runPlugin({ features: [spellingFeature({ prose: { run: ({ text }) => ({ ignore: [{ start: 0, end: 4 }] }) } })] });
 * // the first four characters are never spellchecked
 * @param providers - The spelling providers with a `run`, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function spellingFeature(providers: Readonly<Record<string, Pick<SpellingOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "spelling",
      providers
    });
    return link.onMessage(SpellingMessageType.SPELLING_RANGES, async ({ data: { provider, ...document } }) => {
      await connected;
      return answer({
        provider,
        schema: answerSchema,
        fallback: EVERYWHERE,
        call: ({ run }) => run?.(document)
      });
    });
  };
}
