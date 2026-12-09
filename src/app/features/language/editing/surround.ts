import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { SurroundOptions } from "#src/pipeline/kinds/language/editing/templates/surround.js";
import { PostfixMessageType, postfixResultSchema } from "#src/protocol/areas/language/editing/postfix.js";

// A template may return just the text, and nothing to leave the selection as it was.
const answerSchema = z.preprocess(
  value => (typeof value === "string" ? { text: value } : (value ?? null)),
  postfixResultSchema.nullable()
);

/**
 * Answers the host's `expandSurround` with what a Surround With template makes of the selection.
 *
 * @example
 * runPlugin({ features: [surroundFeature({ blocks: surround })] });
 * @param providers - The surround entrypoints, by name.
 * @returns The feature `runPlugin` attaches.
 */
export function surroundFeature(providers: Readonly<Record<string, Pick<SurroundOptions, "templates">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "surround",
      providers
    });
    return link.onMessage(PostfixMessageType.EXPAND_SURROUND, async ({ data }) => {
      await connected;
      const { provider, key, expression, ...position } = data;
      return answer({
        provider,
        schema: answerSchema,
        fallback: null,
        call: ({ templates }) =>
          templates[key]?.run({
            ...position,
            selection: expression
          })
      });
    });
  };
}
