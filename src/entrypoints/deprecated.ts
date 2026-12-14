// The names of before the WXT-style rename (`intellij-svelte/migrations.json`), kept for one minor version: each still
// builds, and the build says what to rename. `svelte-fw-migrate` rewrites a plugin to the new names at once.

import type { CommandOptions } from "#src/pipeline/kinds/actions/action.js";
import type { TerminalLink, TerminalLinksOptions } from "#src/pipeline/kinds/execution/console-links.js";
import type { CodeActionsOptions } from "#src/pipeline/kinds/language/completion/intentions.js";
import type { SurroundOptions } from "#src/pipeline/kinds/language/editing/templates/surround.js";
import type { CodeLensEntry, CodeLensOptions } from "#src/pipeline/kinds/language/insight/code-vision.js";
import type { InlayHintsOptions } from "#src/pipeline/kinds/language/insight/inlays.js";
import type { SourceControlOptions } from "#src/pipeline/kinds/project/vcs.js";
import { StatusBarAlignment, StatusBarPriority } from "#src/pipeline/kinds/views/status-bar.js";
import type { StatusBarItemOptions } from "#src/pipeline/kinds/views/status-bar.js";
import { PanelLocation } from "#src/pipeline/kinds/views/tool-window.js";
import type { PanelOptions } from "#src/pipeline/kinds/views/tool-window.js";
import type { ToolbarItemOptions } from "#src/pipeline/kinds/views/toolbar.js";
import type { FileDecorationsOptions } from "#src/pipeline/kinds/views/tree.js";

import { defineSurround } from "./define/define-editing.ts";
import { defineCodeLens, defineTerminalLinks } from "./define/define-insight.ts";
import { defineCodeActions, defineInlayHints } from "./define/define-language.ts";
import { defineStatusBarItem } from "./define/define.ts";
import { defineFileDecorations } from "./navigation.ts";
import { defineSourceControl } from "./project.ts";
import type { ActionGroupId } from "./register.ts";

/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `PanelLocation`.
 */
export const ToolWindowAnchor = PanelLocation;
/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `PanelLocation`.
 */
export type ToolWindowAnchor = PanelLocation;
/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `StatusBarAlignment`.
 */
export const StatusBarAnchor = StatusBarAlignment;
/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `StatusBarAlignment`.
 */
export type StatusBarAnchor = StatusBarAlignment;
/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `StatusBarPriority`.
 */
export const StatusBarPosition = StatusBarPriority;
/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `StatusBarPriority`.
 */
export type StatusBarPosition = StatusBarPriority;

/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated `CommandOptions`, with `title` for `text` and `menus` for `group`.
 */
export type ActionOptions = Omit<CommandOptions, "title" | "menus"> & {
  text: string;
  group?: ActionGroupId | readonly ActionGroupId[];
};

/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated `PanelOptions`, with `location` for `anchor`.
 */
export type ToolWindowOptions = Omit<PanelOptions, "location"> & { anchor?: PanelLocation };

/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated `StatusBarItemOptions`, with `title`, `alignment` and `priority` for `displayName`, `anchor` and `position`.
 */
export type StatusBarWidgetOptions = Omit<StatusBarItemOptions, "title" | "alignment" | "priority"> & {
  displayName?: string;
  anchor?: StatusBarAlignment;
  position?: StatusBarPriority;
};

/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated `ToolbarItemOptions`, with `title` for `text`.
 */
export type ToolbarWidgetOptions = Omit<ToolbarItemOptions, "title"> & { text?: string };

/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `CodeActionsOptions`.
 */
export type IntentionsOptions = CodeActionsOptions;
/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `CodeLensOptions`.
 */
export type CodeVisionOptions = CodeLensOptions;
/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `CodeLensEntry`.
 */
export type CodeVisionEntry = CodeLensEntry;
/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `TerminalLinksOptions`.
 */
