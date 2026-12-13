import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import type { HoverOptions } from "#src/pipeline/kinds/language/insight/hover.js";
import { ProviderKind } from "#src/protocol/areas/language/document/providers.js";
import { HoverMessageType, hoverSchema } from "#src/protocol/areas/language/insight/hover.js";

import { createProviderRunner } from "./provider-runner.ts";

// A provider with nothing to say may return nothing at all.
const answerSchema = z.preprocess(value => value ?? null, hoverSchema);

/**
 * Answers the host's `hover` with a provider's documentation for a place in a document.
 *
 * @param providers - The hover providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function hoverFeature(providers: Readonly<Record<string, Pick<HoverOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "hover",
      providers,
      media: {
        link,
        refresh: ProviderKind.HOVER
      }
    });
    return link.onMessage(HoverMessageType.HOVER, async ({ data: { provider, ...position } }) => {
      await connected;
      return answer({
        provider,
        schema: answerSchema,
        fallback: null,
        scope: position.path,
        call: ({ run }) => run(position)
      });
    });
  };
}
