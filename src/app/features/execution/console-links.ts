import type { PluginFeatureContext } from "#src/app/feature.js";
import { createClickRegistry } from "#src/app/features/language/click-registry.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { ConsoleLinksOptions } from "#src/pipeline/kinds/execution/console-links.js";
import { ConsoleLinksMessageType, consoleLinksSchema } from "#src/protocol/areas/execution/console-links.js";

/**
 * Answers the host's `consoleLinks` with the links a provider finds in a printed line.
 *
 * @example
 * runPlugin({ features: [consoleLinksFeature({ tickets: { run: () => [] } })] });
 * @param providers - The console link providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function consoleLinksFeature(providers: Readonly<Record<string, Pick<ConsoleLinksOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "console-links",
      providers
    });
    const clicks = createClickRegistry();
    const stops = [
      link.onMessage(ConsoleLinksMessageType.CONSOLE_LINKS, async ({ data: { provider, text } }) => {
        await connected;
        return answer({
          provider,
          schema: consoleLinksSchema,
          fallback: [],
          call: async ({ run }) =>
            clicks.keep({
              key: `${provider}:${text}`,
              items: (await run(text)) ?? []
            })
        });
      }),
      link.onMessage(ConsoleLinksMessageType.CONSOLE_LINK_CLICK, async ({ data: { clickId } }) => {
        await clicks.click(clickId);
      })
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  };
}
