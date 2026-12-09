// The navigation entrypoints (outline and breadcrumbs, color swatches, Go to, Search Everywhere): their `define*`
// helpers and the types a provider is written with. Each returns what it is given; it exists for the types.

import type { InjectionOptions } from "#src/pipeline/kinds/language/injection.js";
import type { ColorsOptions } from "#src/pipeline/kinds/language/insight/colors.js";
import type { IndexOptions } from "#src/pipeline/kinds/navigation/file-index.js";
import type { SearchOptions } from "#src/pipeline/kinds/navigation/search.js";
import type { StructureOptions } from "#src/pipeline/kinds/navigation/structure.js";
import type { SymbolsOptions } from "#src/pipeline/kinds/navigation/symbols.js";
import type { TreeDecoratorOptions } from "#src/pipeline/kinds/views/tree.js";

export type { IndexOptions } from "#src/pipeline/kinds/navigation/file-index.js";
export type { InjectionOptions } from "#src/pipeline/kinds/language/injection.js";
export type { TreeDecoratorOptions } from "#src/pipeline/kinds/views/tree.js";
export type { TreeDecoration, TreeItem, TreeNode } from "#src/protocol/areas/navigation/tree-decorations.js";
export type { ColorChange, ColorsOptions } from "#src/pipeline/kinds/language/insight/colors.js";
export type { SearchOptions } from "#src/pipeline/kinds/navigation/search.js";
export type { StructureOptions } from "#src/pipeline/kinds/navigation/structure.js";
export type { SymbolsOptions } from "#src/pipeline/kinds/navigation/symbols.js";
export type { ColorInformation } from "#src/protocol/areas/language/insight/colors.js";
export type { DocumentSymbol } from "#src/protocol/areas/navigation/document-symbols.js";
export type { SearchResult } from "#src/protocol/areas/navigation/search.js";
export { GoTo } from "#src/protocol/areas/navigation/workspace-symbols.js";
export type { WorkspaceSymbol } from "#src/protocol/areas/navigation/workspace-symbols.js";

/**
 * The outline of a document, from `<name>.structure.ts`: the Structure tool window and the breadcrumbs show it.
 *
 * @example
 * export const structure = defineStructure({
 *   filePatterns: ["*.toy"],
 *   run: ({ text }) => matchRanges({ text, pattern: /^task (\w+)$/m }).map(({ start, end, captures: [name] }) => ({ name, start, end }))
 * });
 * @param options - The files, the outline of one, and the IDE's ids of their languages.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/structure-view.html
 */
export function defineStructure(options: StructureOptions) {
  return options;
}

/**
 * The colors a document names, from `<name>.colors.ts`: each has a swatch in the gutter that opens the color
 * picker, and `present` writes the picked color back (left out, as `#rrggbb`).
 *
 * @example
 * export const colors = defineColors({
 *   filePatterns: ["*.toy"],
 *   run: ({ text }) => matchRanges({ text, pattern: /#[0-9a-f]{6}\b/i }).map(({ start, end, text: color }) => ({ start, end, color }))
 * });
 * @param options - The files, the colors of one, and how a picked one is written.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/line-marker-provider.html
 */
export function defineColors(options: ColorsOptions) {
  return options;
}

/**
 * Names for Go to Class, Symbol and File (and Search Everywhere), from `<name>.symbols.ts`. Return every name:
 * the IDE does the matching, and asks again after files change.
 *
 * @example
 * export const symbols = defineSymbols({
 *   run: () => [{ name: "Alpha", path: "/notes/a.md", start: 0, goTo: GoTo.CLASS }]
 * });
 * @param options - The names.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/go-to-class-and-go-to-symbol.html
 */
export function defineSymbols(options: SymbolsOptions) {
  return options;
}

/**
 * The plugin's own tab of Search Everywhere, from `<name>.search.ts`: `run` answers the query the user typed, and
 * `omnibox` (from `intellij-svelte/web-apis`) adds suggestions to it; with those alone `run` may be left out.
 *
 * @example
 * export const search = defineSearch({
 *   title: "Docs",
 *   run: ({ query }) => [{ label: `Search the docs for ${query}`, url: `https://example.com/?q=${encodeURIComponent(query)}` }]
 * });
 * @param options - The tab's name and what a query finds.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/go-to-class-and-go-to-symbol.html
 */
export function defineSearch(options: SearchOptions) {
  return options;
}

/**
 * An index of your own, from `<name>.index.ts`: every match of a pattern in the files is kept under the text of its
 * `key` group, and `queryIndex("<name>", key)` from `intellij-svelte/ide` finds it without reading any file. The
 * patterns run in the IDE as it indexes, so they are data: no function runs there.
 *
 * @example
 * export const index = defineIndex({
 *   filePatterns: ["*.md"],
 *   entries: [{ pattern: /^#+ (?<key>.+)$/m }]
 * });
 * @param options - The files, and the patterns to find in them.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/file-based-indexes.html
 */
export function defineIndex(options: IndexOptions) {
  return options;
}

/**
 * The badge, icon and tooltip of files and folders in the project view, from `<name>.tree.ts`, which are left out,
 * and with `children` the groups and nodes put under them. The IDE draws without waiting and redraws as answers arrive; `refreshProviders("tree")` asks again.
 *
 * @example
 * export const tree = defineTreeDecorator({
 *   filePatterns: ["*.md"],
 *   children: ({ path }) => [{ label: "Related", children: [{ path: `${path}.notes` }] }]
 * });
 * @param options - The names it covers, and the decoration (`run`) or the nodes (`children`) of one.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/project-view.html
 */
export function defineTreeDecorator(options: TreeDecoratorOptions) {
  return options;
}

/**
 * Another language inside strings or comments, from `<name>.injection.ts`: highlighted, checked and completed as
 * that language. The pattern runs in the IDE, so it is data: no function runs there.
 *
 * @example
 * export const injection = defineInjection({
 *   into: { filePatterns: ["*.ts"], pattern: /\bsql`(?<code>[^`]*)`/ },
 *   language: "SQL"
 * });
 * @param options - Where the other language stands, and which it is.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/language-injection.html
 */
export function defineInjection(options: InjectionOptions) {
  return options;
}
