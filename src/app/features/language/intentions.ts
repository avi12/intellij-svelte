import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import type { CodeActionsOptions } from "#src/pipeline/kinds/language/completion/intentions.js";
import { IntentionsMessageType, intentionsSchema } from "#src/protocol/areas/language/completion/intentions.js";

import { trackFixCommands } from "./fixes.ts";
import { createProviderRunner } from "./provider-runner.ts";

/**
 * How many answers keep their commands. The menu, its preview and each editor on screen ask again and again while an
 * older answer is still on show, so a new answer must not take the commands of the last ones away.
 */
const ANSWERS_KEPT = 64;

// A provider with nothing to offer may return nothing at all.
const answerSchema = z.preprocess(value => value ?? [], intentionsSchema);

/**
 * Answers the host's `intentions` with a provider's actions for the caret, each `command` kept for `fixCommand`.
 *
 * @param providers - The intentions providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function intentionsFeature(providers: Readonly<Record<string, Pick<CodeActionsOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "intentions",
      providers
    });
    let answers = 0;
    return link.onMessage(IntentionsMessageType.INTENTIONS, async ({ data: { provider, ...position } }) => {
      await connected;
      return answer({
        provider,
        schema: answerSchema,
        fallback: [],
        async call({ run }) {
          answers = (answers + 1) % ANSWERS_KEPT;
          const toWire = trackFixCommands(`intentions:${answers}`);
          return (await run(position))?.map(toWire);
        }
      });
    });
  };
}
