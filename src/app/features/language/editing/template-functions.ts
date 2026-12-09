import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { TemplateFunctionsOptions } from "#src/pipeline/kinds/language/editing/templates/template-functions.js";
import { TemplateFunctionMessageType } from "#src/protocol/areas/language/editing/template-functions.js";

const answerSchema = z.preprocess(value => value ?? null, z.string().nullable());

/** The IDE waits on the UI thread for a function, so one that does not answer soon is dropped. */
const TIMEOUT_MS = 2000;

type TemplateFunctionsProvider = Pick<TemplateFunctionsOptions, "functions">;

/**
 * Answers the host's `templateFunction` with what a function of a live template returns.
 *
 * @example
 * runPlugin({ features: [templateFunctionsFeature({ naming: templateFunctions })] });
 * @param providers - The template function entrypoints, by name.
 * @returns The feature `runPlugin` attaches.
 */
export function templateFunctionsFeature(providers: Readonly<Record<string, TemplateFunctionsProvider>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "template-functions",
      providers,
      timeoutMs: TIMEOUT_MS
    });
    return link.onMessage(TemplateFunctionMessageType.TEMPLATE_FUNCTION, async ({ data }) => {
      await connected;
      const { provider, name, ...context } = data;
      return answer({
        provider,
        schema: answerSchema,
        fallback: null,
        call: ({ functions }) => functions[name]?.run(context)
      });
    });
  };
}
