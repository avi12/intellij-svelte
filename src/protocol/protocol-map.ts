import type { BannerProtocolMap } from "./areas/editor/banner.ts";
import type { CustomEditorsProtocolMap } from "./areas/editor/custom-editors.ts";
import type { DecorationsProtocolMap } from "./areas/editor/decorations.ts";
import type { DiffProtocolMap } from "./areas/editor/diff.ts";
import type { DocumentsProtocolMap } from "./areas/editor/documents.ts";
import type { EditorProtocolMap } from "./areas/editor/editor.ts";
import type { EmbedsProtocolMap } from "./areas/editor/embeds.ts";
import type { FoldingProtocolMap } from "./areas/editor/folding.ts";
import type { LineMarkersProtocolMap } from "./areas/editor/line-markers.ts";
import type { SyntaxTreeProtocolMap } from "./areas/editor/syntax-tree.ts";
import type { WorkspaceProtocolMap } from "./areas/editor/workspace.ts";
import type { BeforeRunProtocolMap } from "./areas/execution/before-run.ts";
import type { ConsoleLinksProtocolMap } from "./areas/execution/console-links.ts";
import type { DebugProtocolMap } from "./areas/execution/debug.ts";
import type { RunProtocolMap } from "./areas/execution/run.ts";
import type { TestingProtocolMap } from "./areas/execution/testing.ts";
import type { CodeVisionProtocolMap } from "./areas/language/code-vision.ts";
import type { ColorsProtocolMap } from "./areas/language/colors.ts";
import type { CompletionProtocolMap } from "./areas/language/completion.ts";
import type { DiagnosticsProtocolMap } from "./areas/language/diagnostics.ts";
import type { FormatterProtocolMap } from "./areas/language/editing/formatter.ts";
import type { PostfixProtocolMap } from "./areas/language/editing/postfix.ts";
import type { RefactoringProtocolMap } from "./areas/language/editing/refactoring.ts";
import type { RenameProtocolMap } from "./areas/language/editing/rename.ts";
import type { TemplateFunctionProtocolMap } from "./areas/language/editing/template-functions.ts";
import type { FileIconsProtocolMap } from "./areas/language/file-icons.ts";
import type { HierarchyProtocolMap } from "./areas/language/hierarchy.ts";
import type { HoverProtocolMap } from "./areas/language/hover.ts";
import type { InlaysProtocolMap } from "./areas/language/inlays.ts";
import type { InlineCompletionProtocolMap } from "./areas/language/inline-completion.ts";
import type { IntentionsProtocolMap } from "./areas/language/intentions.ts";
import type { ProvidersProtocolMap } from "./areas/language/providers.ts";
import type { ReferencesProtocolMap } from "./areas/language/references.ts";
import type { SignatureHelpProtocolMap } from "./areas/language/signature-help.ts";
import type { TypingProtocolMap } from "./areas/language/typing.ts";
import type { DocumentSymbolsProtocolMap } from "./areas/navigation/document-symbols.ts";
import type { IndexesProtocolMap } from "./areas/navigation/indexes.ts";
import type { SearchProtocolMap } from "./areas/navigation/search.ts";
import type { TreeDecorationsProtocolMap } from "./areas/navigation/tree-decorations.ts";
import type { WorkspaceSymbolsProtocolMap } from "./areas/navigation/workspace-symbols.ts";
import type { AudioProtocolMap } from "./areas/platform/audio.ts";
import type { BridgeProtocolMap } from "./areas/platform/bridge.ts";
import type { ClipboardProtocolMap } from "./areas/platform/clipboard.ts";
import type { ExtensionsProtocolMap } from "./areas/platform/extensions.ts";
import type { LicensingProtocolMap } from "./areas/platform/licensing.ts";
import type { PropertiesProtocolMap } from "./areas/platform/properties.ts";
import type { SecretsProtocolMap } from "./areas/platform/secrets.ts";
import type { SessionProtocolMap } from "./areas/platform/session.ts";
import type { TrustProtocolMap } from "./areas/platform/trust.ts";
import type { BuildSystemProtocolMap } from "./areas/project/build-system.ts";
import type { BuildToolProtocolMap } from "./areas/project/build-tool.ts";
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
import type { StatusBarProtocolMap } from "./areas/ui/status-bar.ts";
import type { WebViewProtocolMap } from "./areas/ui/web-view.ts";
import type { BadgeProtocolMap } from "./areas/web/badge.ts";
import type { BookmarksProtocolMap } from "./areas/web/bookmarks.ts";
import type { CommandsProtocolMap } from "./areas/web/commands.ts";
import type { DownloadsProtocolMap } from "./areas/web/downloads.ts";
import type { FilesProtocolMap } from "./areas/web/files.ts";
import type { MediaProtocolMap } from "./areas/web/media.ts";
import type { OffscreenProtocolMap } from "./areas/web/offscreen.ts";
import type { PanelsProtocolMap } from "./areas/web/panels.ts";
import type { PictureInPictureProtocolMap } from "./areas/web/picture-in-picture.ts";
import type { PrintingProtocolMap } from "./areas/web/printing.ts";
import type { RuntimeProtocolMap } from "./areas/web/runtime.ts";
import type { ScreensProtocolMap } from "./areas/web/screens.ts";
import type { StorageProtocolMap } from "./areas/web/storage.ts";
import type { TabsProtocolMap } from "./areas/web/tabs.ts";

/**
 * The whole conversation between the Node process and the Kotlin host, in the
 * shape of @webext-core/messaging's ProtocolMap: each key is a `MessageType`
 * member, each value says what the message carries and what answering it
 * returns. Both ends are typed from this one map, which is the areas' maps
 * together.
 */
export interface IdeProtocolMap
  extends
    SessionProtocolMap,
    RenderingProtocolMap,
    ActionsProtocolMap,
    NotificationsProtocolMap,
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
    WorkspaceProtocolMap,
    DiagnosticsProtocolMap,
    InlaysProtocolMap,
    CompletionProtocolMap,
    InlineCompletionProtocolMap,
    HoverProtocolMap,
    IntentionsProtocolMap,
    DiffProtocolMap,
    BeforeRunProtocolMap,
    ConsoleLinksProtocolMap,
    CodeVisionProtocolMap,
    SignatureHelpProtocolMap,
    HierarchyProtocolMap,
    TemplateFunctionProtocolMap,
    ReferencesProtocolMap,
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
    FoldingProtocolMap,
    LineMarkersProtocolMap,
    BannerProtocolMap,
    ColorsProtocolMap,
    DocumentSymbolsProtocolMap,
    WorkspaceSymbolsProtocolMap,
    SearchProtocolMap,
    IndexesProtocolMap,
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
