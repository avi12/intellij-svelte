import type { BannerOptions } from "#src/pipeline/kinds/editor/banner.js";
import type { FoldingOptions } from "#src/pipeline/kinds/editor/folding.js";
import type { GutterTextOptions } from "#src/pipeline/kinds/editor/gutter-text.js";
import type { MarkersOptions } from "#src/pipeline/kinds/editor/line-markers.js";
import type { CompletionOptions } from "#src/pipeline/kinds/language/completion/completion.js";
import type { InlineCompletionOptions } from "#src/pipeline/kinds/language/completion/inline-completion.js";
import type { IntentionsOptions } from "#src/pipeline/kinds/language/completion/intentions.js";
import type { DiagnosticsDefinition } from "#src/pipeline/kinds/language/insight/diagnostics.js";
import type { HoverOptions } from "#src/pipeline/kinds/language/insight/hover.js";
import type { InlaysOptions } from "#src/pipeline/kinds/language/insight/inlays.js";
import type { InspectionOptions } from "#src/pipeline/kinds/language/insight/inspection-options.js";
import type { ReferencesOptions } from "#src/pipeline/kinds/language/insight/references.js";
import type { JsonSchemaOptions } from "#src/pipeline/kinds/language/json-schema.js";

// The language features: each provider is one file that names the files it
// covers (`filePatterns`, globs on the file name) and answers for one of
// them at a time in `run`. Every helper returns what it is given; it exists
// for the types. Offsets count UTF-16 code units, like a string's indexes;
// `intellij-svelte/language` has helpers for them.

/**
 * Problems the editor underlines, from `<name>.diagnostics.ts`. Each provider
 * is an inspection: it is listed in Settings > Editor > Inspections and runs
 * in Code > Inspect Code. A problem with no `severity` has the inspection's level.
 *
 * @example
 * export const diagnostics = defineDiagnostics({
 *   filePatterns: ["*.md"],
 *   run: ({ text }) => matchRanges({ text, pattern: /TODO/ }).map(range => ({ ...range, message: "A todo is left" }))
 * });
 * @param options - The files, the check, and optionally how the inspection is named and its default level.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/code-inspections.html
 */
export function defineDiagnostics<const Settings extends InspectionOptions = Record<never, never>>(
  options: DiagnosticsDefinition<Settings>
) {
  return options;
}

/**
 * Small pictures inside the lines of a file, from `<name>.inlays.ts`: each is
 * an SVG or a PNG drawn before the character at `offset`, 16 by 16 unless it
 * says otherwise. A `text` hint instead is one of the IDE's own inlay hints:
 * Settings | Editor | Inlay Hints lists the plugin's hints under its name, with
 * a switch, and a hint's menu turns them off.
 *
 * @example
 * export const inlays = defineInlays({
 *   filePatterns: ["*.css"],
 *   run: ({ text }) => matchRanges({ text, pattern: /#[0-9a-f]{6}\b/i }).map(({ start, text: color }) => ({ offset: start, image: { svg: swatch(color) } }))
 * });
 * @param options - The files and what is drawn in one.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/inlay-hints.html
 */
export function defineInlays(options: InlaysOptions) {
  return options;
}

/**
 * Suggestions at the caret, from `<name>.completion.ts`. An item needs only a
 * `label`: choosing it replaces the word that ends at the caret, unless it
 * names `insertText`, `replaceStart` and `replaceEnd`. An item with `enrich: true` adds its `detail`, icon and
 * `documentation` to the IDE's own row of the same `label` instead of a second row.
 *
 * @example
 * export const completion = defineCompletion({
 *   filePatterns: ["*.md"],
 *   run: () => ["alpha", "beta"].map(label => ({ label, enrich: true, documentation: "<b>" + label + "</b>" }))
 * });
 * @param options - The files and the suggestions for a place in one.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/code-completion.html
 */
export function defineCompletion(options: CompletionOptions) {
  return options;
}

/**
 * Grey ghost text at the caret, taken with Tab, from `<name>.inline-completion.ts`. `run` returns the text, nothing,
 * or an async iterable of its pieces to show them as they come; `signal` aborts when the user types on.
 *
 * @example
 * export const inlineCompletion = defineInlineCompletion({
 *   filePatterns: ["*.md"],
 *   run: ({ text, offset }) => text.slice(0, offset).endsWith("TO") ? "DO: " : null
 * });
 * @param options - The files, the suggestion for a place in one, and how long typing pauses before it is asked.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/inline-completion.html
 */
export function defineInlineCompletion(options: InlineCompletionOptions) {
  return options;
}

/**
 * The documentation of the text under the pointer, or at the caret on quick
 * documentation, from `<name>.hover.ts`: HTML for a range, or nothing.
 *
 * @example
 * export const hover = defineHover({
 *   filePatterns: ["*.md"],
 *   run({ text, offset }) { const word = wordAt({ text, offset }); return word && { ...word, html: `<b>${word.text}</b>` }; }
 * });
 * @param options - The files and the documentation of a place in one.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/documentation.html
 */
