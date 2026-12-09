import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import { errorText } from "#src/lib/errors.js";
import type { BannerOptions } from "#src/pipeline/kinds/editor/banner.js";
import { bannerActionSchema, BannerMessageType, bannerSchema } from "#src/protocol/areas/editor/markers/banner.js";

type Click = () => unknown;

/** A banner's functions never cross the wire: this many answers keep theirs, the oldest forgotten first. */
const REMEMBERED = 256;

const writtenSchema = bannerSchema.omit({ bannerId: true }).extend({
  actions: z
    .array(
      bannerActionSchema.extend({
        onClick: z.custom<Click>(value => typeof value === "function", "onClick is the function a click runs")
      })
    )
    .default([])
});
const answerSchema = z.preprocess(value => value ?? null, writtenSchema.nullable());

/**
 * Answers the host's `banner` with a provider's banner for a document, and runs the function of the action the user
 * clicks.
 *
 * @example
 * runPlugin({ features: [bannerFeature({ todos: { run: () => ({ message: "A todo is left" }) } })] });
 * @param providers - The banner providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function bannerFeature(providers: Readonly<Record<string, Pick<BannerOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "banner",
      providers
    });
    const clicks = new Map<string, readonly Click[]>();

    function remember(actions: readonly Click[]) {
      const bannerId = crypto.randomUUID();
      clicks.set(bannerId, actions);
      const [oldest] = clicks.keys();
      const isOverfull = clicks.size > REMEMBERED && oldest !== undefined;
      if (isOverfull) {
        clicks.delete(oldest ?? bannerId);
      }

      return bannerId;
    }

    const stopAnswering = link.onMessage(BannerMessageType.BANNER, async ({ data: { provider, ...document } }) => {
      await connected;
      const banner = await answer({
        provider,
        schema: answerSchema,
        fallback: null,
        call: ({ run }) => run(document)
      });
      if (banner === null) {
        return [];
      }

      const { actions, ...rest } = banner;
      return [
        {
          ...rest,
          bannerId: remember(actions.map(({ onClick }) => onClick)),
          actions: actions.map(({ title }) => ({ title }))
        }
      ];
    });
    const stopClicks = link.onMessage(BannerMessageType.BANNER_ACTION_CLICKED, async ({ data }) => {
      await connected;
      try {
        await clicks.get(data.bannerId)?.[data.actionIndex]?.();
      } catch (error) {
        console.error(`intellij-svelte: an action of a banner failed: ${errorText(error)}`);
      }
    });
    return () => {
      stopAnswering();
      stopClicks();
    };
  };
}
