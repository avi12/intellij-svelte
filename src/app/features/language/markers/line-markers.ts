import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import { trackGutterClicks } from "#src/ide/editor/gutter/gutter-clicks.js";
import { toGutterMark } from "#src/ide/editor/gutter/gutter-icon.js";
import { lineMarkerInputSchema, markerIcon } from "#src/ide/editor/gutter/line-marker.js";
import type { MarkersOptions } from "#src/pipeline/kinds/editor/line-markers.js";
import { LineMarkersMessageType } from "#src/protocol/areas/editor/markers/line-markers.js";
import { ProviderKind } from "#src/protocol/areas/language/document/providers.js";

const answerSchema = z.preprocess(value => value ?? [], z.array(lineMarkerInputSchema));

/**
 * Answers the host's `lineMarkers` with a provider's gutter icons for a document; their functions stay here, and
 * `gutterClicked` runs them.
 *
 * @example
 * runPlugin({ features: [markersFeature({ links: { run: () => [{ offset: 0, onClick: ({ line }) => {} }] } })] });
 * @param providers - The line marker providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function markersFeature(providers: Readonly<Record<string, Pick<MarkersOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "markers",
      providers,
      media: {
        link,
        refresh: ProviderKind.MARKERS
      }
    });
    return link.onMessage(LineMarkersMessageType.LINE_MARKERS, async ({ data: { provider, ...document } }) => {
      await connected;
      const markers = await answer({
        provider,
        schema: answerSchema,
        fallback: [],
        scope: document.path,
        call: ({ run }) => run(document)
      });
      const keep = trackGutterClicks(`markers:${provider}:${document.path}`);
      return markers.map(({ offset, target, icon, colors, ...mark }) => ({
        ...toGutterMark({
          icon: {
            ...mark,
            icon: markerIcon({
              icon,
              colors
            })
          },
          keep
        }),
        offset,
        ...(target === undefined ? {} : { target })
      }));
    });
  };
}
