import { CustomEditorsMessageType } from "#src/protocol/areas/editor/custom-editors.js";
import { DiffMessageType } from "#src/protocol/areas/editor/diff.js";
import { DocumentsMessageType } from "#src/protocol/areas/editor/documents.js";
import { EditorMessageType } from "#src/protocol/areas/editor/editor.js";
import { EmbedsMessageType } from "#src/protocol/areas/editor/embeds.js";
import { BannerMessageType } from "#src/protocol/areas/editor/markers/banner.js";
import { DecorationsMessageType } from "#src/protocol/areas/editor/markers/decorations.js";
import { FoldingMessageType } from "#src/protocol/areas/editor/markers/folding.js";
import { GutterTextMessageType } from "#src/protocol/areas/editor/markers/gutter-text.js";
import { GutterMessageType } from "#src/protocol/areas/editor/markers/gutter.js";
import { LineMarkersMessageType } from "#src/protocol/areas/editor/markers/line-markers.js";
import { SyntaxTreeMessageType } from "#src/protocol/areas/editor/syntax-tree.js";
import { WorkspaceMessageType } from "#src/protocol/areas/editor/workspace.js";
import { BeforeRunMessageType } from "#src/protocol/areas/execution/before-run.js";
import { ConsoleLinksMessageType } from "#src/protocol/areas/execution/console-links.js";
import { DebugMessageType } from "#src/protocol/areas/execution/debug.js";
import { RunAnythingMessageType } from "#src/protocol/areas/execution/run-anything.js";
import { RunMessageType } from "#src/protocol/areas/execution/run.js";
import { ServicesMessageType } from "#src/protocol/areas/execution/services.js";
import { TestFilesMessageType } from "#src/protocol/areas/execution/test-files.js";
import { TestingMessageType } from "#src/protocol/areas/execution/testing.js";
import { CompletionMessageType } from "#src/protocol/areas/language/completion/completion.js";
import { FixesMessageType } from "#src/protocol/areas/language/completion/fixes.js";
import { InlineCompletionMessageType } from "#src/protocol/areas/language/completion/inline-completion.js";
import { IntentionsMessageType } from "#src/protocol/areas/language/completion/intentions.js";
import { SignatureHelpMessageType } from "#src/protocol/areas/language/completion/signature-help.js";
import { TypingMessageType } from "#src/protocol/areas/language/completion/typing.js";
import { FileIconsMessageType } from "#src/protocol/areas/language/document/file-icons.js";
import { ProvidersMessageType } from "#src/protocol/areas/language/document/providers.js";
import { EditorActionsMessageType } from "#src/protocol/areas/language/editing/editor-actions.js";
import { FormatterMessageType } from "#src/protocol/areas/language/editing/formatter.js";
import { PostfixMessageType } from "#src/protocol/areas/language/editing/postfix.js";
import { RefactoringMessageType } from "#src/protocol/areas/language/editing/refactoring.js";
import { RenameMessageType } from "#src/protocol/areas/language/editing/rename.js";
import { TemplateFunctionMessageType } from "#src/protocol/areas/language/editing/template-functions.js";
import { CodeVisionMessageType } from "#src/protocol/areas/language/insight/code-vision.js";
import { ColorsMessageType } from "#src/protocol/areas/language/insight/colors.js";
import { DiagnosticsMessageType } from "#src/protocol/areas/language/insight/diagnostics.js";
import { HierarchyMessageType } from "#src/protocol/areas/language/insight/hierarchy.js";
import { HighlightingMessageType } from "#src/protocol/areas/language/insight/highlighting.js";
import { HoverMessageType } from "#src/protocol/areas/language/insight/hover.js";
import { InlaysMessageType } from "#src/protocol/areas/language/insight/inlays.js";
import { PreviewsMessageType } from "#src/protocol/areas/language/insight/previews.js";
import { ReferencesMessageType } from "#src/protocol/areas/language/insight/references.js";
import { SpellingMessageType } from "#src/protocol/areas/language/insight/spelling.js";
import { DocumentSymbolsMessageType } from "#src/protocol/areas/navigation/document-symbols.js";
import { IndexesMessageType } from "#src/protocol/areas/navigation/indexes.js";
import { SearchMessageType } from "#src/protocol/areas/navigation/search.js";
import { TreeDecorationsMessageType } from "#src/protocol/areas/navigation/tree-decorations.js";
import { WorkspaceSymbolsMessageType } from "#src/protocol/areas/navigation/workspace-symbols.js";
import { AudioMessageType } from "#src/protocol/areas/platform/audio.js";
import { BridgeMessageType } from "#src/protocol/areas/platform/bridge.js";
import { ClipboardMessageType } from "#src/protocol/areas/platform/clipboard.js";
import { ErrorReportsMessageType } from "#src/protocol/areas/platform/error-reports.js";
import { ExtensionsMessageType } from "#src/protocol/areas/platform/extensions.js";
import { LanguageModelToolsMessageType } from "#src/protocol/areas/platform/language-model-tools.js";
import { LicensingMessageType } from "#src/protocol/areas/platform/licensing.js";
import { PropertiesMessageType } from "#src/protocol/areas/platform/properties.js";
import { SecretsMessageType } from "#src/protocol/areas/platform/secrets.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { TrustMessageType } from "#src/protocol/areas/platform/trust.js";
import { UriHandlerMessageType } from "#src/protocol/areas/platform/uri-handler.js";
import { BuildSystemMessageType } from "#src/protocol/areas/project/build-system.js";
import { BuildToolMessageType } from "#src/protocol/areas/project/build-tool.js";
import { CapabilitiesMessageType } from "#src/protocol/areas/project/capabilities.js";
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
import { SettingsMessageType } from "#src/protocol/areas/ui/settings.js";
import { StatusBarMessageType } from "#src/protocol/areas/ui/status-bar.js";
import { TerminalMessageType } from "#src/protocol/areas/ui/terminal.js";
import { WebViewMessageType } from "#src/protocol/areas/ui/web-view.js";
import { BookmarksMessageType } from "#src/protocol/areas/web/data/bookmarks.js";
import { DownloadsMessageType } from "#src/protocol/areas/web/data/downloads.js";
import { FilesMessageType } from "#src/protocol/areas/web/data/files.js";
import { StorageMessageType } from "#src/protocol/areas/web/data/storage.js";
import { MediaMessageType } from "#src/protocol/areas/web/runtime/media.js";
import { RuntimeMessageType } from "#src/protocol/areas/web/runtime/runtime.js";
import { BadgeMessageType } from "#src/protocol/areas/web/windows/badge.js";
import { CommandsMessageType } from "#src/protocol/areas/web/windows/commands.js";
import { OffscreenMessageType } from "#src/protocol/areas/web/windows/offscreen.js";
import { PanelsMessageType } from "#src/protocol/areas/web/windows/panels.js";
import { PictureInPictureMessageType } from "#src/protocol/areas/web/windows/picture-in-picture.js";
import { PrintingMessageType } from "#src/protocol/areas/web/windows/printing.js";
import { ScreensMessageType } from "#src/protocol/areas/web/windows/screens.js";
import { TabsMessageType } from "#src/protocol/areas/web/windows/tabs.js";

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
  ...SettingsMessageType,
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
  ...ErrorReportsMessageType,
  ...UriHandlerMessageType,
  ...LanguageModelToolsMessageType,
  ...WorkspaceMessageType,
  ...DiagnosticsMessageType,
  ...HighlightingMessageType,
  ...InlaysMessageType,
  ...CompletionMessageType,
  ...InlineCompletionMessageType,
  ...HoverMessageType,
  ...IntentionsMessageType,
  ...FixesMessageType,
  ...DiffMessageType,
  ...BeforeRunMessageType,
  ...ConsoleLinksMessageType,
  ...TestFilesMessageType,
  ...RunAnythingMessageType,
  ...ServicesMessageType,
  ...CodeVisionMessageType,
  ...SignatureHelpMessageType,
  ...HierarchyMessageType,
  ...TemplateFunctionMessageType,
  ...ReferencesMessageType,
  ...SpellingMessageType,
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
  ...EditorActionsMessageType,
  ...FoldingMessageType,
  ...LineMarkersMessageType,
  ...GutterMessageType,
  ...GutterTextMessageType,
  ...BannerMessageType,
  ...ColorsMessageType,
  ...DocumentSymbolsMessageType,
  ...WorkspaceSymbolsMessageType,
  ...SearchMessageType,
  ...IndexesMessageType,
  ...CapabilitiesMessageType,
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
  ...PanelsMessageType,
  ...PreviewsMessageType,
  ...TerminalMessageType
} as const;

/** The version both ends must agree on in `hello`; bump it when a message changes shape. */
export const PROTOCOL_VERSION = 50;
