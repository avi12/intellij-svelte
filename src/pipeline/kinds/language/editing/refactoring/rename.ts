import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import {
  filePatternsSchema,
  providerEntryModule,
  providerProperties,
  runSchema
} from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import type { DocumentPosition, TextRange } from "#src/protocol/areas/language/document/language-document.js";
import type { RenameEdit, RenameTarget } from "#src/protocol/areas/language/editing/rename.js";

/** What `prepare` answers: the range that is renamed, and the name the dialog starts with (the range's text). */
export type RenamePreparation = TextRange & { readonly placeholder?: string };

/** What `run` is given: the document, what is renamed and the name the user typed. */
export type RenameContext = DocumentPosition & RenameTarget & { readonly newName: string };

type RenamePrepare = (position: DocumentPosition) => MaybePromise<RenamePreparation | null | undefined>;

type RenameRun = (
  context: RenameContext
) => MaybePromise<readonly RenameEdit[] | { readonly error: string } | null | undefined>;

/** What a rename entrypoint says about itself: the files, what can be renamed at a place, and the edits. */
const renameOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  /** What is renamed at the caret; left out, the word there. Nothing means it cannot be renamed. */
  prepare: z
    .custom<RenamePrepare>(
      value => typeof value === "function",
      "prepare is a function that answers with the range to rename: prepare(position) { return { start, end } }"
    )
    .optional(),
  run: runSchema<RenameRun>()
});

/** The options of a rename entrypoint as it writes them. */
export type RenameOptions = z.input<typeof renameOptionsSchema>;

/** The host's rename handler, which asks the first entrypoint that covers the file. */
export const RENAME_HANDLER_CLASS = hostClass("rename.HostRenameHandler");

/** The key of `intellij-svelte.properties` the host reads the rename providers from. */
export const RENAME_PROPERTY = "rename";
const EXPORT_NAME = "rename";

/** `<name>.rename.ts`: what Shift+F6 does in the files it covers, as text edits. */
export const renameKind = {
  kind: "rename",
  pattern: /^(?<name>[\w-]+)\.rename$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: renameOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns } = await readOptions();
    return {
      name,
      file,
      filePatterns
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : element({
            name: "renameHandler",
            attributes: {
              implementation: RENAME_HANDLER_CLASS
            }
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "renameFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: RENAME_PROPERTY,
      planned
    })
} satisfies EntrypointKindDefinition<typeof renameOptionsSchema, PlannedProvider>;
