// What an IDE has and a browser does not: the editor and the project.

import type { OpenFile } from "#src/protocol/areas/editor/editor.js";
import { EditorMessageType } from "#src/protocol/areas/editor/editor.js";

import { ideLink } from "./connection.ts";

// One group per area, in the order of the protocol's areas.
export { ActionPlace } from "#src/protocol/areas/ui/actions.js";
export type { ActionContext } from "#src/protocol/areas/ui/actions.js";
export { IdeNotConnectedError } from "./connection.ts";
export { runForPluginLifetime } from "./session.ts";
export { showDiff, showMerge } from "./editor/documents/diff.ts";
export type { DiffRequest, MergeRequest } from "#src/protocol/areas/editor/diff.js";
export { addHighlighters } from "./editor/highlights/decorations.ts";
export type { HighlightersOptions, HighlightersStyle } from "./editor/highlights/decorations.ts";
export type { GutterClick, GutterIcon, GutterMenuEntry } from "./editor/gutter/gutter-icon.ts";
export { GutterAlignment } from "#src/protocol/areas/editor/markers/gutter.js";
export { HighlighterLayer, LineStatus } from "#src/protocol/areas/editor/markers/decorations.js";
export type {
  AddHighlighters,
  HighlighterStyle,
  HighlightRange
} from "#src/protocol/areas/editor/markers/decorations.js";
export { readEditor } from "./editor/documents/active-editor.ts";
export { applyEdits, onDocumentChanged, onEditorClosed, readDocument, scrollTo } from "./editor/documents/documents.ts";
export { atReference, readSelection, selectionReference } from "./editor/documents/selection.ts";
export type { EditorSelection, SelectionReferenceFormat } from "./editor/documents/selection.ts";
export {
  insertAfterNode,
  insertBeforeNode,
  readSyntaxTree,
  readUastTree,
  replaceNode
} from "./editor/syntax/syntax-tree.ts";
export type { NodeText } from "./editor/syntax/syntax-tree.ts";
export { querySelector, querySelectorAll, WalkAction, walkSyntaxTree } from "./editor/syntax/syntax-query.ts";
export type { SyntaxVisitor, SyntaxVisitors, WalkContext } from "./editor/syntax/syntax-query.ts";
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
export { mountEmbed } from "./editor/embeds/embeds.ts";
export type { EmbedOptions } from "./editor/embeds/embeds.ts";
export { hasCapability, onCapabilityChanged } from "./project/capabilities/capabilities.ts";
export type { CapabilityWaitOptions } from "./project/capabilities/capability-wait.ts";
export { Capability } from "#src/protocol/names/capability.js";
export { CapabilityUnavailableError } from "#src/messaging/capability-error.js";
export { allIndexKeys, queryIndex } from "./project/framework/indexes.ts";
export type { IndexOccurrence } from "#src/protocol/areas/navigation/indexes.js";
export { hideCoverage, parseLcov, showCoverage } from "./editor/highlights/coverage.ts";
export type { CoveredFile, CoveredLine } from "./editor/highlights/coverage.ts";
export { offerFrameworkSupport } from "./project/framework/framework.ts";
export type { FrameworkSupport } from "./project/framework/framework.ts";
export { changedFiles } from "./project/workspace/changed-files.ts";
export { FileKind, findProjectFiles } from "./project/files/find-files.ts";
export type { FindFilesOptions } from "./project/files/find-files.ts";
export { FILE_LIMIT, SKIPPED_FOLDERS } from "./project/files/skipped-folders.ts";
export type { ChangedFilesOptions } from "./project/workspace/changed-files.ts";
export { refreshProviders } from "./project/framework/providers.ts";
export type { ProviderKind } from "#src/protocol/areas/language/document/providers.js";
export { pickValue, pickValues } from "./ui/quick-pick.ts";
export type { PickItem, PickOptions } from "./ui/quick-pick.ts";
export { withProgress } from "./ui/progress.ts";
export type { Progress, ProgressOptions } from "./ui/progress.ts";
export { ProgressLocation } from "#src/protocol/areas/ui/progress.js";
export { setStatusBarMessage, showHint } from "./ui/status-bar.ts";
export type { StatusBarWidget, StatusBarWidgetUpdate } from "./ui/status-bar.ts";
export { readProjectInfo, readThemeColors, resolveReferences, sendKeys } from "./project/workspace/workspace.ts";
export { ThemeColorKey } from "#src/protocol/areas/editor/workspace.js";
export type { ThemeColors } from "#src/protocol/areas/editor/workspace.js";
export { findPadeSession } from "./project/framework/pade.ts";
export type { PadeSessionOptions } from "./project/framework/pade.ts";
export { PadeSendStatus } from "pade-ide-bridge";
export type { PadeSendResult, PadeSession } from "pade-ide-bridge";

/**
 * Opens a file in the editor, at a line and column when given (both from zero).
 *
 * @example
 *   await openFile({ path: "/project/src/a.ts", line: 4 });
 */
export function openFile(file: OpenFile) {
  return ideLink().sendMessage(EditorMessageType.OPEN_FILE, file);
}

/**
 * Replaces the selection of the active editor (or inserts at the caret) as one undoable command.
 *
 * @example
 *   await replaceSelection("// TODO: ");
 */
export function replaceSelection(text: string) {
  return ideLink().sendMessage(EditorMessageType.REPLACE_SELECTION, { text });
}

/**
 * Whether the plugin is active in the open project: the config's `activeWhen` holds, or there is none. The IDE already
 * hides the plugin's actions, tool windows and providers where it does not; this is for the plugin's own code.
 *
 * @example
 * if (!(await isProjectActive())) return;
 */
export function isProjectActive() {
  return ideLink().sendMessage(EditorMessageType.IS_PROJECT_ACTIVE);
}
export { license } from "./project/access/license.ts";
export { isProjectTrusted, whenProjectTrusted } from "./project/access/trust.ts";
export { LicenseState } from "#src/protocol/areas/platform/licensing.js";
export type { License } from "#src/protocol/areas/platform/licensing.js";
