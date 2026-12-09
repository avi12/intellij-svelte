// The language-feature entrypoints: their `define*` helpers and the types a provider is written with.

export type { Banner, BannerAction, BannerOptions } from "#src/pipeline/kinds/editor/banner.js";
export type { FoldingOptions } from "#src/pipeline/kinds/editor/folding.js";
export type { MarkersOptions } from "#src/pipeline/kinds/editor/line-markers.js";
export { BannerStatus } from "#src/protocol/areas/editor/banner.js";
export type { FoldingRange } from "#src/protocol/areas/editor/folding.js";
export type { LineMarker } from "#src/protocol/areas/editor/line-markers.js";
export type { LinkTarget } from "#src/protocol/areas/language/references.js";
export type { CompletionOptions } from "#src/pipeline/kinds/language/completion.js";
export type { DiagnosedDocument, DiagnosticsOptions } from "#src/pipeline/kinds/language/diagnostics.js";
export type { IntentionsOptions } from "#src/pipeline/kinds/language/intentions.js";
export type { Intention } from "#src/protocol/areas/language/intentions.js";
export type { HoverOptions } from "#src/pipeline/kinds/language/hover.js";
export type { InlaysOptions } from "#src/pipeline/kinds/language/inlays.js";
export type { TypingRulesOptions } from "#src/pipeline/kinds/language/editing/typing.js";
export type { TypedEvent } from "#src/protocol/areas/language/typing.js";
export type { InlineCompletionOptions, InlineSuggestion } from "#src/pipeline/kinds/language/inline-completion.js";
export type { ReferencesOptions } from "#src/pipeline/kinds/language/references.js";
export type { CompletionItem, CompletionResult } from "#src/protocol/areas/language/completion.js";
export { DiagnosticSeverity, FixScope } from "#src/protocol/areas/language/diagnostics.js";
export type { Diagnostic, DiagnosticFix } from "#src/protocol/areas/language/diagnostics.js";
export type { TextEdit } from "#src/protocol/areas/editor/documents.js";
export type { Hover } from "#src/protocol/areas/language/hover.js";
export type { Inlay } from "#src/protocol/areas/language/inlays.js";
export type {
  DocumentPosition,
  LanguageDocument,
  LanguageImage,
  TextRange
} from "#src/protocol/areas/language/language-document.js";
export type { Reference } from "#src/protocol/areas/language/references.js";

export {
  defineBanner,
  defineCompletion,
  defineDiagnostics,
  defineFolding,
  defineHover,
  defineInlays,
  defineInlineCompletion,
  defineIntentions,
  defineMarkers,
  defineReferences
} from "./define-language.ts";
export type { CodeStyleOptions } from "#src/pipeline/kinds/language/editing/code-style.js";
export type {
  FormatContext,
  FormatRangeContext,
  FormatterOptions
} from "#src/pipeline/kinds/language/editing/formatter.js";
export type { PostfixContext, PostfixOptions } from "#src/pipeline/kinds/language/editing/postfix.js";
export type {
  ExtractionContext,
  MoveContext,
  RefactoringOptions,
  SignatureContext
} from "#src/pipeline/kinds/language/editing/refactoring.js";
export type { SurroundContext, SurroundOptions } from "#src/pipeline/kinds/language/editing/surround.js";
export type {
  TemplateFunctionContext,
  TemplateFunctionsOptions
} from "#src/pipeline/kinds/language/editing/template-functions.js";
export type { HierarchyOptions } from "#src/pipeline/kinds/language/insight/hierarchy.js";
export type { HierarchyItem } from "#src/protocol/areas/language/hierarchy.js";
export type { RenameContext, RenameOptions, RenamePreparation } from "#src/pipeline/kinds/language/editing/rename.js";
export type { PostfixResult } from "#src/protocol/areas/language/editing/postfix.js";
export type { RenameEdit, RenameTarget } from "#src/protocol/areas/language/editing/rename.js";
export {
  defineCodeStyle,
  defineFormatter,
  defineHierarchy,
  definePostfixTemplates,
  defineRefactorings,
  defineRename,
  defineSurroundTemplates,
  defineTemplateFunctions,
  defineTypingRules
} from "./define-editing.ts";
