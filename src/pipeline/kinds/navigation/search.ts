import { z } from "zod";

import { sentenceOf } from "#src/lib/title.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { providerEntryModule, providerProperties, runSchema } from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import type { SearchResult } from "#src/protocol/areas/navigation/search.js";

type SearchRun = (search: { readonly query: string }) => MaybePromise<readonly SearchResult[]>;

/** What a search entrypoint says about itself: the name of its tab and what a query finds. */
const searchOptionsSchema = z.object({
  /** The tab's name in Search Everywhere; left out, the file's name in words. */
  title: z.string().min(1).optional(),
  /** Left out, the tab shows only what `omnibox` suggests. */
  run: runSchema<SearchRun>().optional()
});

/** The options of a search provider as an entrypoint writes them. */
export type SearchOptions = z.input<typeof searchOptionsSchema>;

/** The host's class: the plugin's tab of Search Everywhere. */
export const SEARCH_FACTORY_CLASS = hostClass("search.HostSearchContributorFactory");

/** The key of `intellij-svelte.properties` the host reads the search provider from. */
export const SEARCH_PROPERTY = "search";
const EXPORT_NAME = "search";

interface PlannedSearch extends PlannedProvider {
  readonly title: string;
}

function extensionsOf(planned: readonly PlannedSearch[]) {
  const [first, second] = planned;
  if (first === undefined) {
    return [];
  }

  if (second !== undefined) {
    throw new Error(
      `a plugin has one Search Everywhere tab: merge ${second.file} into ${first.file}, and return both kinds of result from its run`
    );
  }

  return element({
    name: "searchEverywhereContributor",
    attributes: {
      implementation: SEARCH_FACTORY_CLASS
    }
  });
}

/** `<name>.search.ts`: the plugin's own tab of Search Everywhere, answered as the user types. */
export const searchKind = {
  kind: "search",
  pattern: /^(?<name>[\w-]+)\.search$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: searchOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { title = sentenceOf(name) } = await readOptions();
    return {
      name,
      file,
      filePatterns: [],
      title
    };
  },
  pluginXml: planned => ({
    extensions: extensionsOf(planned)
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "searchFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: SEARCH_PROPERTY,
      planned,
      describe: ({ title }) => ({ title })
    })
} satisfies EntrypointKindDefinition<typeof searchOptionsSchema, PlannedSearch>;
