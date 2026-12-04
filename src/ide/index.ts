// What an IDE has and a browser does not: the editor and the project.

import type { OpenFile } from "#src/protocol/areas/editor/editor.js";
import { MessageType } from "#src/protocol/names/message-type.js";

import { ideLink } from "./connection.ts";

// One group per area, in the order of the protocol's areas.
export { actionId, NoActionsError, runAction, setActionState } from "./ui/actions.ts";
export { ActionPlace } from "#src/protocol/areas/ui/actions.js";
export type { ActionContext, ActionState } from "#src/protocol/areas/ui/actions.js";
export { IdeNotConnectedError } from "./connection.ts";
export { publicPath } from "./public-files.ts";
export { addHighlighters } from "./editor/decorations.ts";
export type { GutterClick, HighlightersOptions, HighlightersStyle } from "./editor/decorations.ts";
export { HighlighterLayer, LineStatus } from "#src/protocol/areas/editor/decorations.js";
export type { AddHighlighters, HighlighterStyle, HighlightRange } from "#src/protocol/areas/editor/decorations.js";
export { applyEdits, onDocumentChanged, onEditorClosed, readDocument, scrollTo } from "./editor/documents.ts";
export { readSyntaxTree } from "./editor/syntax-tree.ts";
export type { SyntaxNode } from "#src/protocol/areas/editor/syntax-tree.js";
export type {
  ApplyEdits,
  ClosedEditor,
  DocumentChange,
  DocumentText,
  ScrollTarget,
  TextEdit
} from "#src/protocol/areas/editor/documents.js";
export type { EditorState, OpenFile, ProjectInfo } from "#src/protocol/areas/editor/editor.js";
export { readIcon, readImage } from "./ui/icons.ts";
export type { ImageBox } from "./ui/icons.ts";
export { ICON_NAMES } from "#src/icons/generated/icon-names.js";
export type { IconName } from "#src/icons/generated/icon-names.js";
export { mountEmbed } from "./editor/embeds.ts";
export type { EmbedOptions } from "./editor/embeds.ts";
export { onStop } from "./session.ts";
export { refreshProviders } from "./project/providers.ts";
export type { ProviderKind } from "#src/protocol/areas/language/providers.js";
export { withProgress } from "./ui/progress.ts";
export type { Progress, ProgressOptions } from "./ui/progress.ts";
export { ProgressLocation } from "#src/protocol/areas/ui/progress.js";
export { secrets } from "./project/secrets.ts";
export { setStatusBarMessage, showHint } from "./ui/status-bar.ts";
export type { StatusBarWidget, StatusBarWidgetUpdate } from "./ui/status-bar.ts";
export {
  listFonts,
  onFilesChanged,
  openInBrowser,
  readProjectInfo,
  readThemeColors,
  resolveReferences,
  sendKeys
} from "./project/workspace.ts";
export { ThemeColorKey } from "#src/protocol/areas/editor/workspace.js";
export type { FilesChanged, ThemeColors } from "#src/protocol/areas/editor/workspace.js";
export { findPadeSession } from "./project/pade.ts";
export type { PadeSessionOptions } from "./project/pade.ts";
export { PadeSendStatus } from "pade-ide-bridge";
export type { PadeSendResult, PadeSession } from "pade-ide-bridge";

/**
 * Opens a file in the editor, at a line and column when given (both from zero).
 *
 * @example
 *   await openFile({ path: "/project/src/a.ts", line: 4 });
 */
export function openFile(file: OpenFile) {
  return ideLink().sendMessage(MessageType.OPEN_FILE, file);
}

/**
 * The active text editor: file, text, selection and caret, or `null` when no editor is open.
 *
 * @example
 *   const editor = await readEditor();
 *   console.log(editor?.path, editor?.selectedText);
 */
export function readEditor() {
  return ideLink().sendMessage(MessageType.READ_EDITOR);
}

/**
 * Replaces the selection of the active editor (or inserts at the caret) as one undoable command.
 *
 * @example
 *   await replaceSelection("// TODO: ");
 */
export function replaceSelection(text: string) {
  return ideLink().sendMessage(MessageType.REPLACE_SELECTION, { text });
}

/**
 * Whether the plugin is active in the open project: the config's `activeWhen` holds, or there is none. The IDE already
 * hides the plugin's actions, tool windows and providers where it does not; this is for the plugin's own code.
 *
 * @example
 * if (!(await isProjectActive())) return;
 */
export function isProjectActive() {
  return ideLink().sendMessage(MessageType.IS_PROJECT_ACTIVE);
}

/**
 * Shows a tool window of the plugin and gives it the focus, opening it when it is closed.
 *
 * @example
 * await showToolWindow("Chat"); // the `title` of defineToolWindow, or the file name when there is none
 *
 * @param id - The tool window's id: its `title`, or the name of its file when it has none.
 */
export function showToolWindow(id: string) {
  return ideLink().sendMessage(MessageType.SHOW_TOOL_WINDOW, { id });
}
export { license } from "./project/license.ts";
export { LicenseState } from "#src/protocol/areas/platform/licensing.js";
export type { License } from "#src/protocol/areas/platform/licensing.js";
