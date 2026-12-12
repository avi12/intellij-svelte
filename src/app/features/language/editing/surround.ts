import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { wrapInComponent } from "#src/app/features/language/editing/surround-component.js";
import { importInsertion } from "#src/app/features/language/editing/surround-import.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import { normalizeSurroundComponents } from "#src/pipeline/kinds/language/editing/templates/surround.js";
import type { SurroundOptions } from "#src/pipeline/kinds/language/editing/templates/surround.js";
import {
  PostfixMessageType,
  postfixResultSchema,
  surroundComponentEntrySchema
} from "#src/protocol/areas/language/editing/postfix.js";

// A template may return just the text, and nothing to leave the selection as it was.
const answerSchema = z.preprocess(
  value => (typeof value === "string" ? { text: value } : (value ?? null)),
  postfixResultSchema.nullable()
);

const componentsSchema = z.preprocess(
  value => normalizeSurroundComponents(value),
  z.array(surroundComponentEntrySchema)
);

function selectionOf({ start, selection }: { start: number; selection: string }) {
  return {
    context: {
      selection
    },
    range: {
      start,
      end: start + selection.length
    }
  };
}

/**
 * Answers the host's `expandSurround` with what a Surround With template (or a component) makes of the selection,
 * and `surroundComponents` with the components the list offers for it.
 *
 * @example
 * runPlugin({ features: [surroundFeature({ blocks: surround })] });
 * @param providers - The surround entrypoints, by name.
 * @returns The feature `runPlugin` attaches.
 */
export function surroundFeature(
  providers: Readonly<Record<string, Pick<SurroundOptions, "components" | "templates">>>
) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "surround",
      providers
    });
    const stopComponents = link.onMessage(PostfixMessageType.SURROUND_COMPONENTS, async ({ data }) => {
      await connected;
      const { provider, expression, ...position } = data;
      return answer({
        provider,
        schema: componentsSchema,
        fallback: [],
        call: ({ components }) =>
          components?.(
            position,
            selectionOf({
              start: data.start,
              selection: expression
            })
          )
      });
    });
    const stopExpand = link.onMessage(PostfixMessageType.EXPAND_SURROUND, async ({ data }) => {
      await connected;
      const { provider, key, expression, ...position } = data;
      return answer({
        provider,
        schema: answerSchema,
        fallback: null,
        async call({ templates, components }) {
          const template = templates?.[key];
          if (template !== undefined) {
            return template.run({
              ...position,
              selection: expression
            });
          }

          const offered = normalizeSurroundComponents(
            await components?.(
              position,
              selectionOf({
                start: data.start,
                selection: expression
              })
            )
          );
          const chosen = offered.find(({ name }) => name === key);
          if (chosen === undefined) {
            return null;
          }

          const wrapped = wrapInComponent({
            text: position.text,
            start: data.start,
            end: data.start + expression.length,
            name: chosen.name,
            attributes: chosen.attributes
          });
          const insertion =
            wrapped === null || chosen.import === undefined
              ? null
              : importInsertion({
                  text: position.text,
                  name: chosen.name,
                  ...chosen.import
                });
          return wrapped === null || insertion === null
            ? wrapped
            : {
                ...wrapped,
                insertions: [insertion]
              };
        }
      });
    });
    return () => {
      stopComponents();
      stopExpand();
    };
  };
}
