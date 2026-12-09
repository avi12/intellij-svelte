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
import type { DocumentPosition } from "#src/protocol/areas/language/document/language-document.js";

/** The ghost text: all of it, nothing, or the pieces of it as they are made. */
export type InlineSuggestion = string | null | undefined | AsyncIterable<string>;

type InlineCompletionRun = (request: DocumentPosition, signal: AbortSignal) => MaybePromise<InlineSuggestion>;

const DEFAULT_DEBOUNCE_MS = 150;
const MAX_DEBOUNCE_MS = 5000;

const inlineCompletionOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  /** How long typing must pause before `run` is asked; asking by shortcut does not wait. */
  debounceMs: z.int().nonnegative().max(MAX_DEBOUNCE_MS).default(DEFAULT_DEBOUNCE_MS),
  run: runSchema<InlineCompletionRun>()
});

/** The options of an inline completion provider as an entrypoint writes them, before the defaults are filled in. */
export type InlineCompletionOptions = z.input<typeof inlineCompletionOptionsSchema>;

/** An inline completion provider as the host asks it. */
interface PlannedInlineCompletion extends PlannedProvider {
  readonly debounceMs: number;
}

/** The host's `InlineCompletionProvider`, which asks every provider that covers the file. */
export const INLINE_COMPLETION_PROVIDER_CLASS = hostClass("completion.inline.HostInlineCompletionProvider");

/** The key of `intellij-svelte.properties` the host reads the inline completion providers from. */
const INLINE_COMPLETION_PROPERTY = "inlineCompletion";
const EXPORT_NAME = "inlineCompletion";

/** `<name>.inline-completion.ts`: ghost text at the caret, taken with Tab. */
export const inlineCompletionKind = {
  kind: "inline-completion",
  pattern: /^(?<name>[\w-]+)\.inline-completion$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: inlineCompletionOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns, debounceMs } = await readOptions();
    return {
      name,
      file,
      filePatterns,
      debounceMs
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : element({
            name: "inline.completion.provider",
            // The IDE asks only the first provider enabled for an editor, and this one is only for its file patterns
            attributes: {
              implementation: INLINE_COMPLETION_PROVIDER_CLASS,
              order: "first"
            }
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "inlineCompletionFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: INLINE_COMPLETION_PROPERTY,
      planned,
      describe: ({ debounceMs }) => ({ debounceMs })
    })
} satisfies EntrypointKindDefinition<typeof inlineCompletionOptionsSchema, PlannedInlineCompletion>;