export function defineHover(options: HoverOptions) {
  return options;
}

/**
 * Links from stretches of text to files or places in files, from
 * `<name>.references.ts`: Ctrl+click follows one, and find usages on the
 * target lists them, grouped by each link's `usageType`. A link's `role`
 * (`ReferenceRole`) makes it Go to Implementation, Type Declaration or Super
 * instead of Go to Declaration; several roles may cover the same text.
 *
 * @example
 * export const references = defineReferences({
 *   filePatterns: ["*.md"],
 *   run: ({ text, path }) => matchRanges({ text, pattern: /\[\[(\w+)\]\]/ }).map(({ start, end, captures: [name] }) => ({ start, end, target: { path: sibling(path, `${name}.md`) } }))
 * });
 * @param options - The files and the links of one.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/references-and-resolve.html
 */
export function defineReferences(options: ReferencesOptions) {
  return options;
}

/**
 * Actions of the Alt+Enter menu at the caret, from `<name>.intentions.ts`: each is a title and the text edits it
 * makes, in one undoable step. The first is the menu entry and the others are listed under it.
 *
 * @example
 * export const intentions = defineIntentions({
 *   filePatterns: ["*.md"],
 *   run: ({ text, offset }) => text[offset] === "-" ? [{ title: "Make a task", edits: [{ start: offset, end: offset + 1, text: "- [ ]" }] }] : []
 * });
 * @param options - The files and the actions available at a place in one.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/code-intentions.html
 */
export function defineIntentions(options: IntentionsOptions) {
  return options;
}

/**
 * Stretches of a file the editor can fold, from `<name>.folding.ts`: each is folded behind its `placeholder`
 * (`...` when left out), and folded as the file opens with `isCollapsed`.
 *
 * @example
 * export const folding = defineFolding({
 *   filePatterns: ["*.md"],
 *   run: ({ text }) => matchRanges({ text, pattern: /<!--[\s\S]*?-->/ }).map(({ start, end }) => ({ start, end, placeholder: "<!-- -->" }))
 * });
 * @param options - The files and the ranges of one.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/folding-builder.html
 */
export function defineFolding(options: FoldingOptions) {
  return options;
}

/**
 * Icons in the gutter beside lines, from `<name>.markers.ts`. A click does one thing: opens the `target` (or lists
 * several to choose from), runs `onClick({ path, line, offset })`, or shows the `popup` HTML; a right click lists the
 * `menu`. `label` is what a screen reader says, `alignment` places the icon left, center or right.
 *
 * @example
 * export const markers = defineMarkers({
 *   filePatterns: ["*.md"],
 *   run: ({ text }) => matchRanges({ text, pattern: /^# /m }).map(({ start }) => ({ offset: start, label: "Run section", onClick: ({ line }) => run(line), menu: [{ title: "Copy", onClick: copy }] }))
 * });
 * @param options - The files and the markers of one.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/line-marker-provider.html
 */
export function defineMarkers(options: MarkersOptions) {
  return options;
}

/**
 * A column of text in the gutter beside the lines, from `<name>.gutter-text.ts`, as VCS blame draws one: each line
 * may have a `tooltip`, `color`, `background`, `isBold`/`isItalic`, an `onClick({ path, line, offset })` and a
 * right-click `menu`. It is asked again as the file changes, or when `refreshProviders("gutterText")` says so.
 *
 * @example
 * export const gutterText = defineGutterText({
 *   filePatterns: ["*.md"],
 *   run: ({ text }) => text.split("\n").map((row, line) => ({ line, text: `${row.length}`, color: "#888888", onClick: ({ line }) => console.log(line) }))
 * });
 * @param options - The files and the column of one.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/editor-components.html
 */
export function defineGutterText(options: GutterTextOptions) {
  return options;
}

/**
 * A message with actions above a file's editor, from `<name>.banner.ts`: `run` returns nothing for no banner, and
 * it runs again as the file changes, or when `refreshProviders("banner")` says something else did.
 *
 * @example
 * export const banner = defineBanner({
 *   filePatterns: ["*.env"],
 *   run: ({ path }) => ({ message: "Secrets live here", status: "warning", actions: [{ title: "Learn more", onClick: () => open("https://example.com") }] })
 * });
 * @param options - The files and the banner of one.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/notifications.html
 */
export function defineBanner(options: BannerOptions) {
  return options;
}

/**
 * A JSON Schema for the files it names, from `<name>.json-schema.ts`, like VS Code's `jsonValidation`: the IDE
 * validates, completes and documents those files from it. `schema` is the schema itself or the `https` URL of one.
 *
 * @example
 * export const jsonSchema = defineJsonSchema({
 *   filePatterns: ["toy.config.json"],
 *   schema: { type: "object", properties: { name: { type: "string", description: "The toy's name" } }, required: ["name"] }
 * });
 * @param options - The files and the schema.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/json.html
 */
export function defineJsonSchema(options: JsonSchemaOptions) {
  return options;
}
