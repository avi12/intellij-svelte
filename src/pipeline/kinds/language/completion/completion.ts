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
import type { CompletionResult } from "#src/protocol/areas/language/completion/completion.js";
import type { DocumentPosition } from "#src/protocol/areas/language/document/language-document.js";

type CompletionRun = (position: DocumentPosition) => MaybePromise<CompletionResult>;

const DEFAULT_TIMEOUT_MS = 150;
const MAX_TIMEOUT_MS = 5000;

/** What a completion entrypoint says about itself: the files it suggests in, how long the list waits, and the suggestions. */
const completionOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  /** How long the completion list waits for this provider before it shows without it. */
  timeoutMs: z.int().positive().max(MAX_TIMEOUT_MS).default(DEFAULT_TIMEOUT_MS),
  /** Characters that open the list as they are typed, besides the letters that always do: `["\"", ":", " "]`. */
  triggerCharacters: z.array(z.string().length(1)).min(1).readonly().optional(),
  run: runSchema<CompletionRun>()
});

/** The options of a completion provider as an entrypoint writes them, before the defaults are filled in. */
export type CompletionOptions = z.input<typeof completionOptionsSchema>;

/** A completion provider as the host asks it. */
interface PlannedCompletion extends PlannedProvider {
  readonly timeoutMs: number;
  readonly triggerCharacters: string;
}

/** The host's contributor, which asks every provider that covers the file. */
export const COMPLETION_CONTRIBUTOR_CLASS = hostClass("completion.HostCompletionContributor");

/** The host's typing hook, which opens the list on a provider's `triggerCharacters`. */
export const COMPLETION_TYPED_HANDLER_CLASS = hostClass("completion.CompletionTriggerHandler");

/** The host's provider of the documentation popup of a suggestion. */
export const COMPLETION_DOCUMENTATION_CLASS = hostClass("completion.CompletionDocumentationProvider");

/** The key of `intellij-svelte.properties` the host reads the completion providers from. */
export const COMPLETION_PROPERTY = "completion";
const EXPORT_NAME = "completion";

/** `<name>.completion.ts`: suggestions for the place the caret is at. */
export const completionKind = {
  kind: "completion",
  pattern: /^(?<name>[\w-]+)\.completion$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: completionOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns, timeoutMs, triggerCharacters = [] } = await readOptions();
    return {
      name,
      file,
      filePatterns,
      timeoutMs,
      triggerCharacters: triggerCharacters.join("")
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : [
            ...element({
              name: "completion.contributor",
              attributes: {
                language: "any",
                implementationClass: COMPLETION_CONTRIBUTOR_CLASS,
                order: "first"
              }
            }),
            ...element({
              name: "platform.backend.documentation.lookupElementTargetProvider",
              attributes: {
                implementation: COMPLETION_DOCUMENTATION_CLASS,
                order: "first"
              }
            }),
            ...(planned.some(({ triggerCharacters }) => triggerCharacters.length > 0)
              ? element({
                  name: "typedHandler",
                  attributes: {
                    implementation: COMPLETION_TYPED_HANDLER_CLASS
                  }
                })
              : [])
          ]
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "completionFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: COMPLETION_PROPERTY,
      planned,
      describe: ({ timeoutMs, triggerCharacters }) => ({
        timeoutMs,
        triggerCharacters
      })
    })
} satisfies EntrypointKindDefinition<typeof completionOptionsSchema, PlannedCompletion>;
