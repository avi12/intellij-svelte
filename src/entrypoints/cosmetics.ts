import type { EditorTabsOptions } from "#src/pipeline/kinds/cosmetics/editor-tabs.js";
import type { FileIconsOptions } from "#src/pipeline/kinds/cosmetics/file-icons.js";
import type { ProjectBadgesOptions } from "#src/pipeline/kinds/cosmetics/project-badges.js";

export type { EditorTabsOptions, FileIconsOptions, ProjectBadgesOptions };

// The cosmetic entrypoints: each is a table from a glob on the file name to
// what the IDE shows, the first match winning. The host reads the table
// itself, so nothing runs in Node while the IDE paints. Every helper returns
// what it is given; it exists for the types.

/**
 * The icon of the files whose name matches a pattern, from `<name>.icons.ts`: a field of the IDE's icons
 * (`"AllIcons.FileTypes.Json"`) or an `.svg`/`.png` file of the project. A `<name>_dark.svg` beside the file
 * is used in dark themes.
 *
 * @example
 * export const icons = defineFileIcons({
 *   "*.toy": "icons/toy.svg",
 *   "Dockerfile*": "AllIcons.FileTypes.Text"
 * });
 * @param options - File-name patterns (`*`, `?`, `{a,b}`), each mapped to an icon.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/icons.html
 */
export function defineFileIcons(options: FileIconsOptions) {
  return options;
}

/**
 * The colour and tooltip of the editor tabs of the files whose name matches a pattern, from `<name>.tabs.ts`.
 * A colour alone is the background of the tab (`#rrggbb` or `#rrggbbaa`).
 *
 * @example
 * export const tabs = defineEditorTabs({
 *   "*.test.ts": "#2e7d32",
 *   "*.generated.*": { color: "#8d6e63", tooltip: "Generated, do not edit" }
 * });
 * @param options - File-name patterns, each mapped to a colour or `{ color, tooltip }`.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/virtual-file.html
 */
export function defineEditorTabs(options: EditorTabsOptions) {
  return options;
}

/**
 * A short text after the name of the files and folders in the project view whose name matches a pattern,
 * from `<name>.badges.ts`.
 *
 * @example
 * export const badges = defineProjectBadges({
 *   "*.test.ts": "test",
 *   "generated": { text: "generated", color: "#8d6e63" }
 * });
 * @param options - File-name patterns, each mapped to a text or `{ text, color }`.
 * @returns The options.
 * @see https://plugins.jetbrains.com/docs/intellij/project-view.html
 */
export function defineProjectBadges(options: ProjectBadgesOptions) {
  return options;
}
