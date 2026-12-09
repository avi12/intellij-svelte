import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { PostfixOptions } from "#src/pipeline/kinds/language/editing/templates/postfix.js";
import { PostfixMessageType, postfixResultSchema } from "#src/protocol/areas/language/editing/postfix.js";

// A template may return just the text, and nothing to leave the expression as it was.
const answerSchema = z.preprocess(
  value => (typeof value === "string" ? { text: value } : (value ?? null)),
  postfixResultSchema.nullable()
);

/**
 * Answers the host's `expandPostfix` with what a template makes of the expression before it.
 *
 * @example
 * runPlugin({ features: [postfixFeature({ snippets: postfix })] });
 * @param providers - The postfix entrypoints, by name.
 * @returns The feature `runPlugin` attaches.
 */
export function postfixFeature(providers: Readonly<Record<string, Pick<PostfixOptions, "templates">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "postfix",
      providers
    });
    return link.onMessage(PostfixMessageType.EXPAND_POSTFIX, async ({ data: { provider, key, ...context } }) => {
      await connected;
      return answer({
        provider,
        schema: answerSchema,
        fallback: null,
        call: ({ templates }) => templates[key]?.run(context)
      });
    });
  };
}
