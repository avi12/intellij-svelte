import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { FormatterOptions } from "#src/pipeline/kinds/language/editing/formatter.js";
import { FormatAction, formattedSchema, FormatterMessageType } from "#src/protocol/areas/language/editing/formatter.js";

const answerSchema = z.preprocess(value => value ?? null, formattedSchema);

/**
 * Answers the host's `formatDocument` with a formatter's text.
 *
 * @example
 * runPlugin({ features: [formatterFeature({ markdown: formatter })] });
 * @param providers - The formatter entrypoints, by name.
 * @returns The feature `runPlugin` attaches.
 */
export function formatterFeature(
  providers: Readonly<Record<string, Pick<FormatterOptions, (typeof FormatAction)[keyof typeof FormatAction]>>>
) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "formatter",
      providers
    });
    return link.onMessage(
      FormatterMessageType.FORMAT_DOCUMENT,
      async ({ data: { provider, action, range, ...context } }) => {
        await connected;
        return answer({
          provider,
          schema: answerSchema,
          fallback: null,
          call(formatter) {
            if (action !== FormatAction.SELECTION) {
              return formatter[action]?.(context);
            }

            return range === undefined
              ? null
              : formatter.formatRange?.({
                  ...context,
                  ...range
                });
          }
        });
      }
    );
  };
}
