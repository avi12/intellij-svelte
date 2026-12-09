import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { ColorChange, ColorsOptions } from "#src/pipeline/kinds/language/insight/colors.js";
import {
  colorPresentationSchema,
  ColorsMessageType,
  documentColorsSchema
} from "#src/protocol/areas/language/insight/colors.js";

type Provider = Pick<ColorsOptions, "run" | "present">;

/** What a picked color is written as when a provider does not say: the color itself. */
function asHex({ color }: ColorChange) {
  return color;
}

/**
 * Answers the host's `documentColors` and `colorPresentation` with the colors a provider finds in a document.
 *
 * @example
 * runPlugin({ features: [colorsFeature({ palette: { run: () => [] } })] });
 * @param providers - The colors providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function colorsFeature(providers: Readonly<Record<string, Provider>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "colors",
      providers
    });
    const stops = [
      link.onMessage(ColorsMessageType.DOCUMENT_COLORS, async ({ data: { provider, ...document } }) => {
        await connected;
        return answer({
          provider,
          schema: documentColorsSchema,
          fallback: [],
          call: ({ run }) => run(document)
        });
      }),
      link.onMessage(ColorsMessageType.COLOR_PRESENTATION, async ({ data: { provider, ...change } }) => {
        await connected;
        return answer({
          provider,
          schema: colorPresentationSchema,
          fallback: null,
          call: ({ present = asHex }) => present(change)
        });
      })
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  };
}
