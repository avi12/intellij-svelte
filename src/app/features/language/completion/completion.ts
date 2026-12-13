import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { CompletionOptions } from "#src/pipeline/kinds/language/completion/completion.js";
import { CompletionMessageType, completionResultSchema } from "#src/protocol/areas/language/completion/completion.js";
import { ProviderKind } from "#src/protocol/areas/language/document/providers.js";

import { shareImages } from "./completion-images.ts";

const WORD_BEFORE_CARET = /[\p{L}\p{N}_]*$/u;
const LONGEST_WORD = 200;

function wordStart({ text, offset }: { text: string; offset: number }) {
  const before = text.slice(Math.max(0, offset - LONGEST_WORD), offset);
  return offset - (WORD_BEFORE_CARET.exec(before)?.[0].length ?? 0);
}

/**
 * Answers the host's `complete` with a provider's suggestions; one that does
 * not say what it replaces replaces the word that ends at the caret, with its
 * label.
 *
 * @param providers - The completion providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function completionFeature(providers: Readonly<Record<string, Pick<CompletionOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "completion",
      providers,
      media: {
        link,
        refresh: ProviderKind.COMPLETION
      }
    });
    return link.onMessage(CompletionMessageType.COMPLETE, async ({ data: { provider, ...position } }) => {
      await connected;
      const defaultStart = wordStart(position);
      const schema = completionResultSchema
        .transform(result =>
          Array.isArray(result)
            ? {
                items: result,
                images: {}
              }
            : result
        )
        .transform(({ items, images }) =>
          shareImages({
            images,
            items: items.map(suggestion => ({
              ...suggestion,
              insertText: suggestion.insertText ?? suggestion.label,
              replaceStart: suggestion.replaceStart ?? defaultStart,
              replaceEnd: suggestion.replaceEnd ?? position.offset
            }))
          })
        );
      return answer({
        provider,
        schema,
        fallback: {
          items: [],
          images: {}
        },
        scope: position.path,
        call: ({ run }) => run(position)
      });
    });
  };
}
