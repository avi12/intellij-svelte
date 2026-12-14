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
import type { TextEdit } from "#src/protocol/areas/editor/documents.js";
import type { LanguageDocument, TextRange } from "#src/protocol/areas/language/document/language-document.js";
import type {
  EditorActionAnswer,
  EditorActionEvent,
  PasteEvent
} from "#src/protocol/areas/language/editing/editor-actions.js";

type Ranges = (document: LanguageDocument) => MaybePromise<readonly TextRange[] | null | undefined>;
type Answer = MaybePromise<EditorActionAnswer | readonly TextEdit[] | null | undefined>;

function hookSchema<Hook>(name: string) {
  return z.custom<Hook>(value => typeof value === "function", `${name} is a function`).optional();
}

/** The document-level answers, read by the IDE without waiting, and the actions asked after the IDE's own. */
const RANGE_HOOKS = ["selectionRanges", "statements"] as const;
const ACTION_HOOKS = ["joinLines", "smartEnter", "paste"] as const;

const editorActionsOptionsSchema = z
  .strictObject({
    filePatterns: filePatternsSchema,
    /** Every stretch Extend Selection (Ctrl+W) may grow to, in any order; the IDE picks those around the caret. */
    selectionRanges: hookSchema<Ranges>("selectionRanges"),
    /** The statements of the document: Move Statement Up/Down swaps the one at the caret with its neighbour. */
    statements: hookSchema<Ranges>("statements"),
    /** After the IDE's Join Lines; `offset` is where the lines met. */
    joinLines: hookSchema<(event: EditorActionEvent) => Answer>("joinLines"),
    /** On Complete Current Statement (Ctrl+Shift+Enter), with the caret where it was. */
    smartEnter: hookSchema<(event: EditorActionEvent) => Answer>("smartEnter"),
    /** After a paste, with the pasted text in the document from `start` to `offset`. */
    paste: hookSchema<(event: PasteEvent) => Answer>("paste")
  })
  .refine(
    options => [...RANGE_HOOKS, ...ACTION_HOOKS].some(hook => options[hook] !== undefined),
    `give at least one of ${[...RANGE_HOOKS, ...ACTION_HOOKS].join(", ")}`
  );

/** The editor actions of an entrypoint as it writes them. */
export type EditorActionsOptions = z.input<typeof editorActionsOptionsSchema>;

interface PlannedEditorActions extends PlannedProvider {
  /** The hooks the entrypoint gives, so the host asks only for those. */
  readonly hooks: readonly string[];
}

/** The key of `intellij-svelte.properties` the host reads the editor-action providers from. */
export const EDITOR_ACTIONS_PROPERTY = "editorActions";
const EXPORT_NAME = "editorActions";
const ANY_LANGUAGE = "";

/** The host's classes, one per point; each answers only for a file that a provider with its hook covers. */
export const EDITOR_ACTION_CLASSES = {
  selectionRanges: hostClass("editoractions.HostSelectionHandler"),
  statements: hostClass("editoractions.HostStatementMover"),
  joinLines: hostClass("editoractions.HostJoinLinesHandler"),
  smartEnter: hostClass("editoractions.HostSmartEnterProcessor"),
  paste: hostClass("editoractions.HostPasteProcessor")
} as const;

/** The point and attributes each hook's class is registered with; a language extension names its class differently. */
const HANDLERS: Readonly<
  Record<
    keyof typeof EDITOR_ACTION_CLASSES,
    {
      point: string;
      attributes: Record<string, string>;
    }
  >
> = {
  selectionRanges: {
    point: "extendWordSelectionHandler",
    attributes: {
      implementation: EDITOR_ACTION_CLASSES.selectionRanges
    }
  },
  statements: {
    point: "statementUpDownMover",
    attributes: {
      implementation: EDITOR_ACTION_CLASSES.statements
    }
  },
  joinLines: {
    point: "joinLinesHandler",
    attributes: {
      implementation: EDITOR_ACTION_CLASSES.joinLines
    }
  },
  smartEnter: {
    point: "lang.smartEnterProcessor",
    attributes: {
      language: ANY_LANGUAGE,
      implementationClass: EDITOR_ACTION_CLASSES.smartEnter
    }
  },
  paste: {
    point: "copyPastePreProcessor",
    attributes: {
      implementation: EDITOR_ACTION_CLASSES.paste
    }
  }
};

/** `<name>.editor-actions.ts`: Extend Selection, Move Statement, Join Lines, Complete Current Statement and Paste. */
export const editorActionsKind = {
  kind: "editor-actions",
  pattern: /^(?<name>[\w-]+)\.editor-actions$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: editorActionsOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const options = await readOptions();
    return {
      name,
      file,
      filePatterns: options.filePatterns,
      hooks: [...RANGE_HOOKS, ...ACTION_HOOKS].filter(hook => options[hook] !== undefined)
    };
  },
  pluginXml: planned => ({
    extensions: Object.entries(HANDLERS)
      .filter(([hook]) => planned.some(({ hooks }) => hooks.includes(hook)))
      .flatMap(([, { point, attributes }]) =>
        element({
          name: point,
          attributes
        })
      )
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "editorActionsFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: EDITOR_ACTIONS_PROPERTY,
      planned,
      describe: ({ hooks }) => ({ hooks })
    })
} satisfies EntrypointKindDefinition<typeof editorActionsOptionsSchema, PlannedEditorActions>;
