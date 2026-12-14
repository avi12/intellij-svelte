import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { EditorActionsOptions } from "#src/pipeline/kinds/language/editing/editor-actions.js";
import {
  EditorAction,
  editorActionAnswerSchema,
  EditorActionsMessageType,
  editorRangesSchema
} from "#src/protocol/areas/language/editing/editor-actions.js";

type Providers = Readonly<Record<string, Omit<EditorActionsOptions, "filePatterns">>>;

const NO_RANGES = {
  selection: [],
  statements: []
};
const NOTHING = { edits: [] };

// An action may return the edits alone, or nothing
const answerSchema = z.preprocess(
  value => (Array.isArray(value) ? { edits: value } : (value ?? NOTHING)),
  editorActionAnswerSchema
);

/**
 * Answers the host's `editorRanges` with a provider's selection ranges and statements, and its `editorAction` with
 * the edits of the hook the `action` names: one handler for every action.
 *
 * @example
 * runPlugin({ features: [editorActionsFeature({ markdown: { statements: ({ text }) => [] } })] });
 * @param providers - The editor-action providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function editorActionsFeature(providers: Providers) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "editor-actions",
      providers
    });
    const stopRanges = link.onMessage(
      EditorActionsMessageType.EDITOR_RANGES,
      async ({ data: { provider, ...document } }) => {
        await connected;
        return answer({
          provider,
          schema: editorRangesSchema,
          fallback: NO_RANGES,
          call: async ({ selectionRanges, statements }) => ({
            selection: (await selectionRanges?.(document)) ?? [],
            statements: (await statements?.(document)) ?? []
          })
        });
      }
    );
    const stopActions = link.onMessage(
      EditorActionsMessageType.EDITOR_ACTION,
      async ({ data: { provider, action, pasted = "", start, ...event } }) => {
        await connected;
        return answer({
          provider,
          schema: answerSchema,
          fallback: NOTHING,
          call: hooks =>
            action === EditorAction.PASTE
              ? hooks.paste?.({
                  ...event,
                  pasted,
                  start: start ?? event.offset
                })
              : hooks[action]?.(event)
        });
      }
    );
    return () => {
      stopRanges();
      stopActions();
    };
  };
}
