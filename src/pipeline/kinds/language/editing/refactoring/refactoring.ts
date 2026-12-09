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
import type { DocumentPosition, TextRange } from "#src/protocol/areas/language/document/language-document.js";
import { RefactoringAction } from "#src/protocol/areas/language/editing/refactoring.js";
import type { RenameEdit } from "#src/protocol/areas/language/editing/rename.js";

type RefactoringAnswer = MaybePromise<readonly RenameEdit[] | { readonly error: string } | null | undefined>;

/** What an extraction is given: the document, the selection as `start` and `end`, and the name the user typed. */
export type ExtractionContext = DocumentPosition & TextRange & { readonly name: string };

type Extraction = (context: ExtractionContext) => RefactoringAnswer;

/** What a move is given: the caret or selection, and the destination the user typed as `name`. */
export type MoveContext = ExtractionContext;

/** What a change of signature is given: the caret, and the new signature the user typed as `name`. */
export type SignatureContext = ExtractionContext;

type Inlining = (position: DocumentPosition) => RefactoringAnswer;

function optionalFunction<Run extends (input: never) => unknown>(name: string) {
  return z.custom<Run>(value => typeof value === "function", `${name} is a function that returns the edits`).optional();
}

/** What a refactoring entrypoint says: the files, their languages and the refactorings it has. */
const refactoringOptionsSchema = z
  .strictObject({
    filePatterns: filePatternsSchema,
    /** The IDE's ids of the files' languages (`TEXT`, `Markdown`, a `grammar` language's id). */
    languages: z.array(z.string().min(1)).min(1, 'languages names the IDE language ids of the files, e.g. ["TEXT"]'),
    [RefactoringAction.EXTRACT_VARIABLE]: optionalFunction<Extraction>(RefactoringAction.EXTRACT_VARIABLE),
    [RefactoringAction.EXTRACT_METHOD]: optionalFunction<Extraction>(RefactoringAction.EXTRACT_METHOD),
    [RefactoringAction.INTRODUCE_CONSTANT]: optionalFunction<Extraction>(RefactoringAction.INTRODUCE_CONSTANT),
    [RefactoringAction.INLINE]: optionalFunction<Inlining>(RefactoringAction.INLINE),
    [RefactoringAction.MOVE]: optionalFunction<Extraction>(RefactoringAction.MOVE),
    [RefactoringAction.CHANGE_SIGNATURE]: optionalFunction<Extraction>(RefactoringAction.CHANGE_SIGNATURE)
  })
  .refine(
    options => Object.values(RefactoringAction).some(action => options[action] !== undefined),
    `a refactoring entrypoint has at least one of ${Object.values(RefactoringAction).join(", ")}`
  );

/** The options of a refactoring entrypoint as it writes them. */
export type RefactoringOptions = z.input<typeof refactoringOptionsSchema>;

/** The host's refactoring support, which the IDE's Extract and Introduce actions ask. */
export const REFACTORING_SUPPORT_CLASS = hostClass("refactoring.HostRefactoringSupport");

/** The host's handler of the IDE's Inline action. */
export const INLINE_HANDLER_CLASS = hostClass("refactoring.HostInlineHandler");

/** The host's handler of the IDE's Move action. */
export const MOVE_HANDLER_CLASS = hostClass("refactoring.HostMoveHandler");

/** The key of `intellij-svelte.properties` the host reads the refactorings from. */
export const REFACTORING_PROPERTY = "refactoring";
const EXPORT_NAME = "refactoring";

interface PlannedRefactoring extends PlannedProvider {
  readonly languages: readonly string[];
  readonly actions: readonly string[];
}

/** `<name>.refactoring.ts`: Extract, Introduce Constant, Inline, Move and Change Signature, as text edits. */
export const refactoringKind = {
  kind: "refactoring",
  pattern: /^(?<name>[\w-]+)\.refactoring$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: refactoringOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const options = await readOptions();
    return {
      name,
      file,
      filePatterns: options.filePatterns,
      languages: options.languages,
      actions: Object.values(RefactoringAction).filter(action => options[action] !== undefined)
    };
  },
  pluginXml(planned) {
    if (planned.length === 0) {
      return { extensions: [] };
    }

    const languages = [...new Set(planned.flatMap(provider => provider.languages))];
    return {
      extensions: [
        ...languages.map(language =>
          element({
            name: "lang.refactoringSupport",
            attributes: {
              language,
              implementationClass: REFACTORING_SUPPORT_CLASS,
              // The IDE takes the first support that accepts the element; this one accepts covered files only
              order: "first"
            }
          })
        ),
        element({
          name: "refactoring.moveHandler",
          attributes: {
            implementation: MOVE_HANDLER_CLASS,
            order: "first"
          }
        }),
        element({
          name: "inlineActionHandler",
          attributes: {
            implementation: INLINE_HANDLER_CLASS,
            order: "first"
          }
        })
      ].flat()
    };
  },
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "refactoringFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: REFACTORING_PROPERTY,
      planned,
      describe: ({ languages, actions }) => ({
        languages,
        actions
      })
    })
} satisfies EntrypointKindDefinition<typeof refactoringOptionsSchema, PlannedRefactoring>;
