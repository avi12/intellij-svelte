export type { ActionHandler, ActionUpdater, CommandOptions } from "#src/pipeline/kinds/actions/action.js";
export type { ActionIcon, ActionUpdate } from "#src/protocol/areas/ui/actions.js";
export { ActionGroup, GroupAnchor } from "#src/pipeline/kinds/actions/action-groups.js";
export type { ActionGroupOptions } from "#src/pipeline/kinds/actions/action-groups.js";
export { Keymap } from "#src/pipeline/kinds/actions/shortcuts.js";
export type { ActionShortcut } from "#src/pipeline/kinds/actions/shortcuts.js";
export { EditorPlacement } from "#src/pipeline/kinds/views/editor.js";
export type { EditorDocument, EditorOptions, EditorProps } from "#src/pipeline/kinds/views/editor.js";
export { SettingsParent } from "#src/pipeline/kinds/views/settings.js";
export type { SettingsPageOptions } from "#src/pipeline/kinds/views/settings.js";
export { StatusBarAlignment, StatusBarPriority } from "#src/pipeline/kinds/views/status-bar.js";
export type { StatusBarItemOptions } from "#src/pipeline/kinds/views/status-bar.js";
export { ToolbarPlacement } from "#src/pipeline/kinds/views/toolbar.js";
export type { ToolbarItemOptions } from "#src/pipeline/kinds/views/toolbar.js";
export { PanelLocation } from "#src/pipeline/kinds/views/tool-window.js";
export type { PanelOptions } from "#src/pipeline/kinds/views/tool-window.js";

