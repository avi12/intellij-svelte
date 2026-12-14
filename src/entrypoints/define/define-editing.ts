import type { CodeStyleOptions } from "#src/pipeline/kinds/language/editing/code-style.js";
import type { EditorActionsOptions } from "#src/pipeline/kinds/language/editing/editor-actions.js";
import type { FormatterOptions } from "#src/pipeline/kinds/language/editing/formatter.js";
import type { RefactoringOptions } from "#src/pipeline/kinds/language/editing/refactoring/refactoring.js";
import type { RenameOptions } from "#src/pipeline/kinds/language/editing/refactoring/rename.js";
import type { PostfixOptions } from "#src/pipeline/kinds/language/editing/templates/postfix.js";
import type { SurroundOptions } from "#src/pipeline/kinds/language/editing/templates/surround.js";
import type { TemplateFunctionsOptions } from "#src/pipeline/kinds/language/editing/templates/template-functions.js";
import type { TypingRulesOptions } from "#src/pipeline/kinds/language/editing/typing.js";
import type { HierarchyOptions } from "#src/pipeline/kinds/language/insight/hierarchy.js";

// The editing features: postfix templates, rename, formatting and code style.
// Like the language providers, each is one file that names the files it covers.

/**
 * Postfix completion templates, from `<name>.postfix.ts`: typing `expression.key` and Tab turns the expression into
 * what the key's `run` returns, as text or as `{ text, caret }`. `languages` are the IDE's ids of the files' languages.
 *
 * @example
 * export default definePostfixTemplates({
 *   filePatterns: ["*.txt"], languages: ["TEXT"],
 *   templates: { quote: { example: '"expr"', run: ({ expression }) => `"${expression}"` } }
 * });
 * @param options - The files, their languages and the templates by key.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/postfix-completion.html
 */
export function definePostfixTemplates(options: PostfixOptions) {
  return options;
}

/**
 * Rename (Shift+F6), from `<name>.rename.ts`: `prepare` says what is renamed at the caret (left out, the word there)
 * and `run` returns the edits, each in this file or in the one its `path` names, or `{ error }` to refuse the name.
 * They are made as one step to undo, and the dialog's "Preview the changes" shows them in the IDE's usage view first.
 *
 * @example
 * export default defineRename({
 *   filePatterns: ["*.md"],
 *   run: ({ text, name, newName }) => matchRanges({ text, pattern: new RegExp(`\\b${name}\\b`) }).map(range => ({ ...range, text: newName }))
 * });
 * @param options - The files, what can be renamed and the edits of a rename.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/rename-refactoring.html
 */
export function defineRename(options: RenameOptions) {
  return options;
}

/**
 * The formatter of Reformat Code, from `<name>.formatter.ts`: `run` is given the file and the IDE's code style as
 * `tabWidth`, `useTabs` and `printWidth`, and returns the whole new text, or nothing to leave it. `formatRange` is
 * also given the selection's `start` and `end` and returns the text that takes its place; `optimizeImports` returns the
 * whole text for Optimize Imports. Without one, that action is not this formatter's.
 *
 * @example
 * export default defineFormatter({
 *   filePatterns: ["*.md"],
 *   run: ({ text }) => text.replaceAll(/[ \t]+$/gm, "")
 * });
 * @param options - The files, the formatter's name and the formatting.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/code-formatting.html
 */
export function defineFormatter(options: FormatterOptions) {
  return options;
}

/**
 * The indentation of the files it covers, from `<name>.code-style.ts`: what the editor uses for Enter, Tab and
 * Reformat Code, and what a formatter is given. A project's `.editorconfig` still wins.
 *
 * @example
 * export default defineCodeStyle({
 *   filePatterns: ["*.toy"], tabWidth: 2, useTabs: false
 * });
 * @param options - The files and how they are indented.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/code-style-settings.html
 */
export function defineCodeStyle(options: CodeStyleOptions) {
  return options;
}

