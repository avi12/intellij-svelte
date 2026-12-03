import type { CompletionOptions } from "#src/pipeline/kinds/language/completion.js";
import type { DiagnosticsOptions } from "#src/pipeline/kinds/language/diagnostics.js";
import type { HoverOptions } from "#src/pipeline/kinds/language/hover.js";
import type { InlaysOptions } from "#src/pipeline/kinds/language/inlays.js";
import type { IntentionsOptions } from "#src/pipeline/kinds/language/intentions.js";
import type { ReferencesOptions } from "#src/pipeline/kinds/language/references.js";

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
export function defineDiagnostics(options: DiagnosticsOptions) {
  return options;
}

/**
 * Small pictures inside the lines of a file, from `<name>.inlays.ts`: each is
 * an SVG or a PNG drawn before the character at `offset`, 16 by 16 unless it
 * says otherwise.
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
 * names `insertText`, `replaceStart` and `replaceEnd`.
 *
 * @example
 * export const completion = defineCompletion({
 *   filePatterns: ["*.md"],
 *   run: () => ["alpha", "beta"].map(label => ({ label }))
 * });
 * @param options - The files and the suggestions for a place in one.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/code-completion.html
 */
export function defineCompletion(options: CompletionOptions) {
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
 * target lists them.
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
