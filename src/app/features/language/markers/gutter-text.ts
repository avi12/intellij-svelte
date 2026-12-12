import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import { trackGutterClicks } from "#src/ide/editor/gutter/gutter-clicks.js";
import { gutterTextLineInputSchema, toWireGutterTextLine } from "#src/ide/editor/gutter/gutter-text-line.js";
import type { GutterTextOptions } from "#src/pipeline/kinds/editor/gutter-text.js";
import { GutterTextMessageType } from "#src/protocol/areas/editor/markers/gutter-text.js";

const answerSchema = z.preprocess(value => value ?? [], z.array(gutterTextLineInputSchema));

/**
 * Answers the host's `gutterText` with a provider's column for a document; the functions of its lines stay here,
 * and `gutterClicked` runs them.
 *
 * @example
 * runPlugin({ features: [gutterTextFeature({ blame: { run: () => [{ line: 0, text: "Avi", onClick: () => {} }] } })] });
 * @param providers - The gutter text providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function gutterTextFeature(providers: Readonly<Record<string, Pick<GutterTextOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "gutter-text",
      providers
    });
    return link.onMessage(GutterTextMessageType.GUTTER_TEXT, async ({ data: { provider, ...document } }) => {
      await connected;
      const lines = await answer({
        provider,
        schema: answerSchema,
        fallback: [],
        call: ({ run }) => run(document)
      });
      const keep = trackGutterClicks(`gutter-text:${provider}:${document.path}`);
      return lines.map(line =>
        toWireGutterTextLine({
          line,
          keep
        })
      );
    });
  };
}
