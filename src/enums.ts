// Every closed set of values an option, a prop or a call takes, each one name
// for the value (`PanelLocation.LEFT`) and its type (`PanelLocation`):
// the IntelliJ Platform's own sets, named as the platform names them, the
// enums of the typed extension points, generated from the IDE's metadata, and
// the package's own sets. Re-exports only, so a plugin bundles just the sets
// it imports and `import type` costs nothing.

export { ActionGroup, GroupAnchor } from "./pipeline/kinds/actions/action-groups.ts";
export { Keymap } from "./pipeline/kinds/actions/shortcuts.ts";
export { ActionPlace } from "./protocol/areas/ui/actions.ts";
export { BannerStatus } from "./protocol/areas/editor/markers/banner.ts";
export { DiagnosticSeverity, DiagnosticTag, FixScope } from "./protocol/areas/language/insight/diagnostics.ts";
export { InlayPlacement } from "./protocol/areas/language/insight/inlays.ts";
export { ReferenceRole } from "./protocol/areas/language/insight/references.ts";
export { DropPosition } from "./protocol/names/widget-events.ts";
export { ExtensionOs } from "./manifest/point-schema.ts";
export { ExtensionPointArea } from "./manifest/declarative.ts";
export { PointType } from "./extensions/point/point-type.ts";
export * from "./manifest/generated/enums.ts";
export { FontStyle, ThemeParent } from "./theme/types.ts";
export { HighlighterLayer, LineStatus } from "./protocol/areas/editor/markers/decorations.ts";
export { GutterAlignment } from "./protocol/areas/editor/markers/gutter.ts";
export { MessageIcon } from "./protocol/areas/ui/dialogs.ts";
export { NotificationType } from "./protocol/areas/ui/notifications.ts";
export { ProgressLocation } from "./protocol/areas/ui/progress.ts";
export { ReleaseChannel } from "./cli/release/channel.ts";
export { ProviderKind } from "./protocol/areas/language/document/providers.ts";
export { VcsRefKind, VcsStatus } from "./protocol/areas/project/vcs.ts";
export { EditorPlacement } from "./pipeline/kinds/views/editor.ts";
export { SettingsParent } from "./pipeline/kinds/views/settings.ts";
export { StatusBarAlignment, StatusBarPriority } from "./pipeline/kinds/views/status-bar.ts";
export { StorageScope } from "./web-apis/storage/storage.ts";
export { ThemeColorKey } from "./protocol/areas/editor/workspace.ts";
export { ThreadDirective } from "./protocol/areas/platform/bridge.ts";
export { PanelLocation } from "./pipeline/kinds/views/tool-window.ts";
export { GoTo } from "./protocol/areas/navigation/workspace-symbols.ts";
export { LicenseState } from "./protocol/areas/platform/licensing.ts";
export { Capability } from "./protocol/names/capability.ts";
export { TokenColor } from "./grammar/token-color.ts";
export * from "./web-apis/downloads/enums.ts";
export * from "./web-apis/tabs/enums.ts";
export * from "./web-apis/commands/enums.ts";
export * from "./web-apis/storage/enums.ts";
export * from "./web-apis/device/enums.ts";
export * from "./web-apis/files/enums.ts";
export * from "./web-apis/indexeddb/enums.ts";
export * from "./web-apis/page/enums.ts";
export * from "./web-apis/bookmarks/enums.ts";
export * from "./web-apis/runtime/enums.ts";
export * from "./web-apis/media/enums.ts";
export * from "./web-apis/panels/enums.ts";
export * from "./web-apis/devices/enums.ts";
// The names of before the rename, for one minor version
export { StatusBarAnchor, StatusBarPosition, ToolWindowAnchor } from "./entrypoints/deprecated.ts";
