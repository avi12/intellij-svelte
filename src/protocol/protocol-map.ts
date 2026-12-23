import type { CustomEditorsProtocolMap } from "./areas/editor/custom-editors.ts";
import type { DiffProtocolMap } from "./areas/editor/diff.ts";
import type { DocumentsProtocolMap } from "./areas/editor/documents.ts";
import type { EditorProtocolMap } from "./areas/editor/editor.ts";
import type { EmbedsProtocolMap } from "./areas/editor/embeds.ts";
import type { BannerProtocolMap } from "./areas/editor/markers/banner.ts";
import type { DecorationsProtocolMap } from "./areas/editor/markers/decorations.ts";
import type { FoldingProtocolMap } from "./areas/editor/markers/folding.ts";
import type { GutterTextProtocolMap } from "./areas/editor/markers/gutter-text.ts";
import type { GutterProtocolMap } from "./areas/editor/markers/gutter.ts";
import type { LineMarkersProtocolMap } from "./areas/editor/markers/line-markers.ts";
import type { SyntaxTreeProtocolMap } from "./areas/editor/syntax-tree.ts";
import type { WorkspaceProtocolMap } from "./areas/editor/workspace.ts";
import type { BeforeRunProtocolMap } from "./areas/execution/before-run.ts";
import type { ConsoleLinksProtocolMap } from "./areas/execution/console-links.ts";
import type { DebugProtocolMap } from "./areas/execution/debug.ts";
import type { RunAnythingProtocolMap } from "./areas/execution/run-anything.ts";
import type { RunProtocolMap } from "./areas/execution/run.ts";
import type { ServicesProtocolMap } from "./areas/execution/services.ts";
import type { TestFilesProtocolMap } from "./areas/execution/test-files.ts";
import type { TestingProtocolMap } from "./areas/execution/testing.ts";
import type { CompletionProtocolMap } from "./areas/language/completion/completion.ts";
import type { FixesProtocolMap } from "./areas/language/completion/fixes.ts";
import type { InlineCompletionProtocolMap } from "./areas/language/completion/inline-completion.ts";
import type { IntentionsProtocolMap } from "./areas/language/completion/intentions.ts";
import type { SignatureHelpProtocolMap } from "./areas/language/completion/signature-help.ts";
import type { TypingProtocolMap } from "./areas/language/completion/typing.ts";
import type { FileIconsProtocolMap } from "./areas/language/document/file-icons.ts";
import type { ProvidersProtocolMap } from "./areas/language/document/providers.ts";
import type { EditorActionsProtocolMap } from "./areas/language/editing/editor-actions.ts";
import type { FormatterProtocolMap } from "./areas/language/editing/formatter.ts";
import type { PostfixProtocolMap } from "./areas/language/editing/postfix.ts";
import type { RefactoringProtocolMap } from "./areas/language/editing/refactoring.ts";
import type { RenameProtocolMap } from "./areas/language/editing/rename.ts";
import type { TemplateFunctionProtocolMap } from "./areas/language/editing/template-functions.ts";
import type { CodeVisionProtocolMap } from "./areas/language/insight/code-vision.ts";
import type { ColorsProtocolMap } from "./areas/language/insight/colors.ts";
import type { DiagnosticsProtocolMap } from "./areas/language/insight/diagnostics.ts";
import type { HierarchyProtocolMap } from "./areas/language/insight/hierarchy.ts";
import type { HighlightingProtocolMap } from "./areas/language/insight/highlighting.ts";
import type { HoverProtocolMap } from "./areas/language/insight/hover.ts";
import type { InlaysProtocolMap } from "./areas/language/insight/inlays.ts";
import type { PreviewsProtocolMap } from "./areas/language/insight/previews.ts";
import type { ReferencesProtocolMap } from "./areas/language/insight/references.ts";
import type { SpellingProtocolMap } from "./areas/language/insight/spelling.ts";
import type { DocumentSymbolsProtocolMap } from "./areas/navigation/document-symbols.ts";
import type { IndexesProtocolMap } from "./areas/navigation/indexes.ts";
import type { SearchProtocolMap } from "./areas/navigation/search.ts";
import type { TreeDecorationsProtocolMap } from "./areas/navigation/tree-decorations.ts";
import type { WorkspaceSymbolsProtocolMap } from "./areas/navigation/workspace-symbols.ts";
import type { AudioProtocolMap } from "./areas/platform/audio.ts";
import type { BridgeProtocolMap } from "./areas/platform/bridge.ts";
import type { ClipboardProtocolMap } from "./areas/platform/clipboard.ts";
import type { ErrorReportsProtocolMap } from "./areas/platform/error-reports.ts";
import type { ExtensionsProtocolMap } from "./areas/platform/extensions.ts";
import type { LanguageModelToolsProtocolMap } from "./areas/platform/language-model-tools.ts";
import type { LicensingProtocolMap } from "./areas/platform/licensing.ts";
import type { PropertiesProtocolMap } from "./areas/platform/properties.ts";
import type { SecretsProtocolMap } from "./areas/platform/secrets.ts";
import type { SessionProtocolMap } from "./areas/platform/session.ts";
import type { TrustProtocolMap } from "./areas/platform/trust.ts";
import type { UriHandlerProtocolMap } from "./areas/platform/uri-handler.ts";
import type { BuildSystemProtocolMap } from "./areas/project/build-system.ts";
import type { BuildToolProtocolMap } from "./areas/project/build-tool.ts";
import type { CapabilitiesProtocolMap } from "./areas/project/capabilities.ts";
import type { CheckinProtocolMap } from "./areas/project/checkin.ts";
import type { LogColumnProtocolMap } from "./areas/project/log-column.ts";
import type { TemplatesProtocolMap } from "./areas/project/templates.ts";
import type { VcsProtocolMap } from "./areas/project/vcs.ts";
import type { ActionsProtocolMap } from "./areas/ui/actions.ts";
import type { CanvasProtocolMap } from "./areas/ui/canvas.ts";
import type { DialogsProtocolMap } from "./areas/ui/dialogs.ts";
import type { IconsProtocolMap } from "./areas/ui/icons.ts";
import type { NotificationsProtocolMap } from "./areas/ui/notifications.ts";
import type { ProgressProtocolMap } from "./areas/ui/progress.ts";
import type { RenderingProtocolMap } from "./areas/ui/rendering.ts";
import type { SettingsProtocolMap } from "./areas/ui/settings.ts";
import type { StatusBarProtocolMap } from "./areas/ui/status-bar.ts";
import type { TerminalProtocolMap } from "./areas/ui/terminal.ts";
import type { WebViewProtocolMap } from "./areas/ui/web-view.ts";
import type { BookmarksProtocolMap } from "./areas/web/data/bookmarks.ts";
import type { DownloadsProtocolMap } from "./areas/web/data/downloads.ts";
import type { FilesProtocolMap } from "./areas/web/data/files.ts";
import type { StorageProtocolMap } from "./areas/web/data/storage.ts";
import type { MediaProtocolMap } from "./areas/web/runtime/media.ts";
import type { RuntimeProtocolMap } from "./areas/web/runtime/runtime.ts";
import type { BadgeProtocolMap } from "./areas/web/windows/badge.ts";
import type { CommandsProtocolMap } from "./areas/web/windows/commands.ts";
import type { OffscreenProtocolMap } from "./areas/web/windows/offscreen.ts";
import type { PanelsProtocolMap } from "./areas/web/windows/panels.ts";
import type { PictureInPictureProtocolMap } from "./areas/web/windows/picture-in-picture.ts";
import type { PrintingProtocolMap } from "./areas/web/windows/printing.ts";
import type { ScreensProtocolMap } from "./areas/web/windows/screens.ts";
import type { TabsProtocolMap } from "./areas/web/windows/tabs.ts";

