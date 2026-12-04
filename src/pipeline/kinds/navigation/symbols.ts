import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { providerEntryModule, providerProperties, runSchema } from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import type { WorkspaceSymbol } from "#src/protocol/areas/navigation/workspace-symbols.js";

type SymbolsRun = () => MaybePromise<readonly WorkspaceSymbol[]>;

/** What a symbols entrypoint says about itself: every name it knows. */
const symbolsOptionsSchema = z.object({
  /** Asked again after a file changes, and after `refreshProviders("symbols")`. */
  run: runSchema<SymbolsRun>()
});

/** The options of a symbols provider as an entrypoint writes them. */
export type SymbolsOptions = z.input<typeof symbolsOptionsSchema>;

/** The host's classes: one contributor for each of Go to Class, Symbol and File. */
export const GOTO_CLASS_CONTRIBUTOR_CLASS = hostClass("symbols.HostGotoClassContributor");
export const GOTO_SYMBOL_CONTRIBUTOR_CLASS = hostClass("symbols.HostGotoSymbolContributor");
export const GOTO_FILE_CONTRIBUTOR_CLASS = hostClass("symbols.HostGotoFileContributor");

/** The key of `intellij-svelte.properties` the host reads the symbols providers from. */
export const SYMBOLS_PROPERTY = "symbols";
const EXPORT_NAME = "symbols";

const CONTRIBUTORS = [
  ["gotoClassContributor", GOTO_CLASS_CONTRIBUTOR_CLASS],
  ["gotoSymbolContributor", GOTO_SYMBOL_CONTRIBUTOR_CLASS],
  ["gotoFileContributor", GOTO_FILE_CONTRIBUTOR_CLASS]
] as const;

/** `<name>.symbols.ts`: names the IDE's Go to Class, Symbol and File find, and Search Everywhere with them. */
export const symbolsKind = {
  kind: "symbols",
  pattern: /^(?<name>[\w-]+)\.symbols$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: symbolsOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    await readOptions();
    return {
      name,
      file,
      filePatterns: []
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : CONTRIBUTORS.flatMap(([name, implementation]) =>
            element({
              name,
              attributes: {
                implementation
              }
            })
          )
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "symbolsFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: SYMBOLS_PROPERTY,
      planned
    })
} satisfies EntrypointKindDefinition<typeof symbolsOptionsSchema, PlannedProvider>;
