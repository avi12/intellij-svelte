import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { RefactoringOptions } from "#src/pipeline/kinds/language/editing/refactoring/refactoring.js";
import { RefactoringMessageType } from "#src/protocol/areas/language/editing/refactoring.js";
import type { RefactoringAction } from "#src/protocol/areas/language/editing/refactoring.js";
import { renameAnswerSchema } from "#src/protocol/areas/language/editing/rename.js";

// A function returns the edits, `{ error }` to refuse, or nothing for no change.
const answerSchema = z.preprocess(value => {
  if (Array.isArray(value)) {
    return { edits: value };
  }

  return {
    edits: [],
    ...(typeof value === "object" ? value : {})
  };
}, renameAnswerSchema);

type RefactoringProvider = Pick<RefactoringOptions, (typeof RefactoringAction)[keyof typeof RefactoringAction]>;

/**
 * Answers the host's `refactor` with a refactoring entrypoint's edits.
 *
 * @example
 * runPlugin({ features: [refactoringFeature({ markdown: refactoring })] });
 * @param providers - The refactoring entrypoints, by name.
 * @returns The feature `runPlugin` attaches.
 */
export function refactoringFeature(providers: Readonly<Record<string, RefactoringProvider>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "refactoring",
      providers
    });
    return link.onMessage(RefactoringMessageType.REFACTOR, async ({ data: { provider, action, ...context } }) => {
      await connected;
      return answer({
        provider,
        schema: answerSchema,
        fallback: {
          edits: []
        },
        call: refactorings => refactorings[action]?.(context)
      });
    });
  };
}