/**
 * The whole conversation between the Node process and the Kotlin host, in the
 * shape of @webext-core/messaging's ProtocolMap: each key is a `MessageType`
 * member, each value says what the message carries and what answering it
 * returns. Both ends are typed from this one map, which is the areas' maps
 * together.
 */
export interface IdeProtocolMap
  extends
    TerminalProtocolMap,
    SessionProtocolMap,
    RenderingProtocolMap,
    ActionsProtocolMap,
    NotificationsProtocolMap,
    SettingsProtocolMap,
    CanvasProtocolMap,
    DialogsProtocolMap,
    EditorProtocolMap,
    DocumentsProtocolMap,
    SyntaxTreeProtocolMap,
    DecorationsProtocolMap,
    WebViewProtocolMap,
    CustomEditorsProtocolMap,
    EmbedsProtocolMap,
    ClipboardProtocolMap,
    PropertiesProtocolMap,
    TrustProtocolMap,
    SecretsProtocolMap,
    ErrorReportsProtocolMap,
    UriHandlerProtocolMap,
    LanguageModelToolsProtocolMap,
    WorkspaceProtocolMap,
    DiagnosticsProtocolMap,
    HighlightingProtocolMap,
    InlaysProtocolMap,
    PreviewsProtocolMap,
    CompletionProtocolMap,
    InlineCompletionProtocolMap,
    HoverProtocolMap,
    IntentionsProtocolMap,
    FixesProtocolMap,
    DiffProtocolMap,
    BeforeRunProtocolMap,
    ConsoleLinksProtocolMap,
    TestFilesProtocolMap,
    RunAnythingProtocolMap,
    ServicesProtocolMap,
    CodeVisionProtocolMap,
    SignatureHelpProtocolMap,
    HierarchyProtocolMap,
    TemplateFunctionProtocolMap,
    ReferencesProtocolMap,
    SpellingProtocolMap,
    ProvidersProtocolMap,
    BridgeProtocolMap,
    ExtensionsProtocolMap,
    IconsProtocolMap,
    ProgressProtocolMap,
    StatusBarProtocolMap,
    AudioProtocolMap,
    PostfixProtocolMap,
    RenameProtocolMap,
    RefactoringProtocolMap,
    BuildSystemProtocolMap,
    LogColumnProtocolMap,
    VcsProtocolMap,
    FormatterProtocolMap,
    EditorActionsProtocolMap,
    FoldingProtocolMap,
    LineMarkersProtocolMap,
    GutterProtocolMap,
    GutterTextProtocolMap,
    BannerProtocolMap,
    ColorsProtocolMap,
    DocumentSymbolsProtocolMap,
    WorkspaceSymbolsProtocolMap,
    SearchProtocolMap,
    IndexesProtocolMap,
    CapabilitiesProtocolMap,
    TreeDecorationsProtocolMap,
    TypingProtocolMap,
    FileIconsProtocolMap,
    TemplatesProtocolMap,
    CheckinProtocolMap,
    LicensingProtocolMap,
    BuildToolProtocolMap,
    RunProtocolMap,
    TestingProtocolMap,
    DebugProtocolMap,
    DownloadsProtocolMap,
    TabsProtocolMap,
    CommandsProtocolMap,
    StorageProtocolMap,
    FilesProtocolMap,
    BookmarksProtocolMap,
    RuntimeProtocolMap,
    MediaProtocolMap,
    BadgeProtocolMap,
    ScreensProtocolMap,
    OffscreenProtocolMap,
    PictureInPictureProtocolMap,
    PrintingProtocolMap,
    PanelsProtocolMap {}
