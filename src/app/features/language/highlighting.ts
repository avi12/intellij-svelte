import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import type { HighlightingOptions } from "#src/pipeline/kinds/language/insight/highlighting.js";
import { HighlightingMessageType, highlightsSchema } from "#src/protocol/areas/language/insight/highlighting.js";
import { TEXT_ATTRIBUTES_KEYS } from "#src/theme/generated/theme-keys.js";

import { createProviderRunner } from "./provider-runner.ts";

// A provider with nothing to paint may return nothing at all.
const answerSchema = z.preprocess(value => value ?? [], highlightsSchema);

const IDE_KEYS: ReadonlySet<string> = new Set(TEXT_ATTRIBUTES_KEYS);

/** The stretches as `run` returned them, or an error naming a style that is neither declared nor one of the IDE's keys. */
function checkedStyles({
  found,
  styles = {}
}: {
  found: readonly { readonly style: string }[] | null | undefined;
  styles: HighlightingOptions["styles"];
}) {
  const unknown = found?.find(({ style }) => !(style in styles) && !IDE_KEYS.has(style));
  if (unknown !== undefined) {
    throw new Error(
      `painted in the style "${unknown.style}", which is not in its styles nor one of the IDE's keys: add it to styles`
    );
  }

  return found;
}

/**
 * Answers the host's `highlighting` with the stretches a provider paints in a document, each in one of its styles or
 * one of the IDE's keys.
 *
 * @example
 * runPlugin({ features: [highlightingFeature({ tasks: { run: () => [{ start: 0, end: 4, style: "DEFAULT_KEYWORD" }] } })] });
 * // the host asks { provider: "tasks", path, text, ... } and paints 0..4 as a keyword
 * @param providers - The highlighting providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function highlightingFeature(providers: Readonly<Record<string, Pick<HighlightingOptions, "run" | "styles">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "highlighting",
      providers
    });
    return link.onMessage(HighlightingMessageType.HIGHLIGHTING, async ({ data: { provider, ...document } }) => {
      await connected;
      return answer({
        provider,
        schema: answerSchema,
        fallback: [],
        call: async ({ run, styles }) =>
          checkedStyles({
            found: await run(document),
            styles
          })
      });
    });
  };
}
