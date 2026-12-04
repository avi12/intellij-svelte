import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { SymbolsOptions } from "#src/pipeline/kinds/navigation/symbols.js";
import {
  WorkspaceSymbolsMessageType,
  workspaceSymbolsSchema
} from "#src/protocol/areas/navigation/workspace-symbols.js";

/**
 * Answers the host's `workspaceSymbols` with every name a provider knows.
 *
 * @example
 * runPlugin({ features: [symbolsFeature({ notes: { run: () => [] } })] });
 * @param providers - The symbols providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function symbolsFeature(providers: Readonly<Record<string, Pick<SymbolsOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "symbols",
      providers
    });
    return link.onMessage(WorkspaceSymbolsMessageType.WORKSPACE_SYMBOLS, async ({ data: { provider } }) => {
      await connected;
      return answer({
        provider,
        schema: workspaceSymbolsSchema,
        fallback: [],
        call: ({ run }) => run()
      });
    });
  };
}
