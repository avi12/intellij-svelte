// Language features: the helpers a provider computes offsets with, and the
// features the generated entry attaches for the providers a plugin has.

export { completionFeature } from "#src/app/features/language/completion/completion.js";
export { editorActionsFeature } from "#src/app/features/language/editing/editor-actions.js";
export { typingFeature } from "#src/app/features/language/editing/typing.js";
export { iconProviderFeature } from "#src/app/features/language/markers/file-icons.js";
export { inlineCompletionFeature } from "#src/app/features/language/completion/inline-completion.js";
export { diagnosticsFeature } from "#src/app/features/language/diagnostics.js";
export { highlightingFeature } from "#src/app/features/language/highlighting.js";
export { intentionsFeature } from "#src/app/features/language/intentions.js";
export { signatureHelpFeature } from "#src/app/features/language/signature-help.js";
export { codeVisionFeature } from "#src/app/features/language/code-vision.js";
export { consoleLinksFeature } from "#src/app/features/execution/console-links.js";
export { testFilesFeature } from "#src/app/features/execution/tests/test-files.js";
export { runAnythingFeature } from "#src/app/features/execution/tools/run-anything.js";
export { servicesFeature } from "#src/app/features/execution/tools/services.js";
export { beforeRunFeature } from "#src/app/features/execution/before-run.js";
export { hoverFeature } from "#src/app/features/language/hover.js";
export { inlaysFeature } from "#src/app/features/language/markers/inlays.js";
export { previewsFeature } from "#src/app/features/language/markers/previews.js";
export { referencesFeature } from "#src/app/features/language/references.js";
export { spellingFeature } from "#src/app/features/language/spelling.js";
export { postfixFeature } from "#src/app/features/language/editing/postfix.js";
export { surroundFeature } from "#src/app/features/language/editing/surround.js";
export { templateFunctionsFeature } from "#src/app/features/language/editing/template-functions.js";
export { hierarchyFeature } from "#src/app/features/language/hierarchy.js";
export { buildSystemFeature } from "#src/app/features/project/build-system/build-system.js";
export { logColumnFeature } from "#src/app/features/project/vcs/log-column.js";
export { vcsFeature } from "#src/app/features/project/vcs/vcs.js";
export { refactoringFeature } from "#src/app/features/language/editing/refactoring.js";
export { renameFeature } from "#src/app/features/language/editing/rename.js";
export { formatterFeature } from "#src/app/features/language/editing/formatter.js";
export { foldingFeature } from "#src/app/features/language/markers/folding.js";
export { markersFeature } from "#src/app/features/language/markers/line-markers.js";
export { bannerFeature } from "#src/app/features/language/markers/banner.js";
export { gutterTextFeature } from "#src/app/features/language/markers/gutter-text.js";
export { treeFeature } from "#src/app/features/navigation/tree.js";
export { colorsFeature } from "#src/app/features/language/markers/colors.js";
export { searchFeature } from "#src/app/features/navigation/search.js";
export { structureFeature } from "#src/app/features/navigation/structure.js";
export { symbolsFeature } from "#src/app/features/navigation/symbols.js";

export { matchRanges, offsetAt, positionAt, wordAt } from "./text.ts";
export type { DocumentPosition, LanguageDocument } from "#src/protocol/areas/language/document/language-document.js";
export { parseXml } from "./xml/parse.ts";
export type { XmlAttribute, XmlElement, XmlError } from "./xml/parse.ts";
export { defineXmlSchema } from "./xml/schema.ts";
export type { XmlAttributeSchema, XmlElementSchema, XmlSchema } from "./xml/schema.ts";
export { symbolAt, SymbolKind } from "./documentation/locate.ts";
export type { SymbolContext } from "./documentation/locate.ts";
export { propTypeNames } from "./documentation/prop-type.ts";
export { defineSymbolDocs, symbolDocHtml } from "./documentation/symbol-docs.ts";
export type {
  SymbolDoc,
  SymbolDocResolver,
  SymbolDocsOptions,
  SymbolLink,
  SymbolQuery,
  SymbolValueDoc
} from "./documentation/symbol-docs.ts";
export { imageSizeAttributes, sizedImages } from "./documentation/image-size.ts";
export { HINT_HEIGHT, labelSvg, labelWidth, swatchSvg } from "./hints/hint-svg.ts";
export { PICTURE_FONT, PICTURE_FONT_FAMILY } from "./pictures/picture-font.ts";
export { nameToWords, nameWords } from "#src/lib/title.js";
