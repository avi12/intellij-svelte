import type { BeforeRunOptions } from "#src/pipeline/kinds/execution/before-run.js";
import type { ConsoleLinksOptions } from "#src/pipeline/kinds/execution/console-links.js";
import type { CodeVisionOptions } from "#src/pipeline/kinds/language/insight/code-vision.js";
import type { EditorPreviewsOptions } from "#src/pipeline/kinds/language/insight/previews.js";
import type { SignatureHelpOptions } from "#src/pipeline/kinds/language/insight/signature-help.js";

/**
 * The parameter info popup (Ctrl+P, and typing `(`), from `<name>.signature-help.ts`: the signatures of the call
 * the caret is in, with the parameter the caret is on.
 *
 * @example
 * export const signatureHelp = defineSignatureHelp({
 *   filePatterns: ["*.css"],
 *   run: () => ({ signatures: [{ label: "rgb(red, green, blue)", parameters: ["red", "green", "blue"] }] })
 * });
 * @param options - The files and the signatures at a place in one.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/parameter-info.html
 */
export function defineSignatureHelp(options: SignatureHelpOptions) {
  return options;
}

/**
 * Grey text above lines that can be clicked (code vision, a "code lens"), from `<name>.code-vision.ts`.
 *
 * @example
 * export const codeVision = defineCodeVision({
 *   filePatterns: ["*.md"],
 *   run: ({ text }) => matchRanges({ text, pattern: /^# .+$/m }).map(range => ({ ...range, text: "Copy", onClick: copy }))
 * });
 * @param options - The files and the entries of one.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/inlay-hints.html
 */
export function defineCodeVision(options: CodeVisionOptions) {
  return options;
}

/**
 * Links in the output of run and build consoles, from `<name>.console-links.ts`.
 *
 * @example
 * export const consoleLinks = defineConsoleLinks({
 *   contains: ["TODO-"],
 *   run: line => matchRanges({ text: line, pattern: /TODO-\d+/ }).map(({ start, end }) => ({ start, end, url: board }))
 * });
 * @param options - The links of a line, and optionally which lines to ask about.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/execution.html
 */
export function defineConsoleLinks(options: ConsoleLinksOptions) {
  return options;
}

/**
 * A step under "Before launch" of run configurations, from `<name>.before-run.ts`. Returning `false` or throwing
 * stops the run.
 *
 * @example
 * export const beforeRun = defineBeforeRunTask({
 *   name: "Generate types",
 *   run: ({ projectPath }) => generate(projectPath)
 * });
 * @param options - The step and how it is listed.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/run-configurations.html
 */
export function defineBeforeRunTask(options: BeforeRunOptions) {
  return options;
}

/**
 * Draws inside the editor, from `<name>.previews.ts`: a picture, a colour square or characters beside the text they
 * belong to, a styled range (background, gutter icon, error stripe), and a hover. `find` answers for a document;
 * drawing, keeping it current as the user types and replacing it on a hot swap are done for you.
 *
 * @example
 * export const previews = defineEditorPreviews({
 *   filePatterns: ["*.css"],
 *   find: ({ text }) => matchRanges({ text, pattern: /#[0-9a-f]{6}/i }).map(({ start, end, text: color }) => ({ range: { start, end }, color, hover: color }))
 * });
 * @param options - The files, the styles by type name, and the previews of a document.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/inlay-hints.html
 */
export function defineEditorPreviews<const TypeName extends string = never>(options: EditorPreviewsOptions<TypeName>) {
  return options;
}
