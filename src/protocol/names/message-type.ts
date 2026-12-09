import { BannerMessageType } from "#src/protocol/areas/editor/banner.js";
import { CustomEditorsMessageType } from "#src/protocol/areas/editor/custom-editors.js";
import { DecorationsMessageType } from "#src/protocol/areas/editor/decorations.js";
import { DiffMessageType } from "#src/protocol/areas/editor/diff.js";
import { DocumentsMessageType } from "#src/protocol/areas/editor/documents.js";
import { EditorMessageType } from "#src/protocol/areas/editor/editor.js";
import { EmbedsMessageType } from "#src/protocol/areas/editor/embeds.js";
import { FoldingMessageType } from "#src/protocol/areas/editor/folding.js";
import { LineMarkersMessageType } from "#src/protocol/areas/editor/line-markers.js";
import { SyntaxTreeMessageType } from "#src/protocol/areas/editor/syntax-tree.js";
import { WorkspaceMessageType } from "#src/protocol/areas/editor/workspace.js";
import { BeforeRunMessageType } from "#src/protocol/areas/execution/before-run.js";
import { ConsoleLinksMessageType } from "#src/protocol/areas/execution/console-links.js";
import { DebugMessageType } from "#src/protocol/areas/execution/debug.js";
import { RunMessageType } from "#src/protocol/areas/execution/run.js";
import { TestingMessageType } from "#src/protocol/areas/execution/testing.js";
import { CodeVisionMessageType } from "#src/protocol/areas/language/code-vision.js";
import { ColorsMessageType } from "#src/protocol/areas/language/colors.js";
import { CompletionMessageType } from "#src/protocol/areas/language/completion.js";
import { DiagnosticsMessageType } from "#src/protocol/areas/language/diagnostics.js";
import { FormatterMessageType } from "#src/protocol/areas/language/editing/formatter.js";
import { PostfixMessageType } from "#src/protocol/areas/language/editing/postfix.js";
import { RefactoringMessageType } from "#src/protocol/areas/language/editing/refactoring.js";
import { RenameMessageType } from "#src/protocol/areas/language/editing/rename.js";
import { TemplateFunctionMessageType } from "#src/protocol/areas/language/editing/template-functions.js";
import { FileIconsMessageType } from "#src/protocol/areas/language/file-icons.js";
import { HierarchyMessageType } from "#src/protocol/areas/language/hierarchy.js";
import { HoverMessageType } from "#src/protocol/areas/language/hover.js";
import { InlaysMessageType } from "#src/protocol/areas/language/inlays.js";
import { InlineCompletionMessageType } from "#src/protocol/areas/language/inline-completion.js";
import { IntentionsMessageType } from "#src/protocol/areas/language/intentions.js";
import { ProvidersMessageType } from "#src/protocol/areas/language/providers.js";
import { ReferencesMessageType } from "#src/protocol/areas/language/references.js";
import { SignatureHelpMessageType } from "#src/protocol/areas/language/signature-help.js";
import { TypingMessageType } from "#src/protocol/areas/language/typing.js";
import { DocumentSymbolsMessageType } from "#src/protocol/areas/navigation/document-symbols.js";
import { IndexesMessageType } from "#src/protocol/areas/navigation/indexes.js";
import { SearchMessageType } from "#src/protocol/areas/navigation/search.js";
import { TreeDecorationsMessageType } from "#src/protocol/areas/navigation/tree-decorations.js";
import { WorkspaceSymbolsMessageType } from "#src/protocol/areas/navigation/workspace-symbols.js";
import { AudioMessageType } from "#src/protocol/areas/platform/audio.js";
import { BridgeMessageType } from "#src/protocol/areas/platform/bridge.js";
import { ClipboardMessageType } from "#src/protocol/areas/platform/clipboard.js";
import { ExtensionsMessageType } from "#src/protocol/areas/platform/extensions.js";
import { LicensingMessageType } from "#src/protocol/areas/platform/licensing.js";
import { PropertiesMessageType } from "#src/protocol/areas/platform/properties.js";
import { SecretsMessageType } from "#src/protocol/areas/platform/secrets.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { TrustMessageType } from "#src/protocol/areas/platform/trust.js";
import { BuildSystemMessageType } from "#src/protocol/areas/project/build-system.js";
import { BuildToolMessageType } from "#src/protocol/areas/project/build-tool.js";
import { CheckinMessageType } from "#src/protocol/areas/project/checkin.js";
import { LogColumnMessageType } from "#src/protocol/areas/project/log-column.js";
import { TemplatesMessageType } from "#src/protocol/areas/project/templates.js";
import { VcsMessageType } from "#src/protocol/areas/project/vcs.js";
import { ActionsMessageType } from "#src/protocol/areas/ui/actions.js";
import { CanvasMessageType } from "#src/protocol/areas/ui/canvas.js";
import { DialogsMessageType } from "#src/protocol/areas/ui/dialogs.js";
import { IconsMessageType } from "#src/protocol/areas/ui/icons.js";
import { NotificationsMessageType } from "#src/protocol/areas/ui/notifications.js";
import { ProgressMessageType } from "#src/protocol/areas/ui/progress.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { StatusBarMessageType } from "#src/protocol/areas/ui/status-bar.js";
import { WebViewMessageType } from "#src/protocol/areas/ui/web-view.js";
import { BadgeMessageType } from "#src/protocol/areas/web/badge.js";
import { BookmarksMessageType } from "#src/protocol/areas/web/bookmarks.js";
import { CommandsMessageType } from "#src/protocol/areas/web/commands.js";
import { DownloadsMessageType } from "#src/protocol/areas/web/downloads.js";
import { FilesMessageType } from "#src/protocol/areas/web/files.js";
import { MediaMessageType } from "#src/protocol/areas/web/media.js";
import { OffscreenMessageType } from "#src/protocol/areas/web/offscreen.js";
import { PanelsMessageType } from "#src/protocol/areas/web/panels.js";
import { PictureInPictureMessageType } from "#src/protocol/areas/web/picture-in-picture.js";
import { PrintingMessageType } from "#src/protocol/areas/web/printing.js";
import { RuntimeMessageType } from "#src/protocol/areas/web/runtime.js";
import { ScreensMessageType } from "#src/protocol/areas/web/screens.js";
import { StorageMessageType } from "#src/protocol/areas/web/storage.js";
import { TabsMessageType } from "#src/protocol/areas/web/tabs.js";

