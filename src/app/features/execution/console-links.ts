import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { TerminalLinksOptions } from "#src/pipeline/kinds/execution/console-links.js";
import { ConsoleLinksMessageType, consoleLinksSchema } from "#src/protocol/areas/execution/console-links.js";

/**
 * Answers the host's `consoleLinks` with the links a provider finds in a printed line.
 *
 * @example
 * runPlugin({ features: [consoleLinksFeature({ tickets: { run: () => [] } })] });
 * @param providers - The console link providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function consoleLinksFeature(providers: Readonly<Record<string, Pick<TerminalLinksOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "console-links",
      providers
    });
    async function linksOf({ provider, text }: { provider: string; text: string }) {
      await connected;
      let handlers: readonly (() => unknown)[] = [];
      const links = await answer({
        provider,
        schema: consoleLinksSchema,
        fallback: [],
        async call({ run }) {
          const found = (await run(text)) ?? [];
          handlers = found.map(({ onClick }) => onClick ?? (() => undefined));
          return found.map(({ onClick, ...item }) => ({
            ...item,
            isClickable: onClick !== undefined
          }));
        }
      });
      return {
        links,
        handlers
      };
    }

    const stops = [
      link.onMessage(ConsoleLinksMessageType.CONSOLE_LINKS, async ({ data }) => {
        const { links } = await linksOf(data);
        return links;
      }),
      // The provider runs again, so a line printed before an edit runs the edited handler
      link.onMessage(ConsoleLinksMessageType.CONSOLE_LINK_CLICK, async ({ data: { provider, text, start, end } }) => {
        const { links, handlers } = await linksOf({
          provider,
          text
        });
        const iClicked = links.findIndex(found => found.start === start && found.end === end);
        await handlers[iClicked]?.();
      })
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  };
}
