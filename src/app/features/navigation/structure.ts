import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { StructureOptions } from "#src/pipeline/kinds/navigation/structure.js";
import { DocumentSymbolsMessageType, documentSymbolsSchema } from "#src/protocol/areas/navigation/document-symbols.js";

/**
 * Answers the host's `documentSymbols` with the outline a provider makes of a document.
 *
 * @example
 * runPlugin({ features: [structureFeature({ headings: { run: () => [] } })] });
 * @param providers - The structure providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function structureFeature(providers: Readonly<Record<string, Pick<StructureOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "structure",
      providers
    });
    return link.onMessage(DocumentSymbolsMessageType.DOCUMENT_SYMBOLS, async ({ data: { provider, ...document } }) => {
      await connected;
      return answer({
        provider,
        schema: documentSymbolsSchema,
        fallback: [],
        call: ({ run }) => run(document)
      });
    });
  };
}
