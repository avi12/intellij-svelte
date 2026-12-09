import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import {
  filePatternsSchema,
  providerEntryModule,
  providerProperties
} from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import { javaSourceOf } from "#src/pipeline/kinds/navigation/index-pattern.js";
import type { TextEdit } from "#src/protocol/areas/editor/documents.js";
import type { TypedEvent } from "#src/protocol/areas/language/completion/typing.js";

type OnTyped = (event: TypedEvent, signal: AbortSignal) => MaybePromise<readonly TextEdit[] | null | undefined>;

const pairSchema = z.strictObject({
  open: z.string().min(1),
  close: z.string().min(1)
});

const replacementSchema = z.strictObject({
  typed: z.string().min(1),
  insert: z.string()
});

const beforeTextSchema = z
  .instanceof(RegExp, { error: "beforeText is a regular expression, for example /^\\s*> /" })
  .refine(
    ({ flags }) => /^[iu]*$/u.test(flags),
    "beforeText takes the flags i and u only: the IDE runs it, not JavaScript"
  )
  .transform((pattern, context) => {
    try {
      return javaSourceOf(pattern);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      context.addIssue(`${String(pattern)} cannot be a beforeText: ${reason}`);
      return z.NEVER;
    }
  });

const enterRuleSchema = z.strictObject({
  /** Matched against the text of the line before the caret, when Enter is pressed. */
  beforeText: beforeTextSchema,
  /** Written at the start of the new line, after its indentation. */
  appendText: z.string().min(1)
});

const typingOptionsSchema = z
  .strictObject({
    filePatterns: filePatternsSchema,
    /** Typing `open` writes `close` after the caret; one-character pairs also surround a selection. */
    autoClosingPairs: z.array(pairSchema).readonly().default([]),
    /** Once `typed` is in front of the caret it becomes `insert`. */
    replacements: z.array(replacementSchema).readonly().default([]),
    onEnterRules: z.array(enterRuleSchema).readonly().default([]),
    /** The characters `onTyped` is asked after; every character when left out. */
    triggerCharacters: z.array(z.string().length(1)).min(1).readonly().optional(),
    /** Runs in Node after the character is in; its edits are dropped if the document changed meanwhile. */
    onTyped: z.custom<OnTyped>(value => typeof value === "function", "onTyped is a function").optional()
  })
  .refine(
    ({ autoClosingPairs, replacements, onEnterRules, onTyped }) =>
      autoClosingPairs.length + replacements.length + onEnterRules.length > 0 || onTyped !== undefined,
    "give at least one of autoClosingPairs, replacements, onEnterRules or onTyped"
  );

/** The typing rules as an entrypoint writes them. */
export type TypingRulesOptions = z.input<typeof typingOptionsSchema>;

interface PlannedTyping extends PlannedProvider {
  readonly hasOnTyped: boolean;
  /** What the host runs by itself, as it reads it. */
  readonly rules: Readonly<Record<string, unknown>>;
}

export const TYPED_HANDLER_CLASS = hostClass("typing.HostTypedHandler");
export const BACKSPACE_HANDLER_CLASS = hostClass("typing.HostBackspaceHandler");
export const ENTER_HANDLER_CLASS = hostClass("typing.HostEnterHandler");

/** The key of `intellij-svelte.properties` the host reads the typing rules from. */
export const TYPING_PROPERTY = "typing";
const EXPORT_NAME = "typing";

const HANDLERS = {
  typedHandler: TYPED_HANDLER_CLASS,
  backspaceHandlerDelegate: BACKSPACE_HANDLER_CLASS,
  enterHandlerDelegate: ENTER_HANDLER_CLASS
};

/** `<name>.typing.ts`: what the editor does as the user types. */
export const typingKind = {
  kind: "typing",
  pattern: /^(?<name>[\w-]+)\.typing$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: typingOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns, triggerCharacters = [], onTyped, ...rules } = await readOptions();
    return {
      name,
      file,
      filePatterns,
      hasOnTyped: onTyped !== undefined,
      rules: {
        ...rules,
        triggerCharacters: triggerCharacters.join("")
      }
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : Object.entries(HANDLERS).flatMap(([name, implementation]) =>
            element({
              name,
              attributes: {
                implementation
              }
            })
          )
  }),
  entryModule: planned =>
    providerEntryModule({
      planned: planned.filter(({ hasOnTyped }) => hasOnTyped),
      exportName: EXPORT_NAME,
      feature: "typingFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: TYPING_PROPERTY,
      planned,
      describe: ({ hasOnTyped, rules }) => ({
        ...rules,
        hasOnTyped
      })
    })
} satisfies EntrypointKindDefinition<typeof typingOptionsSchema, PlannedTyping>;
