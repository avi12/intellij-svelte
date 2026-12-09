import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import type { SignatureHelpOptions } from "#src/pipeline/kinds/language/insight/signature-help.js";
import {
  signatureHelpAnswerSchema,
  SignatureHelpMessageType
} from "#src/protocol/areas/language/completion/signature-help.js";

import { createProviderRunner } from "./provider-runner.ts";

const answerSchema = z.preprocess(value => value ?? null, signatureHelpAnswerSchema);

/**
 * Answers the host's `signatureHelp` with a provider's signatures for the caret.
 *
 * @example
 * runPlugin({ features: [signatureHelpFeature({ calls: { run: () => null } })] });
 * @param providers - The signature help providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function signatureHelpFeature(providers: Readonly<Record<string, Pick<SignatureHelpOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "signature-help",
      providers
    });
    return link.onMessage(SignatureHelpMessageType.SIGNATURE_HELP, async ({ data: { provider, ...position } }) => {
      await connected;
      return answer({
        provider,
        schema: answerSchema,
        fallback: null,
        call: ({ run }) => run(position)
      });
    });
  };
}
