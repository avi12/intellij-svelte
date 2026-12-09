import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { HierarchyOptions } from "#src/pipeline/kinds/language/insight/hierarchy.js";
import {
  hierarchyItemSchema,
  HierarchyMessageType,
  HierarchyStep
} from "#src/protocol/areas/language/insight/hierarchy.js";

// A step may answer one item, a list, or nothing.
const answerSchema = z.preprocess(
  value => (Array.isArray(value) ? value : [value].filter(item => item !== undefined && item !== null)),
  z.array(hierarchyItemSchema)
);

type HierarchyProvider = Pick<HierarchyOptions, "prepare" | "type" | "call">;

/**
 * Answers the host's `hierarchy` with what a hierarchy entrypoint says about the item.
 *
 * @example
 * runPlugin({ features: [hierarchyFeature({ classes: hierarchy })] });
 * @param providers - The hierarchy entrypoints, by name.
 * @returns The feature `runPlugin` attaches.
 */
export function hierarchyFeature(providers: Readonly<Record<string, HierarchyProvider>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "hierarchy",
      providers
    });
    return link.onMessage(HierarchyMessageType.HIERARCHY, async ({ data }) => {
      await connected;
      return answer({
        provider: data.provider,
        schema: answerSchema,
        fallback: [],
        call({ prepare, type, call }) {
          const isPrepare = data.step === HierarchyStep.PREPARE;
          if (isPrepare) {
            const { path, languageId, text, version, offset } = data;
            return prepare({
              path,
              languageId,
              text,
              version,
              offset
            });
          }

          const { step, item } = data;
          const isType = step === HierarchyStep.SUPERTYPES || step === HierarchyStep.SUBTYPES;
          return isType ? type?.[step](item) : call?.[step](item);
        }
      });
    });
  };
}
