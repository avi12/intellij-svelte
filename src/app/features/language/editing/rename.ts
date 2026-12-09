import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import { wordAt } from "#src/language/text.js";
import type { RenameOptions } from "#src/pipeline/kinds/language/editing/refactoring/rename.js";
import { textRangeSchema } from "#src/protocol/areas/language/document/language-document.js";
import type { DocumentPosition } from "#src/protocol/areas/language/document/language-document.js";
import {
  renameAnswerSchema,
  RenameMessageType,
  renameTargetSchema
} from "#src/protocol/areas/language/editing/rename.js";

const preparationSchema = z.preprocess(
  value => value ?? null,
  textRangeSchema.extend({ placeholder: z.string().min(1).optional() }).nullable()
);

// `run` returns the edits, `{ error }` to refuse the name, or nothing for no change.
const editsSchema = z.preprocess(value => {
  if (Array.isArray(value)) {
    return { edits: value };
  }

  if (value === null || value === undefined) {
    return { edits: [] };
  }

  return typeof value === "object" && "error" in value
    ? {
        edits: [],
        ...value
      }
    : value;
}, renameAnswerSchema);

type RenameProvider = Pick<RenameOptions, "prepare" | "run">;

function wordTarget({ text, offset }: DocumentPosition) {
  const word = wordAt({
    text,
    offset
  });
  return (
    word && {
      start: word.start,
      end: word.end
    }
  );
}

/**
 * Answers the host's `prepareRename` and `renameEdits` with a rename entrypoint's answers.
 *
 * @example
 * runPlugin({ features: [renameFeature({ headings: rename })] });
 * @param providers - The rename entrypoints, by name.
 * @returns The feature `runPlugin` attaches.
 */
export function renameFeature(providers: Readonly<Record<string, RenameProvider>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "rename",
      providers
    });
    const stopPreparing = link.onMessage(
      RenameMessageType.PREPARE_RENAME,
      async ({ data: { provider, ...position } }) => {
        await connected;
        const range = await answer({
          provider,
          schema: preparationSchema,
          fallback: null,
          call: ({ prepare = wordTarget }) => prepare(position)
        });
        if (!range) {
          return null;
        }

        const { start, end, placeholder = position.text.slice(start, end) } = range;
        const target = renameTargetSchema.safeParse({
          start,
          end,
          name: placeholder
        });
        return target.success ? target.data : null;
      }
    );
    const stopRenaming = link.onMessage(RenameMessageType.RENAME_EDITS, async ({ data: { provider, ...context } }) => {
      await connected;
      return answer({
        provider,
        schema: editsSchema,
        fallback: {
          edits: []
        },
        call: ({ run }) => run(context)
      });
    });
    return () => {
      stopPreparing();
      stopRenaming();
    };
  };
}