/**
 * Every message either end of the link can send, named once: the areas in
 * `areas/` each name their own, and this is all of them. A new area is one
 * line here, one in `protocol-map.ts` and one in `schemas.ts`.
 */
export const MessageType = {
  ...SessionMessageType,
  ...RenderingMessageType,
  ...ActionsMessageType,
  ...NotificationsMessageType,
  ...CanvasMessageType,
  ...DialogsMessageType,
  ...EditorMessageType,
  ...DocumentsMessageType,
  ...CustomEditorsMessageType,
  ...SyntaxTreeMessageType,
  ...DecorationsMessageType,
  ...WebViewMessageType,
  ...EmbedsMessageType,
  ...ClipboardMessageType,
  ...PropertiesMessageType,
  ...TrustMessageType,
  ...SecretsMessageType,
  ...WorkspaceMessageType,
  ...DiagnosticsMessageType,
  ...InlaysMessageType,
  ...CompletionMessageType,
  ...InlineCompletionMessageType,
  ...HoverMessageType,
  ...IntentionsMessageType,
  ...DiffMessageType,
  ...BeforeRunMessageType,
  ...ConsoleLinksMessageType,
  ...CodeVisionMessageType,
  ...SignatureHelpMessageType,
  ...HierarchyMessageType,
  ...TemplateFunctionMessageType,
  ...ReferencesMessageType,
  ...ProvidersMessageType,
  ...BridgeMessageType,
  ...ExtensionsMessageType,
  ...IconsMessageType,
  ...ProgressMessageType,
  ...StatusBarMessageType,
  ...AudioMessageType,
  ...PostfixMessageType,
  ...RenameMessageType,
  ...RefactoringMessageType,
  ...BuildSystemMessageType,
  ...LogColumnMessageType,
  ...VcsMessageType,
  ...FormatterMessageType,
  ...FoldingMessageType,
  ...LineMarkersMessageType,
  ...BannerMessageType,
  ...ColorsMessageType,
  ...DocumentSymbolsMessageType,
  ...WorkspaceSymbolsMessageType,
  ...SearchMessageType,
  ...IndexesMessageType,
  ...TreeDecorationsMessageType,
  ...TypingMessageType,
  ...FileIconsMessageType,
  ...TemplatesMessageType,
  ...CheckinMessageType,
  ...LicensingMessageType,
  ...BuildToolMessageType,
  ...RunMessageType,
  ...TestingMessageType,
  ...DebugMessageType,
  ...DownloadsMessageType,
  ...TabsMessageType,
  ...CommandsMessageType,
  ...StorageMessageType,
  ...FilesMessageType,
  ...BookmarksMessageType,
  ...RuntimeMessageType,
  ...MediaMessageType,
  ...BadgeMessageType,
  ...ScreensMessageType,
  ...OffscreenMessageType,
  ...PictureInPictureMessageType,
  ...PrintingMessageType,
  ...PanelsMessageType
} as const;

/** One member of `MessageType`. */
export type MessageType = (typeof MessageType)[keyof typeof MessageType];

/** The version both ends must agree on in `hello`; bump it when a message changes shape. */
export const PROTOCOL_VERSION = 33;