/**
 * Extract Variable, Extract Method, Introduce Constant, Inline, Move (`move`, given the destination) and Change
 * Signature (`changeSignature`, given the new signature), from `<name>.refactoring.ts`. An extraction is given
 * the selection as `start` and `end` and the `name` the user typed; `inline` is given the caret. Each returns edits as a
 * rename does, or `{ error }`. Safe Delete needs a `grammar` language.
 *
 * @example
 * export default defineRefactorings({
 *   filePatterns: ["*.txt"], languages: ["TEXT"],
 *   extractVariable: ({ start, end, name }) => [{ start, end, text: `\${${name}}` }]
 * });
 * @param options - The files, their languages and the refactorings.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/refactoring-support.html
 */
export function defineRefactorings(options: RefactoringOptions) {
  return options;
}

/**
 * What the editor does as you type, from `<name>.typing.ts`. The rules run inside the IDE, so typing never waits;
 * `onTyped` runs in Node afterwards and its edits are dropped if you typed on.
 *
 * @example
 * export default defineTypingRules({
 *   filePatterns: ["*.md"], autoClosingPairs: [{ open: "**", close: "**" }],
 *   onEnterRules: [{ beforeText: /^\s*> /, appendText: "> " }]
 * });
 * @param options - The files, the rules and optionally `onTyped(event, signal)` returning text edits.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/additional-minor-features.html
 */
export function defineTypingRules(options: TypingRulesOptions) {
  return options;
}

/**
 * Surround With (Ctrl+Alt+T), from `<name>.surround.ts`: `templates` by key, each turning the selection into what its
 * `run` returns (text or `{ text, caret }`), and `components`, the ones valid around the selection (the set completion
 * offers after `<`), each becoming "Surround with <Name>", wrapping the selection in `<Name attributes>…</Name>`. A
 * component is a name or `{ name, attributes?, label? }`.
 *
 * @example
 * export default defineSurround({
 *   filePatterns: ["*.svelte"], languages: ["SvelteHTML"],
 *   components: () => ["Card", { name: "Button", attributes: 'variant="accent"' }]
 * });
 * @param options - The files, their languages, `templates` and `components(document, { context, range })`.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/surround-with.html
 */
export function defineSurround(options: SurroundOptions) {
  return options;
}

/**
 * Functions for the variables of live templates, from `<name>.template-functions.ts`: a template writes
 * `expression="shout(NAME)"`. The IDE waits for the answer as the user types, so answer at once.
 *
 * @example
 * export default defineTemplateFunctions({
 *   functions: { shout: { run: ({ args: [text = ""] }) => text.toUpperCase() } }
 * });
 * @param options - The functions by name.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/providing-live-template-support.html
 */
export function defineTemplateFunctions(options: TemplateFunctionsOptions) {
  return options;
}

/**
 * Type Hierarchy and Call Hierarchy, from `<name>.hierarchy.ts`: `prepare` names the item at the caret, and `type`
 * or `call` list the items one level from it.
 *
 * @example
 * export default defineHierarchy({
 *   filePatterns: ["*.toy"], languages: ["Toy"], prepare: ({ path, offset }) => ({ name: "main", path, offset }),
 *   call: { incoming: () => [], outgoing: () => [] }
 * });
 * @param options - The files, their languages, the root and the steps.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/code-hierarchy.html
 */
export function defineHierarchy(options: HierarchyOptions) {
  return options;
}

/**
 * Extend Selection, Move Statement Up/Down, Join Lines, Complete Current Statement and Paste for the files a
 * `<name>.editor-actions.ts` covers. `selectionRanges` and `statements` answer for the whole document and the IDE
 * reads them without waiting; `joinLines`, `smartEnter` and `paste` run after the IDE's own action, and their edits
 * are dropped if the document changed meanwhile.
 *
 * @example
 * export default defineEditorActions({
 *   filePatterns: ["*.toy"], statements: ({ text }) => matchRanges({ text, pattern: /^.*;$/m }),
 *   paste: ({ text, start, offset }) => [{ start, end: offset, text: text.trim() }]
 * });
 * @param options - The files and the hooks: at least one.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/additional-minor-features.html
 */
export function defineEditorActions(options: EditorActionsOptions) {
  return options;
}
