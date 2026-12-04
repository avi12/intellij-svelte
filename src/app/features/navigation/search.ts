import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { SearchOptions } from "#src/pipeline/kinds/navigation/search.js";
import { searchAnswerSchema, SearchMessageType } from "#src/protocol/areas/navigation/search.js";
import { omniboxResults } from "#src/web-apis/panels/omnibox.js";

/**
 * Answers the host's `search` with what the Search Everywhere provider finds for a query.
 *
 * @example
 * runPlugin({ features: [searchFeature({ notes: { run: () => [] } })] });
 * @param providers - The search provider, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function searchFeature(providers: Readonly<Record<string, Pick<SearchOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "search",
      providers
    });
    return link.onMessage(SearchMessageType.SEARCH, async ({ data: { provider, query } }) => {
      await connected;
      return answer({
        provider,
        schema: searchAnswerSchema,
        fallback: [],
        async call({ run }) {
          const [suggestions, found = []] = await Promise.all([omniboxResults(query), run?.({ query })]);
          return [...suggestions, ...found];
        }
      });
    });
  };
}
