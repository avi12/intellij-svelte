// The language-feature entrypoints: their `define*` helpers and the types a provider is written with.

export type { Banner, BannerAction, BannerOptions } from "#src/pipeline/kinds/editor/banner.js";
export type { FoldingOptions } from "#src/pipeline/kinds/editor/folding.js";
export type { MarkersOptions } from "#src/pipeline/kinds/editor/line-markers.js";
export type { GutterTextOptions } from "#src/pipeline/kinds/editor/gutter-text.js";
export type { GutterTextLine } from "#src/ide/editor/gutter/gutter-text-line.js";
export { BannerStatus } from "#src/protocol/areas/editor/markers/banner.js";
export type { FoldingRange } from "#src/protocol/areas/editor/markers/folding.js";
export type { LineMarker } from "#src/ide/editor/gutter/line-marker.js";
export type { GutterClick, GutterIcon, GutterMenuEntry } from "#src/ide/editor/gutter/gutter-icon.js";
export { GutterAlignment } from "#src/protocol/areas/editor/markers/gutter.js";
export type { LinkTarget } from "#src/protocol/areas/language/insight/references.js";
export type { CompletionOptions } from "#src/pipeline/kinds/language/completion/completion.js";
export type { DiagnosedDocument, DiagnosticsOptions } from "#src/pipeline/kinds/language/insight/diagnostics.js";
export type { IntentionsOptions } from "#src/pipeline/kinds/language/completion/intentions.js";
export type { Intention } from "#src/protocol/areas/language/completion/intentions.js";
export type { HoverOptions } from "#src/pipeline/kinds/language/insight/hover.js";
export type { InlaysOptions } from "#src/pipeline/kinds/language/insight/inlays.js";
export type { TypingRulesOptions } from "#src/pipeline/kinds/language/editing/typing.js";
export type { TypedEvent } from "#src/protocol/areas/language/completion/typing.js";
export type { EditorActionsOptions } from "#src/pipeline/kinds/language/editing/editor-actions.js";
export type {
  EditorActionAnswer,
  EditorActionEvent,
  PasteEvent
} from "#src/protocol/areas/language/editing/editor-actions.js";
export type {
  InlineCompletionOptions,
  InlineSuggestion
} from "#src/pipeline/kinds/language/completion/inline-completion.js";
export type { ReferencesOptions } from "#src/pipeline/kinds/language/insight/references.js";
export type { CompletionItem, CompletionResult } from "#src/protocol/areas/language/completion/completion.js";
export { DiagnosticSeverity, DiagnosticTag, FixScope } from "#src/protocol/areas/language/insight/diagnostics.js";
export type { Diagnostic, DiagnosticFix, RelatedLocation } from "#src/protocol/areas/language/insight/diagnostics.js";
export type { Fix, FixContext, FixEdit } from "#src/protocol/areas/language/completion/fixes.js";
export type { TextEdit } from "#src/protocol/areas/editor/documents.js";
export type { Hover } from "#src/protocol/areas/language/insight/hover.js";
export type { Inlay } from "#src/protocol/areas/language/insight/inlays.js";
export type {
  DocumentPosition,
  LanguageDocument,
  LanguageImage,
  TextRange
} from "#src/protocol/areas/language/document/language-document.js";
export type { Reference } from "#src/protocol/areas/language/insight/references.js";

export {
  defineBanner,
  defineCompletion,
  defineDiagnostics,
  defineFolding,
  defineGutterText,
  defineHover,
  defineInlays,
  defineInlineCompletion,
  defineIntentions,
  defineJsonSchema,
  defineMarkers,
  defineReferences
} from "./define/define-language.ts";
export type { JsonSchemaObject, JsonSchemaOptions } from "#src/pipeline/kinds/language/json-schema.js";
export type { CodeStyleOptions } from "#src/pipeline/kinds/language/editing/code-style.js";
export type {
  FormatContext,
  FormatRangeContext,
  FormatterOptions
} from "#src/pipeline/kinds/language/editing/formatter.js";
export type { PostfixContext, PostfixOptions } from "#src/pipeline/kinds/language/editing/templates/postfix.js";
export type {
  ExtractionContext,
  MoveContext,
  RefactoringOptions,
  SignatureContext
} from "#src/pipeline/kinds/language/editing/refactoring/refactoring.js";
export type {
  SurroundComponent,
  SurroundComponentsInput,
  SurroundContext,
  SurroundOptions
} from "#src/pipeline/kinds/language/editing/templates/surround.js";
export type {
  TemplateFunctionContext,
  TemplateFunctionsOptions
} from "#src/pipeline/kinds/language/editing/templates/template-functions.js";
export type { HierarchyOptions } from "#src/pipeline/kinds/language/insight/hierarchy.js";
export type { HierarchyItem } from "#src/protocol/areas/language/insight/hierarchy.js";
export type {
  RenameContext,
  RenameOptions,
  RenamePreparation
} from "#src/pipeline/kinds/language/editing/refactoring/rename.js";
export type { PostfixResult } from "#src/protocol/areas/language/editing/postfix.js";
export type { RenameEdit, RenameTarget } from "#src/protocol/areas/language/editing/rename.js";
export {
  defineCodeStyle,
  defineEditorActions,
  defineFormatter,
  defineHierarchy,
  definePostfixTemplates,
  defineRefactorings,
  defineRename,
  defineSurround,
  defineSurroundTemplates,
  defineTemplateFunctions,
  defineTypingRules
} from "./define/define-editing.ts";
export { defineValuePictures } from "#src/language/value-pictures/value-pictures.js";
export type {
  ValuePage,
  ValuePicture,
  ValuePicturesOptions,
  ValuePlace
} from "#src/language/value-pictures/value-pictures.js";
export { defineCssProperties } from "#src/css/custom-properties/define.js";
export type { CssPropertiesOptions } from "#src/css/custom-properties/define.js";
export type { CssCustomProperty } from "#src/css/custom-properties/custom-property.js";