export type ConsoleLinksOptions = TerminalLinksOptions;
/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `TerminalLink`.
 */
export type ConsoleLink = TerminalLink;
/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `InlayHintsOptions`.
 */
export type InlaysOptions = InlayHintsOptions;
/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `FileDecorationsOptions`.
 */
export type TreeDecoratorOptions = FileDecorationsOptions;
/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `SourceControlOptions`.
 */
export type VcsOptions = SourceControlOptions;

/**
 * A command, as an older plugin writes it in `<name>.action.ts`; the build reads `text` as `title` and `group` as
 * `menus`, and says so.
 *
 * @deprecated `defineCommand` in `<name>.command.ts`.
 * @example
 * // before: export const action = defineAction({ text: "Copy", run })
 * export default defineCommand({ title: "Copy", run });
 */
export function defineAction(options: ActionOptions) {
  return options;
}

/**
 * A panel, as an older plugin writes it in `<name>.toolwindow.svelte`; the build reads `anchor` as `location`.
 *
 * @deprecated `definePanel` in `<name>.panel.svelte`.
 * @example
 * // before: export const toolWindow = defineToolWindow({ anchor: ToolWindowAnchor.LEFT })
 * export const entrypoint = definePanel({ location: PanelLocation.LEFT });
 */
export function defineToolWindow(options: ToolWindowOptions) {
  return options;
}

/**
 * A status bar item, as an older plugin writes it in `<name>.statusbar.ts`; the build reads `displayName`, `anchor` and
 * `position` as `title`, `alignment` and `priority`.
 *
 * @deprecated `defineStatusBarItem` in `<name>.status-bar.ts`.
 * @example
 * // before: export const statusBar = defineStatusBarWidget({ displayName: "Todo" })
 * export default defineStatusBarItem({ title: "Todo" });
 */
export function defineStatusBarWidget(options: StatusBarWidgetOptions) {
  return defineStatusBarItem(options);
}

/**
 * A toolbar item, as an older plugin writes it; the build reads `text` as `title`.
 *
 * @deprecated `defineToolbarItem`.
 * @example
 * // before: export const toolbar = defineToolbarWidget({ text: "Pomodoro" })
 * export const entrypoint = defineToolbarItem({ title: "Pomodoro" });
 */
export function defineToolbarWidget(options: ToolbarWidgetOptions) {
  return options;
}

/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `defineCodeActions`, in `<name>.code-actions.ts`.
 * @example
 * export default defineCodeActions({ filePatterns: ["*.md"], run });
 */
export const defineIntentions = defineCodeActions;

/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `defineCodeLens`, in `<name>.code-lens.ts`.
 * @example
 * export default defineCodeLens({ filePatterns: ["*.md"], run });
 */
export const defineCodeVision = defineCodeLens;

/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `defineTerminalLinks`, in `<name>.terminal-links.ts`.
 * @example
 * export default defineTerminalLinks({ run });
 */
export const defineConsoleLinks = defineTerminalLinks;

/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `defineInlayHints`, in `<name>.inlay-hints.ts`.
 * @example
 * export default defineInlayHints({ filePatterns: ["*.md"], run });
 */
export const defineInlays = defineInlayHints;

/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `defineFileDecorations`, in `<name>.file-decorations.ts`.
 * @example
 * export default defineFileDecorations({ filePatterns: ["*.md"], run });
 */
export const defineTreeDecorator = defineFileDecorations;

/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `defineSurround`, which takes `templates` too.
 * @example
 * export default defineSurround({ filePatterns: ["*.js"], templates });
 */
export function defineSurroundTemplates(options: SurroundOptions) {
  return defineSurround(options);
}

/**
 * The name of before the rename, kept for one minor version.
 *
 * @deprecated Renamed `defineSourceControl`.
 * @example
 * export default defineSourceControl({ name: "Toy", root });
 */
export const defineVcs = defineSourceControl;
