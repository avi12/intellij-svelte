import type { PluginFeatureContext } from "#src/app/feature.js";
import { createClickRegistry } from "#src/lib/click-registry.js";
import type { CodeVisionOptions } from "#src/pipeline/kinds/language/insight/code-vision.js";
import { CodeVisionMessageType, codeVisionSchema } from "#src/protocol/areas/language/insight/code-vision.js";

import { createProviderRunner } from "./provider-runner.ts";

/**
 * Answers the host's `codeVision` with a provider's entries, and runs the `onClick` of the one the user clicks.
 *
 * @example
 * runPlugin({ features: [codeVisionFeature({ usages: { run: () => [] } })] });
 * @param providers - The code vision providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function codeVisionFeature(providers: Readonly<Record<string, Pick<CodeVisionOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "code-vision",
      providers
    });
    const clicks = createClickRegistry();
    const stops = [
      link.onMessage(CodeVisionMessageType.CODE_VISION, async ({ data: { provider, ...document } }) => {
        await connected;
        return answer({
          provider,
          schema: codeVisionSchema,
          fallback: [],
          call: async ({ run }) =>
            clicks.keep({
              key: `${provider}:${document.path}`,
              items: (await run(document)) ?? []
            })
        });
      }),
      link.onMessage(CodeVisionMessageType.CODE_VISION_CLICK, async ({ data: { clickId } }) => {
        await clicks.click({
          clickId,
          input: undefined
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
