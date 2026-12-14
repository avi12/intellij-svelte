import { z } from "zod";

import { sentenceOf } from "#src/lib/title.js";
import { HostPlace } from "#src/manifest/files.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, SEARCH_EVERYWHERE_MODULES } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { providerEntryModule, providerProperties, runSchema } from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import type { SearchResult } from "#src/protocol/areas/navigation/search.js";
import { generatedClass, kotlinFile, kotlinString, pascalCase } from "#src/shims/kotlin.js";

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

/** The host's classes each search entrypoint's generated classes extend: its items, and its tab. */
const SEARCH_ITEMS_BASE = hostClass("search.HostSearchItemsProviderFactory");
const SEARCH_TAB_BASE = hostClass("search.HostSearchTabFactory");

/** The key of `intellij-svelte.properties` the host reads the search provider from. */
export const SEARCH_PROPERTY = "search";
const EXPORT_NAME = "search";

interface PlannedSearch extends PlannedProvider {
  readonly title: string;
}

/** The classes of one entrypoint: a descriptor entry cannot tell a shared class which entrypoint it is. */
function classesOf(name: string) {
  return {
    items: `${pascalCase(name)}SearchItemsProviderFactory`,
    tab: `${pascalCase(name)}SearchTabFactory`
  };
}

function subclass({ name, base, provider }: { name: string; base: string; provider: string }) {
  return kotlinFile({
    name,
    imports: [base],
    declaration: [
      "/** A Search Everywhere tab of the plugin, generated from its `.search` entrypoint; do not edit. */",
      `class ${name} : ${base.split(".").at(-1) ?? base}(${kotlinString(provider)})`
    ]
  });
}

/**
 * `<name>.search.ts`: a tab of the plugin's own in Search Everywhere, answered as the user types; its results show in
 * the All tab too. A plugin has as many tabs as it has search entrypoints.
 */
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
    modules: SEARCH_EVERYWHERE_MODULES,
    extensions: planned.flatMap(({ name }) => {
      const { items, tab } = classesOf(name);
      return [
        ...element({
          name: "searchEverywhere.itemsProviderFactory",
          attributes: {
            implementation: generatedClass(items)
          }
        }),
        ...element({
          name: "searchEverywhere.tabFactory",
          attributes: {
            implementation: generatedClass(tab)
          }
        })
      ];
    })
  }),
  hostFiles: planned =>
    Object.fromEntries(
      planned.flatMap(({ name }) => {
        const { items, tab } = classesOf(name);
        return [
          subclass({
            name: items,
            base: SEARCH_ITEMS_BASE,
            provider: name
          }),
          subclass({
            name: tab,
            base: SEARCH_TAB_BASE,
            provider: name
          })
        ].map(({ path, text }) => [`${HostPlace.KOTLIN}/${path}`, { content: text }]);
      })
    ),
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