export { defineExtension } from "#src/extensions/define.js";
export { defineExtensionPoint } from "#src/extensions/point/define-point.js";
export type {
  ExtensionPointOptions,
  PointImplementation,
  PointMethod,
  PointParameter
} from "#src/extensions/point/define-point.js";
export { PointType } from "#src/extensions/point/point-type.js";
export type { ExtensionDefinition, ExtensionOptions, Handle, PointName } from "#src/extensions/types.js";
export {
  defineBackground,
  defineCommand,
  defineConfig,
  defineEditor,
  defineErrorReporter,
  definePanel,
  defineSettingsPage,
  defineStatusBarItem,
  defineTheme,
  defineToolbarItem
} from "./define/define.ts";
export type { Config, Manifest } from "./options.ts";
export type { ActionGroupId, Register } from "./register.ts";
export * from "./cosmetics.ts";
export * from "./language.ts";
export { FontStyle, ThemeParent } from "#src/theme/types.js";
export type {
  HexColor,
  LightDark,
  ThemeEditorScheme,
  ThemeEffect,
  ThemeOptions,
  ThemeTextAttributes
} from "#src/theme/types.js";
export * from "./navigation.ts";
export {
  defineBuildSystem,
  defineBuildTool,
  defineCheckinHandler,
  defineFacet,
  defineFileTemplate,
  defineLogColumn,
  defineProjectTemplate,
  defineSdk,
  defineSourceControl
} from "./project.ts";
export type {
  TemplateContext,
  TemplateFiles,
  TemplateOptions,
  TemplateProps
} from "#src/pipeline/kinds/project/template.js";
export type { CheckinOptions } from "#src/pipeline/kinds/project/checkin.js";
export type { LogColumnOptions } from "#src/pipeline/kinds/project/log-column.js";
export type { SourceControlOptions, VcsChange, VcsCommitChange, VcsRevision } from "#src/pipeline/kinds/project/vcs.js";
export type { LogCommit } from "#src/protocol/areas/project/log-column.js";
export type { CheckinCommit, CommitMessageRequest } from "#src/protocol/areas/project/checkin.js";
export type { ErrorReporterOptions } from "#src/pipeline/kinds/error-reporter.js";
export { defineLanguageModelTool, defineUriHandler } from "./define/define-platform.ts";
export type {
  JsonObjectSchema,
  LanguageModelToolOptions,
  ToolInput,
  ToolInputSchema,
  ToolResult
} from "#src/pipeline/kinds/platform/language-model-tool.js";
export type { UriHandlerOptions } from "#src/pipeline/kinds/platform/uri-handler.js";
export type { ErrorReport, SubmittedErrorReport } from "#src/protocol/areas/platform/error-reports.js";
export type { SpellingOptions } from "#src/pipeline/kinds/language/spelling.js";
export type { SpellingRanges } from "#src/protocol/areas/language/insight/spelling.js";
export type { BuildSystemOptions } from "#src/pipeline/kinds/project/build-system.js";
export {
  BUILD_TASK_GROUP,
  BuildDependencyScope,
  BuildProblemSeverity,
  BuildStepStatus
} from "#src/protocol/areas/project/build-system.js";
export type {
  BuildProblem,
  BuildProject,
  BuildStep,
  BuildStepOptions,
  BuildStepProgress,
  BuildTaskRun
} from "#src/protocol/areas/project/build-system.js";
export type { BuildToolOptions } from "#src/pipeline/kinds/project/build-tool.js";
export type { FacetOptions } from "#src/pipeline/kinds/project/model/facet.js";
export type { SdkOptions } from "#src/pipeline/kinds/project/model/sdk.js";
export type { BuildReload } from "#src/protocol/areas/project/build-tool.js";
export type {
  ProducedConfiguration,
  ProducerFile,
  RunCommand,
  RunConfigurationDefinition,
  RunContext,
  RunEditorProps,
  RunProducer
} from "#src/pipeline/kinds/execution/run-definition.js";
export { defineIdeTests, defineRunAnything, defineRunConfiguration, defineServices, defineTests } from "./run.ts";
export type { TestFilesOptions } from "#src/pipeline/kinds/execution/tests/test-files.js";
export type { CreatedTest } from "#src/protocol/areas/execution/test-files.js";
export type { RunAnythingOptions } from "#src/pipeline/kinds/execution/tools/run-anything.js";
export type { RunAnythingSuggestion } from "#src/protocol/areas/execution/run-anything.js";
export type { ServicesOptions } from "#src/pipeline/kinds/execution/tools/services.js";
export type { ServiceItem } from "#src/protocol/areas/execution/services.js";
export type {
  IdeGutterIcon,
  IdeHighlight,
  IdeTestContext,
  IdeTestFile,
  IdeTests
} from "#src/pipeline/kinds/execution/tests/ide-test-definition.js";
export { tapReporter } from "#src/pipeline/kinds/execution/tests/tap.js";
export { TestStatus } from "#src/pipeline/kinds/execution/tests/test-results.js";
export type { TestReporter, TestResult } from "#src/pipeline/kinds/execution/tests/test-results.js";
export type { RerunContext, RunTests } from "#src/pipeline/kinds/execution/run-definition.js";
export type { GutterFile, GutterRun, RunGutter } from "#src/pipeline/kinds/execution/run-definition.js";
export {
  defineBeforeRunTask,
  defineCodeLens,
  defineEditorPreviews,
  defineHighlighting,
  defineSignatureHelp,
  defineSpelling,
  defineTerminalLinks
} from "./define/define-insight.ts";
export type {
  Highlight,
  HighlightingOptions,
  HighlightStyle
} from "#src/pipeline/kinds/language/insight/highlighting.js";
export type { BeforeRunContext, BeforeRunOptions } from "#src/pipeline/kinds/execution/before-run.js";
export type { TerminalLink, TerminalLinksOptions } from "#src/pipeline/kinds/execution/console-links.js";
export type { CodeLensEntry, CodeLensOptions } from "#src/pipeline/kinds/language/insight/code-vision.js";
export type { SignatureHelpOptions } from "#src/pipeline/kinds/language/insight/signature-help.js";
export type { SignatureHelp } from "#src/protocol/areas/language/completion/signature-help.js";
export { InlayPlacement } from "#src/protocol/areas/language/insight/inlays.js";
export { PreviewPlacement } from "#src/protocol/areas/language/insight/previews.js";
export type {
  EditorPreview,
  EditorPreviewsController,
  EditorPreviewsFind,
  EditorPreviewsOptions,
  PreviewsChangeEvent,
  PreviewStyle
} from "#src/pipeline/kinds/language/insight/previews.js";
export type { VcsAnnotatedLine, VcsCommit, VcsCommitFile, VcsRef } from "#src/pipeline/kinds/project/vcs.js";
export { VcsRefKind } from "#src/protocol/areas/project/vcs.js";
export { DebugRequest } from "#src/pipeline/kinds/execution/debug-definition.js";
export type { DebugAdapter, DebugConfiguration } from "#src/pipeline/kinds/execution/debug-definition.js";
export { defineDebugger } from "#src/pipeline/kinds/execution/debugger-definition.js";
export type {
  Debugger,
  DebuggerBreakpointState,
  DebuggerFactory,
  DebuggerFrame,
  DebuggerHost,
  DebuggerValue
} from "#src/pipeline/kinds/execution/debugger-definition.js";
export { DebugOutputCategory } from "#src/protocol/areas/execution/debug.js";
export type { RunDebugger } from "#src/pipeline/kinds/execution/run-definition.js";
export * from "./deprecated.ts";
// The language as TypeScript will know it: every plugin's config imports this module, so its code checks as it runs
export type * from "#src/polyfills/globals.js";
