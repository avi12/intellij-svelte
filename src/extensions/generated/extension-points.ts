// Generated from the metadata model of WS-263.7307.202. Do not edit: run `bun run gen:extensions`.
// 369 extension points an extension can be written for; 2074 left out (see the catalog in API.md).
import type { EnumValue, ExtensionPoint, Handle, MaybePromise, TaggedMap } from "../types.ts";

interface Required_com_intellij_ide_AboutPopupDescriptionProvider {
  readonly getDescription: string | null | undefined | (() => MaybePromise<string | null | undefined>);
}
interface Optional_com_intellij_ide_AboutPopupDescriptionProvider {
  readonly getExtendedDescription?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
}

type Required_com_intellij_ide_actionsOnSave_impl_ActionsOnSaveFileDocumentManagerListener_ActionOnSave = Record<never, never>;
interface Optional_com_intellij_ide_actionsOnSave_impl_ActionsOnSaveFileDocumentManagerListener_ActionOnSave {
  readonly isEnabledForProject?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
  readonly processDocuments?: (project: Handle<"com.intellij.openapi.project.Project">, documents: readonly Handle<"com.intellij.openapi.editor.Document">[]) => MaybePromise<void>;
}

type Required_com_intellij_openapi_actionSystem_ActionPromoter = Record<never, never>;
type Optional_com_intellij_openapi_actionSystem_ActionPromoter = Record<never, never>;

interface Required_com_intellij_platform_backend_observation_ActivityTracker {
  readonly awaitConfiguration: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
  readonly getPresentableName: string | (() => MaybePromise<string>);
  readonly isInProgress: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}
type Optional_com_intellij_platform_backend_observation_ActivityTracker = Record<never, never>;

type Required_com_intellij_openapi_roots_AdditionalLibraryRootsProvider = Record<never, never>;
type Optional_com_intellij_openapi_roots_AdditionalLibraryRootsProvider = Record<never, never>;

type Required_com_intellij_openapi_application_ApplicationStarter = Record<never, never>;
interface Optional_com_intellij_openapi_application_ApplicationStarter {
  readonly canProcessExternalCommandLine?: boolean | (() => MaybePromise<boolean>);
  readonly getRequiredModality?: number | (() => MaybePromise<number>);
  readonly getShouldReportStatistics?: boolean | (() => MaybePromise<boolean>);
  readonly isHeadless?: boolean | (() => MaybePromise<boolean>);
  readonly main?: (args: readonly string[]) => MaybePromise<void>;
  readonly premain?: (args: readonly string[]) => MaybePromise<void>;
}

interface Required_com_intellij_openapi_startup_ProjectActivity {
  readonly execute: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
}
type Optional_com_intellij_openapi_startup_ProjectActivity = Record<never, never>;

interface Required_com_intellij_openapi_editor_bidi_BidiRegionsSeparator {
  readonly createBorderBetweenTokens: (arg0: Handle<"com.intellij.psi.tree.IElementType">, arg1: Handle<"com.intellij.psi.tree.IElementType">) => MaybePromise<boolean>;
}
type Optional_com_intellij_openapi_editor_bidi_BidiRegionsSeparator = Record<never, never>;

interface Required_com_intellij_openapi_actionSystem_impl_BundledQuickListsProvider {
  readonly getBundledListsRelativePaths: readonly string[] | (() => MaybePromise<readonly string[]>);
}
type Optional_com_intellij_openapi_actionSystem_impl_BundledQuickListsProvider = Record<never, never>;

interface Required_com_intellij_ide_caches_CachesInvalidator {
  readonly invalidateCaches: () => MaybePromise<void>;
}
interface Optional_com_intellij_ide_caches_CachesInvalidator {
  readonly getComment?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getDescription?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly isVisible?: boolean | (() => MaybePromise<boolean>);
  readonly optionalCheckboxDefaultValue?: boolean | null | undefined | (() => MaybePromise<boolean | null | undefined>);
}

interface Required_com_intellij_openapi_vcs_checkin_CheckinHandlerFactory {
  beforeCheckin(commit: { readonly commitMessage: string; readonly name: string; readonly basePath: string | null }): MaybePromise<string | null>;
}
type Optional_com_intellij_openapi_vcs_checkin_CheckinHandlerFactory = Record<never, never>;

interface Required_com_intellij_openapi_vcs_checkout_CheckoutListener {
  readonly processCheckedOutDirectory: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"java.nio.file.Path">) => MaybePromise<boolean>;
}
type Optional_com_intellij_openapi_vcs_checkout_CheckoutListener = Record<never, never>;

interface Required_com_intellij_openapi_vcs_CheckoutProvider {
  readonly getVcsName: string | (() => MaybePromise<string>);
}
interface Optional_com_intellij_openapi_vcs_CheckoutProvider {
  readonly doCheckout?: (project: Handle<"com.intellij.openapi.project.Project">, listener: Handle<"com.intellij.openapi.vcs.CheckoutProvider$Listener"> | null) => MaybePromise<void>;
}

interface Required_com_intellij_dvcs_repo_ClonePathProvider {
  readonly getParentDirectoryPath: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.dvcs.DvcsRememberedInputs">) => MaybePromise<string | null | undefined>;
  readonly getRelativeDirectoryPathForVcsUrl: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: string) => MaybePromise<string | null | undefined>;
}
type Optional_com_intellij_dvcs_repo_ClonePathProvider = Record<never, never>;

type Required_com_intellij_codeInsight_codeVision_settings_CodeVisionSettingsDefaults = Record<never, never>;
interface Optional_com_intellij_codeInsight_codeVision_settings_CodeVisionSettingsDefaults {
  readonly getDefaultPosition?: string | (() => MaybePromise<string>);
}

type Required_com_intellij_codeInsight_completion_command_CommandCompletionFactory = Record<never, never>;
interface Optional_com_intellij_codeInsight_completion_command_CommandCompletionFactory {
  readonly isApplicable?: (psiFile: Handle<"com.intellij.psi.PsiFile">, offset: number) => MaybePromise<boolean>;
  readonly isApplicableForHost?: (psiFile: Handle<"com.intellij.psi.PsiFile">, offset: number) => MaybePromise<boolean>;
  readonly supportFiltersWithDoublePrefix?: boolean | (() => MaybePromise<boolean>);
  readonly isDumbAware?: boolean | (() => MaybePromise<boolean>);
}

type Required_com_intellij_codeInsight_completion_command_CommandCompletionSuffixProvider = Record<never, never>;
interface Optional_com_intellij_codeInsight_completion_command_CommandCompletionSuffixProvider {
  readonly supportFiltersWithDoublePrefix?: boolean | (() => MaybePromise<boolean>);
}

type Required_com_intellij_codeInsight_completion_command_commands_IntentionCommandOffsetProvider = Record<never, never>;
interface Optional_com_intellij_codeInsight_completion_command_commands_IntentionCommandOffsetProvider {
  readonly findOffsets?: (psiFile: Handle<"com.intellij.psi.PsiFile">, offset: number) => MaybePromise<readonly number[]>;
}

type Required_com_intellij_codeInsight_completion_command_commands_IntentionCommandSkipper = Record<never, never>;
interface Optional_com_intellij_codeInsight_completion_command_commands_IntentionCommandSkipper {
  readonly skip?: (action: Handle<"com.intellij.codeInsight.intention.CommonIntentionAction">, psiFile: Handle<"com.intellij.psi.PsiFile">, offset: number) => MaybePromise<boolean>;
}

interface Required_com_intellij_lang_LanguageCodeInsightActionHandler {
  readonly isValidFor: (arg0: Handle<"com.intellij.openapi.editor.Editor">, arg1: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
  readonly invoke: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.editor.Editor">, arg2: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<void>;
}
interface Optional_com_intellij_lang_LanguageCodeInsightActionHandler {
  readonly startInWriteAction?: boolean | (() => MaybePromise<boolean>);
}

type Required_com_intellij_codeInsight_editorActions_fillParagraph_ParagraphFillHandler = Record<never, never>;
interface Optional_com_intellij_codeInsight_editorActions_fillParagraph_ParagraphFillHandler {
  readonly appendPostfix?: (element: Handle<"com.intellij.psi.PsiElement">, text: string, stringBuilder: Handle<"java.lang.StringBuilder">) => MaybePromise<void>;
  readonly appendPrefix?: (element: Handle<"com.intellij.psi.PsiElement">, text: string, stringBuilder: Handle<"java.lang.StringBuilder">) => MaybePromise<void>;
  readonly atWhitespaceToken?: (element: Handle<"com.intellij.psi.PsiElement"> | null) => MaybePromise<boolean>;
  readonly getPostfix?: (element: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<string>;
  readonly getPrefix?: (element: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<string>;
  readonly isAvailableForElement?: (element: Handle<"com.intellij.psi.PsiElement"> | null) => MaybePromise<boolean>;
  readonly isAvailableForFile?: (psiFile: Handle<"com.intellij.psi.PsiFile"> | null) => MaybePromise<boolean>;
  readonly isBunchOfElement?: (element: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly performOnElement?: (element: Handle<"com.intellij.psi.PsiElement">, editor: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<void>;
}

interface Required_com_intellij_codeInsight_folding_CollapseBlockHandler {
  readonly invoke: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.editor.Editor">, arg2: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<void>;
}
type Optional_com_intellij_codeInsight_folding_CollapseBlockHandler = Record<never, never>;

interface Required_com_intellij_codeInsight_CodeInsightActionHandler {
  readonly invoke: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.editor.Editor">, arg2: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<void>;
}
interface Optional_com_intellij_codeInsight_CodeInsightActionHandler {
  readonly startInWriteAction?: boolean | (() => MaybePromise<boolean>);
}

type Required_com_intellij_codeInsight_hints_declarative_InlayActionHandler = Record<never, never>;
interface Optional_com_intellij_codeInsight_hints_declarative_InlayActionHandler {
  readonly handleClick?: (e: Handle<"com.intellij.openapi.editor.event.EditorMouseEvent">, payload: Handle<"com.intellij.codeInsight.hints.declarative.InlayActionPayload">) => MaybePromise<void>;
}

interface Required_com_intellij_codeInsight_hints_InlayHintsSwitch {
  readonly isEnabled: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
  readonly setEnabled: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: boolean) => MaybePromise<void>;
}
type Optional_com_intellij_codeInsight_hints_InlayHintsSwitch = Record<never, never>;

type Required_com_intellij_codeInsight_hints_InlayHintsProviderFactory = Record<never, never>;
interface Optional_com_intellij_codeInsight_hints_InlayHintsProviderFactory {
  readonly isDumbAware?: boolean | (() => MaybePromise<boolean>);
}

type Required_com_intellij_codeInsight_highlighting_TooltipLinkHandler = Record<never, never>;
interface Optional_com_intellij_codeInsight_highlighting_TooltipLinkHandler {
  readonly getDescription?: (refSuffix: string, editor: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<string | null | undefined>;
  readonly getDescriptionTitle?: (refSuffix: string, editor: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<string>;
  readonly handleLink?: (refSuffix: string, editor: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<boolean>;
}

interface Required_com_intellij_codeInsight_hints_ParameterNameHintsSuppressor {
  readonly isSuppressedFor: (arg0: Handle<"com.intellij.psi.PsiFile">, arg1: Handle<"com.intellij.codeInsight.hints.InlayInfo">) => MaybePromise<boolean>;
}
type Optional_com_intellij_codeInsight_hints_ParameterNameHintsSuppressor = Record<never, never>;

interface Required_com_intellij_lang_WordCompletionElementFilter {
  readonly isWordCompletionEnabledIn: (arg0: Handle<"com.intellij.psi.tree.IElementType">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_lang_WordCompletionElementFilter {
  readonly isWordCompletionInDumbModeEnabled?: boolean | (() => MaybePromise<boolean>);
}

type Required_com_intellij_psi_codeStyle_CodeStyleSettingsProvider = Record<never, never>;
interface Optional_com_intellij_psi_codeStyle_CodeStyleSettingsProvider {
  readonly getConfigurableDisplayName?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getConfigurableId?: string | (() => MaybePromise<string>);
  readonly getPriority?: string | (() => MaybePromise<string>);
  readonly hasSettingsPage?: boolean | (() => MaybePromise<boolean>);
  readonly getWeight?: number | (() => MaybePromise<number>);
}

type Required_com_intellij_psi_search_ScopeOptimizer = Record<never, never>;
type Optional_com_intellij_psi_search_ScopeOptimizer = Record<never, never>;

interface Required_com_intellij_application_options_colors_ImportHandler {
  readonly getTitle: string | (() => MaybePromise<string>);
  readonly performImport: (arg0: Handle<"java.awt.Component">, arg1: Handle<"com.intellij.util.Consumer"> | null) => MaybePromise<void>;
}
type Optional_com_intellij_application_options_colors_ImportHandler = Record<never, never>;

interface Required_com_intellij_execution_process_CommandLineEnvCustomizer {
  readonly customizeEnv: (arg0: Handle<"com.intellij.execution.configurations.GeneralCommandLine">, arg1: TaggedMap<string, string>) => MaybePromise<void>;
}
type Optional_com_intellij_execution_process_CommandLineEnvCustomizer = Record<never, never>;

interface Required_com_intellij_ide_CommandLineInspectionProjectConfigurator {
  readonly getDescription: string | (() => MaybePromise<string>);
  readonly getName: string | (() => MaybePromise<string>);
}
interface Optional_com_intellij_ide_CommandLineInspectionProjectConfigurator {
  readonly configureEnvironment?: (context: Handle<"com.intellij.ide.CommandLineInspectionProjectConfigurator$ConfiguratorContext">) => MaybePromise<void>;
  readonly configureProject?: (project: Handle<"com.intellij.openapi.project.Project">, context: Handle<"com.intellij.ide.CommandLineInspectionProjectConfigurator$ConfiguratorContext">) => MaybePromise<void>;
  readonly isApplicable?: (context: Handle<"com.intellij.ide.CommandLineInspectionProjectConfigurator$ConfiguratorContext">) => MaybePromise<boolean>;
  readonly preConfigureProject?: (project: Handle<"com.intellij.openapi.project.Project">, context: Handle<"com.intellij.ide.CommandLineInspectionProjectConfigurator$ConfiguratorContext">) => MaybePromise<void>;
  readonly shouldBeInvokedAlongsideActivityTracking?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_codeInsight_editorActions_CommentCompleteHandler {
  readonly isApplicable: (arg0: Handle<"com.intellij.psi.PsiComment">, arg1: Handle<"com.intellij.lang.CodeDocumentationAwareCommenter">) => MaybePromise<boolean>;
  readonly isCommentComplete: (arg0: Handle<"com.intellij.psi.PsiComment">, arg1: Handle<"com.intellij.lang.CodeDocumentationAwareCommenter">, arg2: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<boolean>;
}
type Optional_com_intellij_codeInsight_editorActions_CommentCompleteHandler = Record<never, never>;

interface Required_com_intellij_psi_impl_cache_CommentTokenSetProvider {
  readonly isInComments: (arg0: Handle<"com.intellij.psi.tree.IElementType">) => MaybePromise<boolean>;
}
type Optional_com_intellij_psi_impl_cache_CommentTokenSetProvider = Record<never, never>;

interface Required_com_intellij_dvcs_push_ui_CommitNodeUiRenderExtension {
  readonly render: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.ui.ColoredTreeCellRenderer">, arg2: Handle<"com.intellij.dvcs.push.ui.CommitNode">) => MaybePromise<void>;
}
type Optional_com_intellij_dvcs_push_ui_CommitNodeUiRenderExtension = Record<never, never>;

type Required_com_intellij_codeInsight_completion_CompletionPreselectionBehaviourProvider = Record<never, never>;
interface Optional_com_intellij_codeInsight_completion_CompletionPreselectionBehaviourProvider {
  readonly shouldPreselectFirstSuggestion?: (parameters: Handle<"com.intellij.codeInsight.completion.CompletionParameters">) => MaybePromise<boolean>;
}

interface Required_com_intellij_codeInsight_completion_CompletionPreselectSkipper {
  readonly skipElement: (arg0: Handle<"com.intellij.codeInsight.lookup.LookupElement">, arg1: Handle<"com.intellij.codeInsight.completion.CompletionLocation">) => MaybePromise<boolean>;
}
type Optional_com_intellij_codeInsight_completion_CompletionPreselectSkipper = Record<never, never>;

interface Required_com_intellij_lang_injection_ConcatenationAwareInjector {
  readonly getLanguagesToInject: (arg0: Handle<"com.intellij.lang.injection.MultiHostRegistrar">, arg1: readonly Handle<"com.intellij.psi.PsiElement">[]) => MaybePromise<void>;
}
type Optional_com_intellij_lang_injection_ConcatenationAwareInjector = Record<never, never>;

interface Required_com_intellij_codeInsight_codeVision_settings_CodeVisionGroupSettingProvider {
  readonly getGroupId: string | (() => MaybePromise<string>);
}
interface Optional_com_intellij_codeInsight_codeVision_settings_CodeVisionGroupSettingProvider {
  readonly getDescription?: string | (() => MaybePromise<string>);
  readonly getGroupName?: string | (() => MaybePromise<string>);
}

interface Required_com_intellij_openapi_project_impl_shared_ConfigFolderChangedListener {
  readonly onChange: (arg0: readonly string[], arg1: readonly string[], arg2: Handle<"com.intellij.openapi.components.impl.stores.IComponentStore">) => MaybePromise<void>;
}
type Optional_com_intellij_openapi_project_impl_shared_ConfigFolderChangedListener = Record<never, never>;

type Required_com_intellij_execution_ConsoleFolding = Record<never, never>;
interface Optional_com_intellij_execution_ConsoleFolding {
  readonly getNestingPriority?: number | (() => MaybePromise<number>);
  readonly getPlaceholderText?: (project: Handle<"com.intellij.openapi.project.Project">, lines: readonly string[]) => MaybePromise<string | null | undefined>;
  readonly isEnabledForConsole?: (consoleView: Handle<"com.intellij.execution.ui.ConsoleView">) => MaybePromise<boolean>;
  readonly shouldBeAttachedToThePreviousLine?: boolean | (() => MaybePromise<boolean>);
  readonly shouldFoldLine?: (project: Handle<"com.intellij.openapi.project.Project">, line: string) => MaybePromise<boolean>;
}

type Required_com_intellij_execution_actions_ConsoleActionsPostProcessor = Record<never, never>;
type Optional_com_intellij_execution_actions_ConsoleActionsPostProcessor = Record<never, never>;

interface Required_com_intellij_codeInsight_editorActions_CopyPastePreProcessor {
  readonly preprocessOnCopy: (arg0: Handle<"com.intellij.psi.PsiFile">, arg1: readonly number[], arg2: readonly number[], arg3: string) => MaybePromise<string | null | undefined>;
  readonly preprocessOnPaste: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.psi.PsiFile">, arg2: Handle<"com.intellij.openapi.editor.Editor">, arg3: string, arg4: Handle<"com.intellij.openapi.editor.RawText">) => MaybePromise<string>;
}
interface Optional_com_intellij_codeInsight_editorActions_CopyPastePreProcessor {
  readonly isReformatCodeBeforePaste?: boolean | (() => MaybePromise<boolean>);
  readonly requiresAllDocumentsToBeCommitted?: (editor: Handle<"com.intellij.openapi.editor.Editor">, project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}

interface Required_com_intellij_coverage_CoverageRunner {
  readonly acceptsCoverageEngine: (arg0: Handle<"com.intellij.coverage.CoverageEngine">) => MaybePromise<boolean>;
  readonly getDataFileExtension: string | (() => MaybePromise<string>);
  readonly getId: string | (() => MaybePromise<string>);
  readonly getPresentableName: string | (() => MaybePromise<string>);
}
interface Optional_com_intellij_coverage_CoverageRunner {
  readonly canBeLoaded?: (candidate: Handle<"java.nio.file.Path">) => MaybePromise<boolean>;
  readonly getDataFileExtensions?: readonly string[] | (() => MaybePromise<readonly string[]>);
  readonly isCoverageByTestApplicable?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_openapi_editor_CustomFileDropHandler {
  readonly canHandle: (arg0: Handle<"java.awt.datatransfer.Transferable">, arg1: Handle<"com.intellij.openapi.editor.Editor"> | null) => MaybePromise<boolean>;
  readonly handleDrop: (arg0: Handle<"java.awt.datatransfer.Transferable">, arg1: Handle<"com.intellij.openapi.editor.Editor"> | null, arg2: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}
type Optional_com_intellij_openapi_editor_CustomFileDropHandler = Record<never, never>;

interface Required_com_intellij_lang_folding_CustomFoldingProvider {
  readonly getDescription: string | (() => MaybePromise<string>);
  readonly getEndString: string | (() => MaybePromise<string>);
  readonly getPlaceholderText: (arg0: string) => MaybePromise<string>;
  readonly getStartString: string | (() => MaybePromise<string>);
  readonly isCustomRegionEnd: (arg0: string) => MaybePromise<boolean>;
  readonly isCustomRegionStart: (arg0: string) => MaybePromise<boolean>;
}
interface Optional_com_intellij_lang_folding_CustomFoldingProvider {
  readonly isCollapsedByDefault?: (text: string) => MaybePromise<boolean>;
  readonly isSupported?: (language: Handle<"com.intellij.lang.Language">) => MaybePromise<boolean>;
  readonly isSupportedBy?: (foldingBuilder: Handle<"com.intellij.lang.folding.FoldingBuilder">) => MaybePromise<boolean>;
  readonly wrapStartEndMarkerTextInLanguageSpecificComment?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_ide_PasteProvider {
  readonly isPasteEnabled: (arg0: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<boolean>;
  readonly isPastePossible: (arg0: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<boolean>;
  readonly performPaste: (arg0: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<void>;
}
interface Optional_com_intellij_ide_PasteProvider {
  readonly getActionUpdateThread?: string | (() => MaybePromise<string>);
}

interface Required_com_intellij_psi_search_scope_packageSet_CustomScopesFilter {
  readonly excludeScope: (arg0: Handle<"com.intellij.psi.search.scope.packageSet.NamedScope">) => MaybePromise<boolean>;
}
type Optional_com_intellij_psi_search_scope_packageSet_CustomScopesFilter = Record<never, never>;

interface Required_com_intellij_find_findUsages_CustomUsageSearcher {
  readonly processElementUsages: (arg0: Handle<"com.intellij.psi.PsiElement">, arg1: Handle<"com.intellij.util.Processor">, arg2: Handle<"com.intellij.find.findUsages.FindUsagesOptions">) => MaybePromise<void>;
}
type Optional_com_intellij_find_findUsages_CustomUsageSearcher = Record<never, never>;

interface Required_com_intellij_ide_ui_customization_CustomizableActionGroupProvider {
  readonly registerGroups: (arg0: Handle<"com.intellij.ide.ui.customization.CustomizableActionGroupProvider$CustomizableActionGroupRegistrar">) => MaybePromise<void>;
}
type Optional_com_intellij_ide_ui_customization_CustomizableActionGroupProvider = Record<never, never>;

interface Required_com_intellij_openapi_ide_CutElementMarker {
  readonly isCutElement: (arg0: unknown) => MaybePromise<boolean>;
}
type Optional_com_intellij_openapi_ide_CutElementMarker = Record<never, never>;

interface Required_com_intellij_codeInsight_daemon_EssentialHighlightingRestarterDisablement {
  readonly shouldBeDisabledForProject: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}
type Optional_com_intellij_codeInsight_daemon_EssentialHighlightingRestarterDisablement = Record<never, never>;

interface Required_com_intellij_codeInsight_daemon_impl_HighlightInfoFilter {
  readonly accept: (arg0: Handle<"com.intellij.codeInsight.daemon.impl.HighlightInfo">, arg1: Handle<"com.intellij.psi.PsiFile"> | null) => MaybePromise<boolean>;
}
type Optional_com_intellij_codeInsight_daemon_impl_HighlightInfoFilter = Record<never, never>;

interface Required_com_intellij_codeInsight_daemon_impl_indentGuide_IndentGuidePassFilter {
  readonly shouldRunIndentsPass: (arg0: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<boolean>;
  readonly shouldShowIndentGuide: (arg0: Handle<"com.intellij.openapi.editor.Editor">, arg1: Handle<"com.intellij.openapi.editor.IndentGuideDescriptor">) => MaybePromise<boolean>;
}
type Optional_com_intellij_codeInsight_daemon_impl_indentGuide_IndentGuidePassFilter = Record<never, never>;

type Required_com_intellij_codeInsight_daemon_impl_IntentionActionFilter = Record<never, never>;
interface Optional_com_intellij_codeInsight_daemon_impl_IntentionActionFilter {
  readonly accept?: (intentionAction: Handle<"com.intellij.codeInsight.intention.IntentionAction">, psiFile: Handle<"com.intellij.psi.PsiFile"> | null) => MaybePromise<boolean>;
}

interface Required_com_intellij_codeInsight_daemon_impl_analysis_DefaultHighlightingSettingProvider {
  readonly getDefaultSetting: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<string | null | undefined>;
}
interface Optional_com_intellij_codeInsight_daemon_impl_analysis_DefaultHighlightingSettingProvider {
  readonly isDumbAware?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_ide_fileTemplates_DefaultTemplatePropertiesProvider {
  readonly fillProperties: (arg0: Handle<"com.intellij.psi.PsiDirectory">, arg1: Handle<"java.util.Properties">) => MaybePromise<void>;
}
type Optional_com_intellij_ide_fileTemplates_DefaultTemplatePropertiesProvider = Record<never, never>;

interface Required_com_intellij_toolWindow_DefaultToolWindowLayoutExtension {
  readonly buildV1Layout: (arg0: Handle<"com.intellij.toolWindow.DefaultToolWindowLayoutBuilder">) => MaybePromise<void>;
  readonly buildV2Layout: (arg0: Handle<"com.intellij.toolWindow.DefaultToolWindowLayoutBuilder">) => MaybePromise<void>;
}
type Optional_com_intellij_toolWindow_DefaultToolWindowLayoutExtension = Record<never, never>;

interface Required_com_intellij_util_QueryExecutor {
  readonly execute: (arg0: unknown, arg1: Handle<"com.intellij.util.Processor">) => MaybePromise<boolean>;
}
type Optional_com_intellij_util_QueryExecutor = Record<never, never>;

interface Required_com_intellij_diff_DiffExtension {
  readonly onViewerCreated: (arg0: Handle<"com.intellij.diff.FrameDiffTool$DiffViewer">, arg1: Handle<"com.intellij.diff.DiffContext">, arg2: Handle<"com.intellij.diff.requests.DiffRequest">) => MaybePromise<void>;
}
type Optional_com_intellij_diff_DiffExtension = Record<never, never>;

interface Required_com_intellij_diff_DiffTool {
  readonly canShow: (arg0: Handle<"com.intellij.diff.DiffContext">, arg1: Handle<"com.intellij.diff.requests.DiffRequest">) => MaybePromise<boolean>;
  readonly getName: string | (() => MaybePromise<string>);
}
type Optional_com_intellij_diff_DiffTool = Record<never, never>;

interface Required_com_intellij_openapi_actionSystem_AnActionExtensionProvider {
  readonly actionPerformed: (arg0: Handle<"com.intellij.openapi.actionSystem.AnActionEvent">) => MaybePromise<void>;
  readonly isActive: (arg0: Handle<"com.intellij.openapi.actionSystem.AnActionEvent">) => MaybePromise<boolean>;
  readonly update: (arg0: Handle<"com.intellij.openapi.actionSystem.AnActionEvent">) => MaybePromise<void>;
}
interface Optional_com_intellij_openapi_actionSystem_AnActionExtensionProvider {
  readonly getActionUpdateThread?: string | (() => MaybePromise<string>);
}

interface Required_com_intellij_diff_editor_DiffRequestProcessorEditorCustomizer {
  readonly customize: (arg0: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg1: Handle<"com.intellij.openapi.fileEditor.FileEditor">, arg2: Handle<"com.intellij.diff.DiffContext">) => MaybePromise<void>;
}
type Optional_com_intellij_diff_editor_DiffRequestProcessorEditorCustomizer = Record<never, never>;

interface Required_com_intellij_diff_lang_DiffLangSpecificProvider {
  readonly getDescription: string | (() => MaybePromise<string>);
  readonly getShouldPrecalculateLineFragments: boolean | (() => MaybePromise<boolean>);
  readonly isApplicable: (arg0: Handle<"com.intellij.lang.Language">) => MaybePromise<boolean>;
}
type Optional_com_intellij_diff_lang_DiffLangSpecificProvider = Record<never, never>;

interface Required_com_intellij_diff_merge_LangSpecificMergeConflictResolver {
  readonly isApplicable: (arg0: Handle<"com.intellij.lang.Language">) => MaybePromise<boolean>;
  readonly tryResolveMergeConflicts: (arg0: Handle<"com.intellij.diff.merge.LangSpecificMergeContext">) => MaybePromise<readonly string[]>;
}
type Optional_com_intellij_diff_merge_LangSpecificMergeConflictResolver = Record<never, never>;

interface Required_com_intellij_diff_merge_external_AutomaticExternalMergeTool {
  readonly canShow: (arg0: Handle<"com.intellij.openapi.project.Project"> | null, arg1: Handle<"com.intellij.diff.merge.MergeRequest">) => MaybePromise<boolean>;
  readonly show: (arg0: Handle<"com.intellij.openapi.project.Project"> | null, arg1: Handle<"com.intellij.diff.merge.MergeRequest">) => MaybePromise<void>;
}
type Optional_com_intellij_diff_merge_external_AutomaticExternalMergeTool = Record<never, never>;

type Required_com_intellij_openapi_roots_impl_DirectoryIndexExcludePolicy = Record<never, never>;
interface Optional_com_intellij_openapi_roots_impl_DirectoryIndexExcludePolicy {
  readonly getExcludeUrlsForProject?: readonly string[] | (() => MaybePromise<readonly string[]>);
}

interface Required_com_intellij_platform_DirectoryProjectConfigurator {
  readonly configureProject: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg2: Handle<"com.intellij.openapi.util.Ref">, arg3: boolean) => MaybePromise<void>;
}
interface Optional_com_intellij_platform_DirectoryProjectConfigurator {
  readonly isEdtRequired?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_find_DirectorySearchEngine {
  readonly canSearch: (arg0: Handle<"com.intellij.find.FindModel">) => MaybePromise<boolean>;
  readonly canSearchNames: boolean | (() => MaybePromise<boolean>);
  readonly getWeight: (arg0: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<number>;
  readonly searchDirectory: (arg0: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg1: Handle<"com.intellij.find.FindModel">, arg2: Handle<"java.util.function.Consumer">) => MaybePromise<void>;
  readonly searchNames: (arg0: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg1: string, arg2: Handle<"java.util.function.Consumer">) => MaybePromise<void>;
}
type Optional_com_intellij_find_DirectorySearchEngine = Record<never, never>;

interface Required_com_intellij_formatting_service_DocumentMerger {
  readonly updateDocument: (arg0: Handle<"com.intellij.openapi.editor.Document">, arg1: string) => MaybePromise<boolean>;
}
type Optional_com_intellij_formatting_service_DocumentMerger = Record<never, never>;

type Required_com_intellij_codeInsight_documentation_DocumentationActionProvider = Record<never, never>;
type Optional_com_intellij_codeInsight_documentation_DocumentationActionProvider = Record<never, never>;

interface Required_com_intellij_codeInsight_documentation_DocumentationCssProvider {
  readonly generateCss: (arg0: Handle<"java.util.function.Function">, arg1: boolean) => MaybePromise<string>;
}
type Optional_com_intellij_codeInsight_documentation_DocumentationCssProvider = Record<never, never>;

type Required_com_intellij_lang_documentation_DocumentationProvider = Record<never, never>;
interface Optional_com_intellij_lang_documentation_DocumentationProvider {
  readonly collectDocComments?: (file: Handle<"com.intellij.psi.PsiFile">, sink: Handle<"java.util.function.Consumer">) => MaybePromise<void>;
  readonly generateDoc?: (element: Handle<"com.intellij.psi.PsiElement">, originalElement: Handle<"com.intellij.psi.PsiElement"> | null) => MaybePromise<string | null | undefined>;
  readonly generateHoverDoc?: (element: Handle<"com.intellij.psi.PsiElement">, originalElement: Handle<"com.intellij.psi.PsiElement"> | null) => MaybePromise<string | null | undefined>;
  readonly generateRenderedDoc?: (comment: Handle<"com.intellij.psi.PsiDocCommentBase">) => MaybePromise<string | null | undefined>;
  readonly getQuickNavigateInfo?: (element: Handle<"com.intellij.psi.PsiElement">, originalElement: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<string | null | undefined>;
  readonly getUrlFor?: (element: Handle<"com.intellij.psi.PsiElement">, originalElement: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<readonly string[] | null | undefined>;
}

interface Required_com_intellij_openapi_actionSystem_impl_DynamicActionConfigurationCustomizer {
  readonly unregisterActions: (arg0: Handle<"com.intellij.openapi.actionSystem.ActionManager">) => MaybePromise<void>;
}
interface Optional_com_intellij_openapi_actionSystem_impl_DynamicActionConfigurationCustomizer {
  readonly registerActions?: (actionManager: Handle<"com.intellij.openapi.actionSystem.ActionManager">) => MaybePromise<void>;
}

interface Required_com_intellij_openapi_paths_DynamicContextProvider {
  readonly getOffset: (arg0: Handle<"com.intellij.psi.PsiElement">, arg1: number, arg2: string) => MaybePromise<number>;
}
type Optional_com_intellij_openapi_paths_DynamicContextProvider = Record<never, never>;

type Required_com_intellij_codeInsight_editorActions_BackspaceModeOverride = Record<never, never>;
interface Optional_com_intellij_codeInsight_editorActions_BackspaceModeOverride {
  readonly getBackspaceMode?: (file: Handle<"com.intellij.psi.PsiFile">, mode: EnumValue<"com.intellij.codeInsight.editorActions.SmartBackspaceMode">) => MaybePromise<string>;
}

type Required_com_intellij_openapi_editor_actionSystem_EditorActionHandler = Record<never, never>;
interface Optional_com_intellij_openapi_editor_actionSystem_EditorActionHandler {
  readonly doExecute?: (editor: Handle<"com.intellij.openapi.editor.Editor">, caret: Handle<"com.intellij.openapi.editor.Caret"> | null, dataContext: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<void>;
  readonly execute?: (editor: Handle<"com.intellij.openapi.editor.Editor">, dataContext: Handle<"com.intellij.openapi.actionSystem.DataContext"> | null) => MaybePromise<void>;
  readonly executeInCommand?: (editor: Handle<"com.intellij.openapi.editor.Editor">, dataContext: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<boolean>;
  readonly isEnabled?: (editor: Handle<"com.intellij.openapi.editor.Editor">, dataContext: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<boolean>;
  readonly isEnabledForCaret?: (editor: Handle<"com.intellij.openapi.editor.Editor">, caret: Handle<"com.intellij.openapi.editor.Caret">, dataContext: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<boolean>;
  readonly reverseCaretOrder?: boolean | (() => MaybePromise<boolean>);
  readonly runForAllCarets?: boolean | (() => MaybePromise<boolean>);
}

type Required_com_intellij_openapi_editor_event_DocumentListener = Record<never, never>;
interface Optional_com_intellij_openapi_editor_event_DocumentListener {
  readonly beforeDocumentChange?: (event: Handle<"com.intellij.openapi.editor.event.DocumentEvent">) => MaybePromise<void>;
  readonly bulkUpdateFinished?: (document: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<void>;
  readonly bulkUpdateStarting?: (document: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<void>;
  readonly documentChanged?: (event: Handle<"com.intellij.openapi.editor.event.DocumentEvent">) => MaybePromise<void>;
  readonly beforeElfDocumentChange?: (event: Handle<"com.intellij.openapi.editor.event.DocumentEvent">, revertingEvent: Handle<"com.intellij.openapi.editor.event.DocumentEvent"> | null) => MaybePromise<void>;
  readonly bulkElfUpdateFinished?: (document: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<void>;
  readonly bulkElfUpdateStarting?: (document: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<void>;
  readonly elfDocumentChanged?: (event: Handle<"com.intellij.openapi.editor.event.DocumentEvent">, revertedEvent: Handle<"com.intellij.openapi.editor.event.DocumentEvent"> | null) => MaybePromise<void>;
}

type Required_com_intellij_openapi_editor_event_EditorFactoryListener = Record<never, never>;
interface Optional_com_intellij_openapi_editor_event_EditorFactoryListener {
  readonly editorCreated?: (event: Handle<"com.intellij.openapi.editor.event.EditorFactoryEvent">) => MaybePromise<void>;
  readonly editorReleased?: (event: Handle<"com.intellij.openapi.editor.event.EditorFactoryEvent">) => MaybePromise<void>;
}

type Required_com_intellij_openapi_editor_event_EditorMouseListener = Record<never, never>;
interface Optional_com_intellij_openapi_editor_event_EditorMouseListener {
  readonly mouseClicked?: (event: Handle<"com.intellij.openapi.editor.event.EditorMouseEvent">) => MaybePromise<void>;
  readonly mouseEntered?: (event: Handle<"com.intellij.openapi.editor.event.EditorMouseEvent">) => MaybePromise<void>;
  readonly mouseExited?: (event: Handle<"com.intellij.openapi.editor.event.EditorMouseEvent">) => MaybePromise<void>;
  readonly mousePressed?: (event: Handle<"com.intellij.openapi.editor.event.EditorMouseEvent">) => MaybePromise<void>;
  readonly mouseReleased?: (event: Handle<"com.intellij.openapi.editor.event.EditorMouseEvent">) => MaybePromise<void>;
}

type Required_com_intellij_openapi_editor_event_EditorMouseMotionListener = Record<never, never>;
interface Optional_com_intellij_openapi_editor_event_EditorMouseMotionListener {
  readonly mouseDragged?: (e: Handle<"com.intellij.openapi.editor.event.EditorMouseEvent">) => MaybePromise<void>;
  readonly mouseMoved?: (e: Handle<"com.intellij.openapi.editor.event.EditorMouseEvent">) => MaybePromise<void>;
}

interface Required_com_intellij_openapi_editor_EditorNavigationDelegate {
  readonly navigateToLineEnd: (arg0: Handle<"com.intellij.openapi.editor.Editor">, arg1: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<string>;
}
type Optional_com_intellij_openapi_editor_EditorNavigationDelegate = Record<never, never>;

interface Required_com_intellij_openapi_fileEditor_impl_EditorTabTitleProvider {
  readonly getEditorTabTitle: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<string | null | undefined>;
}
interface Optional_com_intellij_openapi_fileEditor_impl_EditorTabTitleProvider {
  readonly getEditorTabTitleAsync?: (project: Handle<"com.intellij.openapi.project.Project">, file: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<string>;
  readonly getEditorTabTooltipText?: (project: Handle<"com.intellij.openapi.project.Project">, virtualFile: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<string | null | undefined>;
}

interface Required_com_intellij_psi_ElementDescriptionProvider {
  readonly getElementDescription: (arg0: Handle<"com.intellij.psi.PsiElement">, arg1: Handle<"com.intellij.psi.ElementDescriptionLocation">) => MaybePromise<string | null | undefined>;
}
type Optional_com_intellij_psi_ElementDescriptionProvider = Record<never, never>;

interface Required_com_intellij_codeInsight_lookup_impl_ElementLookupRenderer {
  readonly handlesItem: (arg0: unknown) => MaybePromise<boolean>;
  readonly renderElement: (arg0: Handle<"com.intellij.codeInsight.lookup.LookupItem">, arg1: unknown, arg2: Handle<"com.intellij.codeInsight.lookup.LookupElementPresentation">) => MaybePromise<void>;
}
type Optional_com_intellij_codeInsight_lookup_impl_ElementLookupRenderer = Record<never, never>;

interface Required_com_intellij_codeInsight_preview_ElementPreviewProvider {
  readonly hide: (arg0: Handle<"com.intellij.psi.PsiElement"> | null, arg1: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<void>;
  readonly isSupportedFile: (arg0: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
  readonly show: (arg0: Handle<"com.intellij.psi.PsiElement">, arg1: Handle<"com.intellij.openapi.editor.Editor">, arg2: Handle<"java.awt.Point">, arg3: boolean) => MaybePromise<void>;
}
type Optional_com_intellij_codeInsight_preview_ElementPreviewProvider = Record<never, never>;

type Required_com_intellij_codeInsight_editorActions_enter_EnterBetweenBracesDelegate = Record<never, never>;
interface Optional_com_intellij_codeInsight_editorActions_enter_EnterBetweenBracesDelegate {
  readonly bracesAreInTheSameElement?: (file: Handle<"com.intellij.psi.PsiFile">, editor: Handle<"com.intellij.openapi.editor.Editor">, lBraceOffset: number, rBraceOffset: number) => MaybePromise<boolean>;
  readonly formatAtOffset?: (file: Handle<"com.intellij.psi.PsiFile">, editor: Handle<"com.intellij.openapi.editor.Editor">, offset: number, language: Handle<"com.intellij.lang.Language"> | null) => MaybePromise<void>;
  readonly isBracePair?: (lBrace: string, rBrace: string) => MaybePromise<boolean>;
  readonly isInComment?: (file: Handle<"com.intellij.psi.PsiFile">, editor: Handle<"com.intellij.openapi.editor.Editor">, offset: number) => MaybePromise<boolean>;
}

interface Required_com_intellij_openapi_diagnostic_ErrorReportSubmitter {
  readonly getReportActionText: string | (() => MaybePromise<string>);
}
interface Optional_com_intellij_openapi_diagnostic_ErrorReportSubmitter {
  readonly changeReporterAccount?: (parentComponent: Handle<"java.awt.Component">) => MaybePromise<void>;
  readonly getPrivacyNoticeText?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getReporterAccount?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly setPluginDescriptor?: (plugin: Handle<"com.intellij.openapi.extensions.PluginDescriptor">) => MaybePromise<void>;
  readonly submit?: (events: readonly Handle<"com.intellij.openapi.diagnostic.IdeaLoggingEvent">[], additionalInfo: string | null, parentComponent: Handle<"java.awt.Component">, consumer: Handle<"com.intellij.util.Consumer">) => MaybePromise<boolean>;
}

type Required_com_intellij_codeInsight_daemon_impl_analysis_ErrorQuickFixProvider = Record<never, never>;
interface Optional_com_intellij_codeInsight_daemon_impl_analysis_ErrorQuickFixProvider {
  readonly registerErrorQuickFix?: (errorElement: Handle<"com.intellij.psi.PsiErrorElement">, builder: Handle<"com.intellij.codeInsight.daemon.impl.HighlightInfo$Builder">) => MaybePromise<void>;
  readonly isDumbAware?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_openapi_diagnostic_ErrorReportSink {
  readonly submit: (arg0: Handle<"com.intellij.openapi.diagnostic.UnhandledErrorReport">) => MaybePromise<void>;
}
type Optional_com_intellij_openapi_diagnostic_ErrorReportSink = Record<never, never>;

interface Required_com_intellij_notification_EventLogCategory {
  readonly acceptsNotification: (arg0: string) => MaybePromise<boolean>;
}
type Optional_com_intellij_notification_EventLogCategory = Record<never, never>;

interface Required_com_intellij_openapi_externalSystem_service_execution_ExternalSystemExecutionAware {
  readonly prepareExecution: (arg0: Handle<"com.intellij.openapi.externalSystem.model.task.ExternalSystemTask">, arg1: string, arg2: boolean, arg3: Handle<"com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskNotificationListener">, arg4: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
}
interface Optional_com_intellij_openapi_externalSystem_service_execution_ExternalSystemExecutionAware {
  readonly isRemoteRun?: (runConfiguration: Handle<"com.intellij.openapi.externalSystem.service.execution.ExternalSystemRunConfiguration">, project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}

interface Required_com_intellij_openapi_externalSystem_service_project_autoimport_ExternalSystemProjectsWatcherImpl_Contributor {
  readonly markDirty: (arg0: Handle<"com.intellij.openapi.module.Module">) => MaybePromise<void>;
  readonly markDirtyAllExternalProjects: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
}
type Optional_com_intellij_openapi_externalSystem_service_project_autoimport_ExternalSystemProjectsWatcherImpl_Contributor = Record<never, never>;

interface Required_com_intellij_openapi_externalSystem_service_execution_configuration_ExternalSystemRunConfigurationExtension {
  readonly isApplicableFor: (arg0: unknown) => MaybePromise<boolean>;
  readonly isEnabledFor: (arg0: unknown, arg1: Handle<"com.intellij.execution.configurations.RunnerSettings"> | null) => MaybePromise<boolean>;
  readonly patchCommandLine: (arg0: unknown, arg1: Handle<"com.intellij.execution.configurations.RunnerSettings"> | null, arg2: Handle<"com.intellij.execution.configurations.GeneralCommandLine">, arg3: string) => MaybePromise<void>;
}
interface Optional_com_intellij_openapi_externalSystem_service_execution_configuration_ExternalSystemRunConfigurationExtension {
  readonly updateVMParameters?: (configuration: Handle<"com.intellij.openapi.externalSystem.service.execution.ExternalSystemRunConfiguration">, javaParameters: Handle<"com.intellij.execution.configurations.SimpleJavaParameters">, runnerSettings: Handle<"com.intellij.execution.configurations.RunnerSettings"> | null, executor: Handle<"com.intellij.execution.Executor">) => MaybePromise<void>;
  readonly attachToProcess?: (configuration: unknown, handler: Handle<"com.intellij.execution.process.ProcessHandler">, runnerSettings: Handle<"com.intellij.execution.configurations.RunnerSettings"> | null) => MaybePromise<void>;
  readonly extendCreatedConfiguration?: (configuration: unknown, location: Handle<"com.intellij.execution.Location">) => MaybePromise<void>;
  readonly extendTemplateConfiguration?: (configuration: unknown) => MaybePromise<void>;
  readonly getEditorTitle?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getSerializationId?: string | (() => MaybePromise<string>);
  readonly readExternal?: (runConfiguration: unknown, element: Handle<"org.jdom.Element">) => MaybePromise<void>;
  readonly validateConfiguration?: (configuration: unknown, isExecution: boolean) => MaybePromise<void>;
  readonly writeExternal?: (runConfiguration: unknown, element: Handle<"org.jdom.Element">) => MaybePromise<void>;
}

type Required_com_intellij_openapi_externalSystem_service_project_settings_ConfigurationHandler = Record<never, never>;
interface Optional_com_intellij_openapi_externalSystem_service_project_settings_ConfigurationHandler {
  readonly apply?: (module: Handle<"com.intellij.openapi.module.Module">, modelsProvider: Handle<"com.intellij.openapi.externalSystem.service.project.IdeModifiableModelsProvider">, configuration: Handle<"com.intellij.openapi.externalSystem.model.project.settings.ConfigurationData">) => MaybePromise<void>;
  readonly onSuccessImport?: (module: Handle<"com.intellij.openapi.module.Module">, modelsProvider: Handle<"com.intellij.openapi.externalSystem.service.project.IdeModelsProvider">, configuration: Handle<"com.intellij.openapi.externalSystem.model.project.settings.ConfigurationData">) => MaybePromise<void>;
}

interface Required_com_intellij_openapi_externalSystem_util_ExternalSystemCrcCalculator {
  readonly calculateCrc: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg2: string) => MaybePromise<number | null | undefined>;
  readonly isApplicable: (arg0: Handle<"com.intellij.openapi.externalSystem.model.ProjectSystemId">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
}
type Optional_com_intellij_openapi_externalSystem_util_ExternalSystemCrcCalculator = Record<never, never>;

type Required_com_intellij_openapi_externalSystem_settings_ExternalSystemSettingsListenerEx = Record<never, never>;
interface Optional_com_intellij_openapi_externalSystem_settings_ExternalSystemSettingsListenerEx {
  readonly onProjectsLinked?: (project: Handle<"com.intellij.openapi.project.Project">, manager: Handle<"com.intellij.openapi.externalSystem.ExternalSystemManager">, settings: readonly Handle<"com.intellij.openapi.externalSystem.settings.ExternalProjectSettings">[]) => MaybePromise<void>;
  readonly onProjectsLoaded?: (project: Handle<"com.intellij.openapi.project.Project">, manager: Handle<"com.intellij.openapi.externalSystem.ExternalSystemManager">, settings: readonly Handle<"com.intellij.openapi.externalSystem.settings.ExternalProjectSettings">[]) => MaybePromise<void>;
  readonly onProjectsUnlinked?: (project: Handle<"com.intellij.openapi.project.Project">, manager: Handle<"com.intellij.openapi.externalSystem.ExternalSystemManager">, linkedProjectPaths: readonly string[]) => MaybePromise<void>;
}

type Required_com_intellij_openapi_externalSystem_model_task_ExternalSystemTaskNotificationListener = Record<never, never>;
interface Optional_com_intellij_openapi_externalSystem_model_task_ExternalSystemTaskNotificationListener {
  readonly beforeCancel?: (id: Handle<"com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskId">) => MaybePromise<void>;
  readonly onCancel?: (projectPath: string, id: Handle<"com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskId">) => MaybePromise<void>;
  readonly onEnd?: (projectPath: string, id: Handle<"com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskId">) => MaybePromise<void>;
  readonly onEnvironmentPrepared?: (id: Handle<"com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskId">) => MaybePromise<void>;
  readonly onFailure?: (projectPath: string, id: Handle<"com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskId">, exception: Handle<"java.lang.Exception">) => MaybePromise<void>;
  readonly onStart?: (projectPath: string, id: Handle<"com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskId">) => MaybePromise<void>;
  readonly onStatusChange?: (event: Handle<"com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskNotificationEvent">) => MaybePromise<void>;
  readonly onSuccess?: (projectPath: string, id: Handle<"com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskId">) => MaybePromise<void>;
  readonly onTaskOutput?: (id: Handle<"com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskId">, text: string, outputType: Handle<"com.intellij.execution.process.ProcessOutputType">) => MaybePromise<void>;
}

interface Required_com_intellij_openapi_externalSystem_service_ExternalSystemTaskProgressIndicatorUpdater {
  readonly canUpdate: (arg0: Handle<"com.intellij.openapi.externalSystem.model.ProjectSystemId">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_openapi_externalSystem_service_ExternalSystemTaskProgressIndicatorUpdater {
  readonly getText?: (description: string, progress: number, total: number, unit: string, textWrapper: Handle<"java.util.function.Function">) => MaybePromise<string>;
  readonly onTaskEnd?: (taskId: Handle<"com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskId">) => MaybePromise<void>;
  readonly updateIndicator?: (event: Handle<"com.intellij.openapi.externalSystem.model.task.ExternalSystemTaskNotificationEvent">, indicator: Handle<"com.intellij.openapi.progress.ProgressIndicator">, textWrapper: Handle<"java.util.function.Function">) => MaybePromise<void>;
}

interface Required_com_intellij_openapi_wm_ToolWindowFactory {
  readonly createToolWindowContent: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.wm.ToolWindow">) => MaybePromise<void>;
}
interface Optional_com_intellij_openapi_wm_ToolWindowFactory {
  readonly init?: (toolWindow: Handle<"com.intellij.openapi.wm.ToolWindow">) => MaybePromise<void>;
  readonly isApplicable?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
  readonly isApplicableAsync?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
  readonly isDoNotActivateOnStart?: boolean | (() => MaybePromise<boolean>);
  readonly manage?: (toolWindow: Handle<"com.intellij.openapi.wm.ToolWindow">, toolWindowManager: Handle<"com.intellij.openapi.wm.ToolWindowManager">) => MaybePromise<void>;
  readonly shouldBeAvailable?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
  readonly isDumbAware?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_ide_favoritesTreeView_FavoriteNodeProvider {
  readonly getFavoriteTypeId: string | (() => MaybePromise<string>);
}
type Optional_com_intellij_ide_favoritesTreeView_FavoriteNodeProvider = Record<never, never>;

interface Required_com_intellij_ide_FeedbackDescriptionProvider {
  readonly getDescription: (arg0: Handle<"com.intellij.openapi.project.Project"> | null) => MaybePromise<string>;
}
type Optional_com_intellij_ide_FeedbackDescriptionProvider = Record<never, never>;

type Required_com_intellij_openapi_fileEditor_FileDocumentManagerListener = Record<never, never>;
interface Optional_com_intellij_openapi_fileEditor_FileDocumentManagerListener {
  readonly afterDocumentSaved?: (document: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<void>;
  readonly afterDocumentUnbound?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile">, document: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<void>;
  readonly beforeAllDocumentsSaving?: () => MaybePromise<void>;
  readonly beforeAnyDocumentSaving?: (document: Handle<"com.intellij.openapi.editor.Document">, explicit: boolean) => MaybePromise<void>;
  readonly beforeDocumentSaving?: (document: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<void>;
  readonly beforeFileContentReload?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile">, document: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<void>;
  readonly fileContentLoaded?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile">, document: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<void>;
  readonly fileContentReloaded?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile">, document: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<void>;
  readonly fileWithNoDocumentChanged?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<void>;
  readonly unsavedDocumentDropped?: (document: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<void>;
  readonly unsavedDocumentsDropped?: () => MaybePromise<void>;
}

type Required_com_intellij_openapi_fileEditor_FileDocumentSynchronizationVetoer = Record<never, never>;
interface Optional_com_intellij_openapi_fileEditor_FileDocumentSynchronizationVetoer {
  readonly mayReloadFileContent?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile">, document: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<boolean>;
  readonly maySaveDocument?: (document: Handle<"com.intellij.openapi.editor.Document">, isSaveExplicit: boolean) => MaybePromise<boolean>;
}

interface Required_com_intellij_openapi_editor_FileDropHandler {
  readonly handleDrop: (arg0: Handle<"com.intellij.openapi.editor.FileDropEvent">) => MaybePromise<boolean>;
}
type Optional_com_intellij_openapi_editor_FileDropHandler = Record<never, never>;

type Required_com_intellij_psi_codeStyle_FileIndentOptionsProvider = Record<never, never>;
interface Optional_com_intellij_psi_codeStyle_FileIndentOptionsProvider {
  readonly useOnFullReformat?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_openapi_vfs_FileVisibilityProvider {
  readonly isVisible: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean | null | undefined>;
}
type Optional_com_intellij_openapi_vfs_FileVisibilityProvider = Record<never, never>;

interface Required_com_intellij_openapi_fileTypes_BinaryFileDecompiler {
  readonly decompile: (arg0: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<string>;
}
type Optional_com_intellij_openapi_fileTypes_BinaryFileDecompiler = Record<never, never>;

interface Required_com_intellij_openapi_editor_actions_FlipCommaIntention_Flipper {
  readonly flip: (arg0: Handle<"com.intellij.psi.PsiElement">, arg1: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_openapi_editor_actions_FlipCommaIntention_Flipper {
  readonly canFlip?: (left: Handle<"com.intellij.psi.PsiElement">, right: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}

type Required_com_intellij_codeInsight_actions_onSave_FormatOnSaveOptionsBase_DefaultsProvider = Record<never, never>;
type Optional_com_intellij_codeInsight_actions_onSave_FormatOnSaveOptionsBase_DefaultsProvider = Record<never, never>;

interface Required_com_intellij_formatting_CaretRestorationDecider {
  readonly shouldRestoreCaret: (arg0: Handle<"com.intellij.openapi.editor.Document">, arg1: Handle<"com.intellij.openapi.editor.Editor">, arg2: number) => MaybePromise<boolean>;
}
type Optional_com_intellij_formatting_CaretRestorationDecider = Record<never, never>;

interface Required_com_intellij_formatting_InjectedFormattingOptionsProvider {
  readonly shouldDelegateToTopLevel: (arg0: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean | null | undefined>;
}
type Optional_com_intellij_formatting_InjectedFormattingOptionsProvider = Record<never, never>;

interface Required_com_intellij_troubleshooting_GeneralTroubleInfoCollector {
  readonly collectInfo: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<string>;
  readonly getTitle: string | (() => MaybePromise<string>);
}
type Optional_com_intellij_troubleshooting_GeneralTroubleInfoCollector = Record<never, never>;

interface Required_com_intellij_usages_rules_GeneratedSourceUsageFilter {
  readonly isGeneratedSource: (arg0: Handle<"com.intellij.usages.Usage">, arg1: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_usages_rules_GeneratedSourceUsageFilter {
  readonly isAvailable?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}

interface Required_com_intellij_openapi_roots_GeneratedSourcesFilter {
  readonly isGeneratedSource: (arg0: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg1: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_openapi_roots_GeneratedSourcesFilter {
  readonly getNotificationText?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile">, project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<string | null | undefined>;
}

interface Required_com_intellij_openapi_GitRepositoryInitializer {
  readonly initRepository: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg2: boolean) => MaybePromise<void>;
}
type Optional_com_intellij_openapi_GitRepositoryInitializer = Record<never, never>;

type Required_com_intellij_codeInspection_GlobalInspectionTool = Record<never, never>;
interface Optional_com_intellij_codeInspection_GlobalInspectionTool {
  readonly checkFile?: (psiFile: Handle<"com.intellij.psi.PsiFile">, manager: Handle<"com.intellij.codeInspection.InspectionManager">, problemsHolder: Handle<"com.intellij.codeInspection.ProblemsHolder">, globalContext: Handle<"com.intellij.codeInspection.GlobalInspectionContext">, processor: Handle<"com.intellij.codeInspection.ProblemDescriptionsProcessor">) => MaybePromise<void>;
  readonly compose?: (buf: Handle<"java.lang.StringBuilder">, refEntity: Handle<"com.intellij.codeInspection.reference.RefEntity">, composer: Handle<"com.intellij.codeInspection.HTMLComposer">) => MaybePromise<void>;
  readonly getHint?: (fix: Handle<"com.intellij.codeInspection.QuickFix">) => MaybePromise<string | null | undefined>;
  readonly isEnabledByDefault?: boolean | (() => MaybePromise<boolean>);
  readonly isGlobalSimpleInspectionTool?: boolean | (() => MaybePromise<boolean>);
  readonly isGraphNeeded?: boolean | (() => MaybePromise<boolean>);
  readonly isReadActionNeeded?: boolean | (() => MaybePromise<boolean>);
  readonly queryExternalUsagesRequests?: (manager: Handle<"com.intellij.codeInspection.InspectionManager">, globalContext: Handle<"com.intellij.codeInspection.GlobalInspectionContext">, problemDescriptionsProcessor: Handle<"com.intellij.codeInspection.ProblemDescriptionsProcessor">) => MaybePromise<boolean>;
  readonly runInspection?: (scope: Handle<"com.intellij.analysis.AnalysisScope">, manager: Handle<"com.intellij.codeInspection.InspectionManager">, globalContext: Handle<"com.intellij.codeInspection.GlobalInspectionContext">, problemDescriptionsProcessor: Handle<"com.intellij.codeInspection.ProblemDescriptionsProcessor">) => MaybePromise<void>;
  readonly worksInBatchModeOnly?: boolean | (() => MaybePromise<boolean>);
  readonly cleanup?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
  readonly getAlternativeID?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getDescriptionFileName?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getDisplayName?: string | (() => MaybePromise<string>);
  readonly getEditorAttributesKey?: string | (() => MaybePromise<string>);
  readonly getGroupDisplayName?: string | (() => MaybePromise<string>);
  readonly getGroupKey?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getGroupPath?: readonly string[] | (() => MaybePromise<readonly string[]>);
  readonly getLanguage?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getMainToolId?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getShortName?: string | (() => MaybePromise<string>);
  readonly getStaticDescription?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly initialize?: (context: Handle<"com.intellij.codeInspection.GlobalInspectionContext">) => MaybePromise<void>;
  readonly isInitialized?: boolean | (() => MaybePromise<boolean>);
  readonly isSuppressedFor?: (element: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly loadDescription?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly readSettings?: (node: Handle<"org.jdom.Element">) => MaybePromise<void>;
  readonly setNameProvider?: (nameProvider: Handle<"com.intellij.codeInspection.InspectionProfileEntry$DefaultNameProvider">) => MaybePromise<void>;
  readonly showDefaultConfigurationOptions?: boolean | (() => MaybePromise<boolean>);
  readonly writeSettings?: (node: Handle<"org.jdom.Element">) => MaybePromise<void>;
}

type Required_com_intellij_ide_util_gotoByName_GotoActionAliasMatcher = Record<never, never>;
interface Optional_com_intellij_ide_util_gotoByName_GotoActionAliasMatcher {
  readonly matchAction?: (action: Handle<"com.intellij.openapi.actionSystem.AnAction">, pattern: string) => MaybePromise<string>;
}

type Required_com_intellij_navigation_GotoRelatedProvider = Record<never, never>;
type Optional_com_intellij_navigation_GotoRelatedProvider = Record<never, never>;

interface Required_com_intellij_codeInsight_highlighting_HighlightErrorFilter {
  readonly shouldHighlightErrorElement: (arg0: Handle<"com.intellij.psi.PsiErrorElement">) => MaybePromise<boolean>;
}
type Optional_com_intellij_codeInsight_highlighting_HighlightErrorFilter = Record<never, never>;

interface Required_com_intellij_codeInsight_daemon_impl_HighlightInfoPostFilter {
  readonly accept: (arg0: Handle<"com.intellij.codeInsight.daemon.impl.HighlightInfo">) => MaybePromise<boolean>;
}
type Optional_com_intellij_codeInsight_daemon_impl_HighlightInfoPostFilter = Record<never, never>;

interface Required_com_intellij_codeInsight_daemon_impl_HighlightRangeExtension {
  readonly isForceHighlightParents: (arg0: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
}
type Optional_com_intellij_codeInsight_daemon_impl_HighlightRangeExtension = Record<never, never>;

interface Required_com_intellij_codeHighlighting_TextEditorHighlightingPassFactoryRegistrar {
  readonly registerHighlightingPassFactory: (arg0: Handle<"com.intellij.codeHighlighting.TextEditorHighlightingPassRegistrar">, arg1: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
}
type Optional_com_intellij_codeHighlighting_TextEditorHighlightingPassFactoryRegistrar = Record<never, never>;

interface Required_com_intellij_history_ActivityPresentationProvider {
  readonly getId: string | (() => MaybePromise<string>);
}
type Optional_com_intellij_history_ActivityPresentationProvider = Record<never, never>;

interface Required_org_jetbrains_ide_HttpRequestHandler {
  readonly process: (arg0: Handle<"io.netty.handler.codec.http.QueryStringDecoder">, arg1: Handle<"io.netty.handler.codec.http.FullHttpRequest">, arg2: Handle<"io.netty.channel.ChannelHandlerContext">) => MaybePromise<boolean>;
}
interface Optional_org_jetbrains_ide_HttpRequestHandler {
  readonly isAccessible?: (request: Handle<"io.netty.handler.codec.http.HttpRequest">) => MaybePromise<boolean>;
  readonly isOriginAllowed?: (request: Handle<"io.netty.handler.codec.http.HttpRequest">) => MaybePromise<string>;
  readonly isSupported?: (request: Handle<"io.netty.handler.codec.http.FullHttpRequest">) => MaybePromise<boolean>;
}

interface Required_com_intellij_ide_plugins_DynamicPluginVetoer {
  readonly vetoPluginUnload: (arg0: Handle<"com.intellij.ide.plugins.IdeaPluginDescriptor">) => MaybePromise<string | null | undefined>;
}
interface Optional_com_intellij_ide_plugins_DynamicPluginVetoer {
  readonly vetoPluginLoad?: (pluginDescriptor: Handle<"com.intellij.ide.plugins.IdeaPluginDescriptor">) => MaybePromise<boolean>;
}

interface Required_com_intellij_ide_IdeEventQueue_EventDispatcher {
  readonly dispatch: (arg0: Handle<"java.awt.AWTEvent">) => MaybePromise<boolean>;
}
type Optional_com_intellij_ide_IdeEventQueue_EventDispatcher = Record<never, never>;

interface Required_com_intellij_openapi_wm_IdeRootPaneNorthExtension {
  readonly getKey: string | (() => MaybePromise<string>);
}
type Optional_com_intellij_openapi_wm_IdeRootPaneNorthExtension = Record<never, never>;

interface Required_com_intellij_codeInsight_daemon_ImplicitUsageProvider {
  readonly isImplicitRead: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly isImplicitUsage: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly isImplicitWrite: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_codeInsight_daemon_ImplicitUsageProvider {
  readonly isClassWithCustomizedInitialization?: (element: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly isImplicitlyNotNullInitialized?: (element: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly isReferencedByAlternativeNames?: (element: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}

type Required_com_intellij_usages_rules_ImportFilteringRule = Record<never, never>;
interface Optional_com_intellij_usages_rules_ImportFilteringRule {
  readonly isAvailable?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
  readonly isVisible?: (usage: Handle<"com.intellij.usages.Usage">) => MaybePromise<boolean>;
}

interface Required_com_intellij_lang_refactoring_InlineActionHandler {
  readonly canInlineElement: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly inlineElement: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.editor.Editor">, arg2: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<void>;
  readonly isEnabledForLanguage: (arg0: Handle<"com.intellij.lang.Language">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_lang_refactoring_InlineActionHandler {
  readonly canInlineElementInEditor?: (element: Handle<"com.intellij.psi.PsiElement">, editor: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<boolean>;
  readonly getActionName?: (element: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<string | null | undefined>;
  readonly isEnabledOnElement?: (element: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}

type Required_com_intellij_psi_PsiElementVisitor = Record<never, never>;
interface Optional_com_intellij_psi_PsiElementVisitor {
  readonly visitBinaryFile?: (file: Handle<"com.intellij.psi.PsiBinaryFile">) => MaybePromise<void>;
  readonly visitComment?: (comment: Handle<"com.intellij.psi.PsiComment">) => MaybePromise<void>;
  readonly visitDirectory?: (dir: Handle<"com.intellij.psi.PsiDirectory">) => MaybePromise<void>;
  readonly visitElement?: (element: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<void>;
  readonly visitErrorElement?: (element: Handle<"com.intellij.psi.PsiErrorElement">) => MaybePromise<void>;
  readonly visitFile?: (psiFile: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<void>;
  readonly visitOuterLanguageElement?: (element: Handle<"com.intellij.psi.templateLanguages.OuterLanguageElement">) => MaybePromise<void>;
  readonly visitPlainText?: (content: Handle<"com.intellij.psi.PsiPlainText">) => MaybePromise<void>;
  readonly visitPlainTextFile?: (file: Handle<"com.intellij.psi.PsiPlainTextFile">) => MaybePromise<void>;
  readonly visitWhiteSpace?: (space: Handle<"com.intellij.psi.PsiWhiteSpace">) => MaybePromise<void>;
}

type Required_com_intellij_codeInspection_options_CustomComponentExtension = Record<never, never>;
interface Optional_com_intellij_codeInspection_options_CustomComponentExtension {
  readonly componentId?: string | (() => MaybePromise<string>);
  readonly serializeData?: (t: unknown) => MaybePromise<string>;
}

interface Required_com_intellij_codeInspection_ex_InspectionElementsMerger {
  readonly getMergedToolName: string | (() => MaybePromise<string>);
  readonly getSourceToolNames: readonly string[] | (() => MaybePromise<readonly string[]>);
}
interface Optional_com_intellij_codeInspection_ex_InspectionElementsMerger {
  readonly getSuppressIds?: readonly string[] | (() => MaybePromise<readonly string[]>);
}

interface Required_com_intellij_codeInspection_ui_InspectionProblemAddedListener {
  readonly onProblemsAdded: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.codeInspection.ex.InspectionToolWrapper">, arg2: readonly Handle<"com.intellij.codeInspection.CommonProblemDescriptor">[]) => MaybePromise<void>;
}
type Optional_com_intellij_codeInspection_ui_InspectionProblemAddedListener = Record<never, never>;

type Required_com_intellij_profile_codeInspection_ui_InspectionProfileActionProvider = Record<never, never>;
interface Optional_com_intellij_profile_codeInspection_ui_InspectionProfileActionProvider {
  readonly canDeleteInspection?: (entry: Handle<"com.intellij.codeInspection.InspectionProfileEntry">) => MaybePromise<boolean>;
  readonly deleteInspection?: (entry: Handle<"com.intellij.codeInspection.InspectionProfileEntry">, shortName: string) => MaybePromise<void>;
}

type Required_com_intellij_profile_codeInspection_ui_InspectionTreeAdvertiser = Record<never, never>;
type Optional_com_intellij_profile_codeInspection_ui_InspectionTreeAdvertiser = Record<never, never>;

interface Required_com_intellij_codeInspection_InspectionsReportConverter {
  readonly convert: (arg0: string, arg1: string | null, arg2: TaggedMap<string, Handle<"com.intellij.codeInspection.ex.Tools">>, arg3: readonly Handle<"java.io.File">[]) => MaybePromise<void>;
  readonly getFormatName: string | (() => MaybePromise<string>);
  readonly useTmpDirForRawData: boolean | (() => MaybePromise<boolean>);
}
interface Optional_com_intellij_codeInspection_InspectionsReportConverter {
  readonly projectData?: (project: Handle<"com.intellij.openapi.project.Project">, outputPath: Handle<"java.nio.file.Path">) => MaybePromise<void>;
}

interface Required_com_intellij_internal_statistic_extensibility_StatisticsEventLogToolWindowEPLogProvider {
  readonly init: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
  readonly subscribe: (arg0: string, arg1: Handle<"kotlin.jvm.functions.Function1">) => MaybePromise<void>;
  readonly unsubscribe: (arg0: string) => MaybePromise<void>;
}
type Optional_com_intellij_internal_statistic_extensibility_StatisticsEventLogToolWindowEPLogProvider = Record<never, never>;

type Required_com_intellij_openapi_application_JBProtocolCommand = Record<never, never>;
interface Optional_com_intellij_openapi_application_JBProtocolCommand {
  readonly execute?: (target: string | null, parameters: TaggedMap<string, string>, fragment: string | null) => MaybePromise<string>;
}

interface Required_com_intellij_codeInsight_editorActions_JoinLinesHandlerDelegate {
  readonly tryJoinLines: (arg0: Handle<"com.intellij.openapi.editor.Document">, arg1: Handle<"com.intellij.psi.PsiFile">, arg2: number, arg3: number) => MaybePromise<number>;
}
type Optional_com_intellij_codeInsight_editorActions_JoinLinesHandlerDelegate = Record<never, never>;

interface Required_com_intellij_lang_Commenter {
  readonly getBlockCommentPrefix: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getBlockCommentSuffix: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getCommentedBlockCommentPrefix: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getCommentedBlockCommentSuffix: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getLineCommentPrefix: string | null | undefined | (() => MaybePromise<string | null | undefined>);
}
interface Optional_com_intellij_lang_Commenter {
  readonly blockCommentRequiresFullLineSelection?: boolean | (() => MaybePromise<boolean>);
  readonly getLineCommentPrefixes?: readonly string[] | (() => MaybePromise<readonly string[]>);
}

interface Required_com_intellij_codeInsight_documentation_DocCommentFixer {
  readonly fixComment: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.editor.Editor">, arg2: Handle<"com.intellij.psi.PsiComment">) => MaybePromise<void>;
}
type Optional_com_intellij_codeInsight_documentation_DocCommentFixer = Record<never, never>;

interface Required_com_intellij_codeInsight_editorActions_emacs_EmacsProcessingHandler {
  readonly changeIndent: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.editor.Editor">, arg2: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<string>;
}
type Optional_com_intellij_codeInsight_editorActions_emacs_EmacsProcessingHandler = Record<never, never>;

interface Required_com_intellij_lang_findUsages_FindUsagesProvider {
  readonly canFindUsagesFor: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly getDescriptiveName: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<string>;
  readonly getHelpId: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<string | null | undefined>;
  readonly getNodeText: (arg0: Handle<"com.intellij.psi.PsiElement">, arg1: boolean) => MaybePromise<string>;
  readonly getType: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<string>;
}
type Optional_com_intellij_lang_findUsages_FindUsagesProvider = Record<never, never>;

interface Required_com_intellij_ui_codeFloatingToolbar_FloatingToolbarCustomization {
  readonly isToolbarAvailable: boolean | (() => MaybePromise<boolean>);
}
type Optional_com_intellij_ui_codeFloatingToolbar_FloatingToolbarCustomization = Record<never, never>;

interface Required_com_intellij_ui_codeFloatingToolbar_FloatingToolbarCustomizer {
  readonly getActionGroup: string | null | undefined | (() => MaybePromise<string | null | undefined>);
}
type Optional_com_intellij_ui_codeFloatingToolbar_FloatingToolbarCustomizer = Record<never, never>;

interface Required_com_intellij_psi_impl_source_codeStyle_NewLineIndentMarkerProvider {
  readonly createMarker: (arg0: Handle<"com.intellij.psi.PsiFile">, arg1: number) => MaybePromise<string | null | undefined>;
}
type Optional_com_intellij_psi_impl_source_codeStyle_NewLineIndentMarkerProvider = Record<never, never>;

interface Required_com_intellij_lang_LanguageFormattingRestriction {
  readonly isFormatterAllowed: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_lang_LanguageFormattingRestriction {
  readonly isAutoFormatAllowed?: (context: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}

interface Required_com_intellij_lang_CustomAutoFormatSyntaxErrorsVerifier {
  readonly checkValid: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly isApplicable: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}
type Optional_com_intellij_lang_CustomAutoFormatSyntaxErrorsVerifier = Record<never, never>;

interface Required_com_intellij_codeInsight_hint_ImplementationTextProcessor {
  readonly process: (arg0: string, arg1: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<string>;
}
type Optional_com_intellij_codeInsight_hint_ImplementationTextProcessor = Record<never, never>;

interface Required_com_intellij_codeInsight_hint_ImplementationTextSelectioner {
  readonly getTextEndOffset: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<number>;
  readonly getTextStartOffset: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<number>;
}
type Optional_com_intellij_codeInsight_hint_ImplementationTextSelectioner = Record<never, never>;

interface Required_com_intellij_openapi_editor_IndentStrategy {
  readonly canIndent: (arg0: number, arg1: number, arg2: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}
type Optional_com_intellij_openapi_editor_IndentStrategy = Record<never, never>;

interface Required_com_intellij_openapi_editor_LineWrapPositionStrategy {
  readonly calculateWrapPosition: (arg0: Handle<"com.intellij.openapi.editor.Document">, arg1: Handle<"com.intellij.openapi.project.Project"> | null, arg2: number, arg3: number, arg4: number, arg5: boolean, arg6: boolean) => MaybePromise<number>;
}
interface Optional_com_intellij_openapi_editor_LineWrapPositionStrategy {
  readonly canWrapLineAtOffset?: (text: string, offset: number) => MaybePromise<boolean>;
  readonly isSoftWrappingAllowed?: (editor: Handle<"com.intellij.openapi.editor.Editor">, offset: number) => MaybePromise<boolean>;
}

interface Required_com_intellij_lang_refactoring_NamesValidator {
  readonly isIdentifier: (arg0: string, arg1: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
  readonly isKeyword: (arg0: string, arg1: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}
type Optional_com_intellij_lang_refactoring_NamesValidator = Record<never, never>;

type Required_com_intellij_lang_refactoring_RefactoringSupportProvider = Record<never, never>;
interface Optional_com_intellij_lang_refactoring_RefactoringSupportProvider {
  readonly isAvailable?: (context: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly isInplaceIntroduceAvailable?: (element: Handle<"com.intellij.psi.PsiElement">, context: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly isInplaceRenameAvailable?: (element: Handle<"com.intellij.psi.PsiElement">, context: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly isMemberInplaceRenameAvailable?: (element: Handle<"com.intellij.psi.PsiElement">, context: Handle<"com.intellij.psi.PsiElement"> | null) => MaybePromise<boolean>;
  readonly isSafeDeleteAvailable?: (element: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}

interface Required_com_intellij_codeInsight_editorActions_smartEnter_SmartEnterProcessor {
  readonly process: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.editor.Editor">, arg2: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_codeInsight_editorActions_smartEnter_SmartEnterProcessor {
  readonly commit?: (editor: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<void>;
  readonly processAfterCompletion?: (editor: Handle<"com.intellij.openapi.editor.Editor">, psiFile: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
  readonly reformat?: (atCaret: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<void>;
}

interface Required_com_intellij_psi_templateLanguages_TreePatcher {
  readonly insert: (arg0: Handle<"com.intellij.psi.impl.source.tree.CompositeElement">, arg1: Handle<"com.intellij.psi.impl.source.tree.TreeElement"> | null, arg2: Handle<"com.intellij.psi.templateLanguages.OuterLanguageElement">) => MaybePromise<void>;
}
type Optional_com_intellij_psi_templateLanguages_TreePatcher = Record<never, never>;

interface Required_com_intellij_psi_formatter_WhiteSpaceFormattingStrategy {
  readonly addWhitespace: (arg0: Handle<"com.intellij.lang.ASTNode">, arg1: Handle<"com.intellij.psi.impl.source.tree.LeafElement">) => MaybePromise<boolean>;
  readonly adjustWhiteSpaceIfNecessary: (arg0: string, arg1: Handle<"com.intellij.psi.PsiElement">, arg2: number, arg3: number, arg4: Handle<"com.intellij.psi.codeStyle.CodeStyleSettings">) => MaybePromise<string>;
  readonly check: (arg0: string, arg1: number, arg2: number) => MaybePromise<number>;
  readonly containsWhitespacesOnly: (arg0: Handle<"com.intellij.lang.ASTNode">) => MaybePromise<boolean>;
  readonly replaceDefaultStrategy: boolean | (() => MaybePromise<boolean>);
}
type Optional_com_intellij_psi_formatter_WhiteSpaceFormattingStrategy = Record<never, never>;

interface Required_com_intellij_lang_injection_general_LanguageInjectionPerformer {
  readonly isPrimary: boolean | (() => MaybePromise<boolean>);
  readonly performInjection: (arg0: Handle<"com.intellij.lang.injection.MultiHostRegistrar">, arg1: Handle<"com.intellij.lang.injection.general.Injection">, arg2: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}
type Optional_com_intellij_lang_injection_general_LanguageInjectionPerformer = Record<never, never>;

interface Required_com_intellij_psi_LanguageInjector {
  readonly getLanguagesToInject: (arg0: Handle<"com.intellij.psi.PsiLanguageInjectionHost">, arg1: Handle<"com.intellij.psi.InjectedLanguagePlaces">) => MaybePromise<void>;
}
interface Optional_com_intellij_psi_LanguageInjector {
  readonly isDumbAware?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_psi_codeStyle_lineIndent_LineIndentProvider {
  readonly getLineIndent: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.editor.Editor">, arg2: Handle<"com.intellij.lang.Language"> | null, arg3: number) => MaybePromise<string | null | undefined>;
  readonly isSuitableFor: (arg0: Handle<"com.intellij.lang.Language"> | null) => MaybePromise<boolean>;
}
type Optional_com_intellij_psi_codeStyle_lineIndent_LineIndentProvider = Record<never, never>;

type Required_com_intellij_codeInsight_template_TemplateContextType = Record<never, never>;
interface Optional_com_intellij_codeInsight_template_TemplateContextType {
  readonly getPresentableName?: string | (() => MaybePromise<string>);
  readonly isExpandableFromEditor?: boolean | (() => MaybePromise<boolean>);
  readonly isInContext?: (templateActionContext: Handle<"com.intellij.codeInsight.template.TemplateActionContext">) => MaybePromise<boolean>;
}

interface Required_com_intellij_codeInsight_template_impl_TemplateOptionalProcessor {
  readonly getOptionName: string | (() => MaybePromise<string>);
  readonly isEnabled: (arg0: Handle<"com.intellij.codeInsight.template.Template">) => MaybePromise<boolean>;
  readonly processText: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.codeInsight.template.Template">, arg2: Handle<"com.intellij.openapi.editor.Document">, arg3: Handle<"com.intellij.openapi.editor.RangeMarker">, arg4: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<void>;
}
interface Optional_com_intellij_codeInsight_template_impl_TemplateOptionalProcessor {
  readonly isVisible?: (template: Handle<"com.intellij.codeInsight.template.Template">, context: Handle<"com.intellij.codeInsight.template.impl.TemplateContext">) => MaybePromise<boolean>;
  readonly setEnabled?: (template: Handle<"com.intellij.codeInsight.template.Template">, value: boolean) => MaybePromise<void>;
  readonly isDumbAware?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_codeInsight_template_impl_TemplatePreprocessor {
  readonly preprocessTemplate: (arg0: Handle<"com.intellij.openapi.editor.Editor">, arg1: Handle<"com.intellij.psi.PsiFile">, arg2: number, arg3: string, arg4: string) => MaybePromise<void>;
}
type Optional_com_intellij_codeInsight_template_impl_TemplatePreprocessor = Record<never, never>;

interface Required_com_intellij_codeInspection_longLine_LongLineInspectionPolicy {
  readonly ignoreLongLineFor: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}
type Optional_com_intellij_codeInspection_longLine_LongLineInspectionPolicy = Record<never, never>;

interface Required_com_intellij_codeInsight_lookup_LookupActionProvider {
  readonly fillActions: (arg0: Handle<"com.intellij.codeInsight.lookup.LookupElement">, arg1: Handle<"com.intellij.codeInsight.lookup.Lookup">, arg2: Handle<"com.intellij.util.Consumer">) => MaybePromise<void>;
}
type Optional_com_intellij_codeInsight_lookup_LookupActionProvider = Record<never, never>;

interface Required_com_intellij_ide_macro_Macro {
  readonly expand: (arg0: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<string | null | undefined>;
  readonly getDescription: string | (() => MaybePromise<string>);
  readonly getName: string | (() => MaybePromise<string>);
}
interface Optional_com_intellij_ide_macro_Macro {
  readonly expandOccurence?: (context: Handle<"com.intellij.openapi.actionSystem.DataContext">, occurence: string) => MaybePromise<string>;
  readonly preview?: (dataContext: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<string | null | undefined>;
}

interface Required_com_intellij_ide_macro_MacroFilter {
  readonly accept: (arg0: Handle<"com.intellij.ide.macro.Macro">) => MaybePromise<boolean>;
}
type Optional_com_intellij_ide_macro_MacroFilter = Record<never, never>;

interface Required_com_intellij_psi_meta_MetaDataContributor {
  readonly contributeMetaData: (arg0: Handle<"com.intellij.psi.meta.MetaDataRegistrar">) => MaybePromise<void>;
}
type Optional_com_intellij_psi_meta_MetaDataContributor = Record<never, never>;

interface Required_com_intellij_microservices_MicroservicesFeaturesAvailabilityProvider {
  readonly searchEverywhereTabAvailableFor: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}
type Optional_com_intellij_microservices_MicroservicesFeaturesAvailabilityProvider = Record<never, never>;

interface Required_com_intellij_modcompletion_ModCompletionItemFilter {
  readonly isApplicableFor: (arg0: Handle<"com.intellij.modcompletion.ModCompletionItemProvider">) => MaybePromise<boolean>;
  readonly test: (arg0: Handle<"com.intellij.modcompletion.ModCompletionItemProvider$CompletionContext">, arg1: Handle<"com.intellij.modcompletion.ModCompletionItem">) => MaybePromise<boolean>;
}
type Optional_com_intellij_modcompletion_ModCompletionItemFilter = Record<never, never>;

interface Required_com_intellij_modcompletion_ModCompletionItemProvider {
  readonly provideItems: (arg0: Handle<"com.intellij.modcompletion.ModCompletionItemProvider$CompletionContext">, arg1: Handle<"com.intellij.modcompletion.ModCompletionResult">) => MaybePromise<void>;
}
interface Optional_com_intellij_modcompletion_ModCompletionItemProvider {
  readonly isEnabled?: boolean | (() => MaybePromise<boolean>);
  readonly isDumbAware?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_openapi_module_WorkingDirectoryProvider {
  readonly getWorkingDirectoryPath: (arg0: Handle<"com.intellij.openapi.module.Module">) => MaybePromise<string | null | undefined>;
}
type Optional_com_intellij_openapi_module_WorkingDirectoryProvider = Record<never, never>;

type Required_com_intellij_ide_util_ModuleRendererFactory = Record<never, never>;
interface Optional_com_intellij_ide_util_ModuleRendererFactory {
  readonly handles?: (element: unknown) => MaybePromise<boolean>;
  readonly rendersLocationString?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_ide_actions_NewFileActionCategoryHandler {
  readonly isVisible: (arg0: Handle<"com.intellij.openapi.actionSystem.DataContext">, arg1: string) => MaybePromise<string>;
}
type Optional_com_intellij_ide_actions_NewFileActionCategoryHandler = Record<never, never>;

interface Required_com_intellij_ide_IdeEventQueue_NonLockedEventDispatcher {
  readonly dispatch: (arg0: Handle<"java.awt.AWTEvent">) => MaybePromise<boolean>;
}
type Optional_com_intellij_ide_IdeEventQueue_NonLockedEventDispatcher = Record<never, never>;

type Required_com_intellij_openapi_fileEditor_impl_NonProjectFileWritingAccessExtension = Record<never, never>;
interface Optional_com_intellij_openapi_fileEditor_impl_NonProjectFileWritingAccessExtension {
  readonly isNotWritable?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
  readonly isWritable?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
}

interface Required_com_intellij_openapi_vcs_actions_AnnotateToggleAction_Provider {
  readonly isAnnotated: (arg0: Handle<"com.intellij.openapi.actionSystem.AnActionEvent">) => MaybePromise<boolean>;
  readonly isEnabled: (arg0: Handle<"com.intellij.openapi.actionSystem.AnActionEvent">) => MaybePromise<boolean>;
  readonly isSuspended: (arg0: Handle<"com.intellij.openapi.actionSystem.AnActionEvent">) => MaybePromise<boolean>;
  readonly perform: (arg0: Handle<"com.intellij.openapi.actionSystem.AnActionEvent">, arg1: boolean) => MaybePromise<void>;
}
interface Optional_com_intellij_openapi_vcs_actions_AnnotateToggleAction_Provider {
  readonly getActionName?: (e: Handle<"com.intellij.openapi.actionSystem.AnActionEvent">) => MaybePromise<string>;
}

interface Required_com_intellij_openapi_vcs_changes_VcsPreservingExecutor {
  readonly execute: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: readonly Handle<"com.intellij.openapi.vfs.VirtualFile">[], arg2: string, arg3: Handle<"com.intellij.openapi.progress.ProgressIndicator">, arg4: Handle<"java.lang.Runnable">) => MaybePromise<boolean>;
}
type Optional_com_intellij_openapi_vcs_changes_VcsPreservingExecutor = Record<never, never>;

interface Required_com_intellij_application_options_OptionsApplicabilityFilter {
  readonly isOptionApplicable: (arg0: Handle<"com.intellij.application.options.OptionId">) => MaybePromise<boolean>;
}
type Optional_com_intellij_application_options_OptionsApplicabilityFilter = Record<never, never>;

interface Required_com_intellij_psi_templateLanguages_TemplateDataElementType_OuterLanguageRangePatcher {
  readonly getTextForOuterLanguageInsertionRange: (arg0: Handle<"com.intellij.psi.templateLanguages.TemplateDataElementType">, arg1: string) => MaybePromise<string | null | undefined>;
}
type Optional_com_intellij_psi_templateLanguages_TemplateDataElementType_OuterLanguageRangePatcher = Record<never, never>;

interface Required_com_intellij_codeInsight_generation_OverrideImplementsAnnotationsFilter {
  readonly getAnnotations: (arg0: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<readonly string[]>;
}
type Optional_com_intellij_codeInsight_generation_OverrideImplementsAnnotationsFilter = Record<never, never>;

interface Required_com_intellij_openapi_diff_impl_patch_PatchEP {
  readonly consumeContentBeforePatchApplied: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: string, arg2: string, arg3: Handle<"com.intellij.openapi.vcs.changes.CommitContext"> | null) => MaybePromise<void>;
  readonly getName: string | (() => MaybePromise<string>);
  readonly provideContent: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: string, arg2: Handle<"com.intellij.openapi.vcs.changes.CommitContext"> | null) => MaybePromise<string | null | undefined>;
}
type Optional_com_intellij_openapi_diff_impl_patch_PatchEP = Record<never, never>;

interface Required_com_intellij_openapi_application_PathMacroContributor {
  readonly registerPathMacros: (arg0: TaggedMap<string, string>, arg1: TaggedMap<string, string>) => MaybePromise<void>;
}
interface Optional_com_intellij_openapi_application_PathMacroContributor {
  readonly forceRegisterPathMacros?: (macros: TaggedMap<string, string>) => MaybePromise<void>;
}

type Required_com_intellij_openapi_application_PathMacroFilter = Record<never, never>;
interface Optional_com_intellij_openapi_application_PathMacroFilter {
  readonly recursePathMacros?: (attribute: Handle<"org.jdom.Attribute">) => MaybePromise<boolean>;
  readonly skipPathMacros?: (attribute: Handle<"org.jdom.Attribute">) => MaybePromise<boolean>;
}

type Required_com_intellij_platform_backend_documentation_DocumentationLinkHandler = Record<never, never>;
type Optional_com_intellij_platform_backend_documentation_DocumentationLinkHandler = Record<never, never>;

type Required_com_intellij_platform_backend_documentation_PsiDocumentationTargetProvider = Record<never, never>;
type Optional_com_intellij_platform_backend_documentation_PsiDocumentationTargetProvider = Record<never, never>;

type Required_com_intellij_platform_backend_documentation_SymbolDocumentationTargetProvider = Record<never, never>;
type Optional_com_intellij_platform_backend_documentation_SymbolDocumentationTargetProvider = Record<never, never>;

interface Required_com_intellij_platform_lsp_api_LspIntegrationProvider {
  readonly fileOpened: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg2: Handle<"com.intellij.platform.lsp.api.LspIntegrationProvider$LspClientStarter">) => MaybePromise<void>;
}
type Optional_com_intellij_platform_lsp_api_LspIntegrationProvider = Record<never, never>;

interface Required_com_intellij_platform_lsp_api_LspServerSupportProvider {
  readonly fileOpened: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg2: Handle<"com.intellij.platform.lsp.api.LspServerSupportProvider$LspServerStarter">) => MaybePromise<void>;
}
type Optional_com_intellij_platform_lsp_api_LspServerSupportProvider = Record<never, never>;

type Required_fleet_rpc_RemoteApi = Record<never, never>;
type Optional_fleet_rpc_RemoteApi = Record<never, never>;

interface Required_com_intellij_platform_rpc_backend_RemoteApiProvider {
  readonly remoteApis: (arg0: Handle<"com.intellij.platform.rpc.backend.RemoteApiProvider$Sink">) => MaybePromise<void>;
}
type Optional_com_intellij_platform_rpc_backend_RemoteApiProvider = Record<never, never>;

type Required_com_intellij_ide_plugins_PluginReplacement = Record<never, never>;
interface Optional_com_intellij_ide_plugins_PluginReplacement {
  readonly getReplacementMessage?: (oldPlugin: Handle<"com.intellij.ide.plugins.IdeaPluginDescriptor">, newPlugin: Handle<"com.intellij.ide.plugins.IdeaPluginDescriptor">) => MaybePromise<string>;
}

type Required_com_intellij_polySymbols_context_PolyContextProvider = Record<never, never>;
interface Optional_com_intellij_polySymbols_context_PolyContextProvider {
  readonly isEnabled?: (file: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
  readonly isForbidden?: (contextFile: Handle<"com.intellij.openapi.vfs.VirtualFile">, project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}

interface Required_com_intellij_polySymbols_framework_PolySymbolFramework {
  readonly getDisplayName: string | (() => MaybePromise<string>);
}
interface Optional_com_intellij_polySymbols_framework_PolySymbolFramework {
  readonly getNames?: (qualifiedName: Handle<"com.intellij.polySymbols.PolySymbolQualifiedName">, target: EnumValue<"com.intellij.polySymbols.query.PolySymbolNamesProvider$Target">) => MaybePromise<readonly string[]>;
}

type Required_com_intellij_polySymbols_highlighting_PolySymbolHighlightingCustomizer = Record<never, never>;
type Optional_com_intellij_polySymbols_highlighting_PolySymbolHighlightingCustomizer = Record<never, never>;

type Required_com_intellij_polySymbols_query_PolySymbolQueryConfigurator = Record<never, never>;
interface Optional_com_intellij_polySymbols_query_PolySymbolQueryConfigurator {
  readonly beforeQueryExecutorCreation?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
}

interface Required_com_intellij_polySymbols_query_PolySymbolQueryScopeContributor {
  readonly registerProviders: (arg0: Handle<"com.intellij.polySymbols.query.PolySymbolQueryScopeProviderRegistrar">) => MaybePromise<void>;
}
type Optional_com_intellij_polySymbols_query_PolySymbolQueryScopeContributor = Record<never, never>;

interface Required_com_intellij_pom_PomDeclarationSearcher {
  readonly findDeclarationsAt: (arg0: Handle<"com.intellij.psi.PsiElement">, arg1: number, arg2: Handle<"com.intellij.util.Consumer">) => MaybePromise<void>;
}
type Optional_com_intellij_pom_PomDeclarationSearcher = Record<never, never>;

interface Required_com_intellij_dvcs_push_PrePushHandler {
  readonly getPresentableName: string | (() => MaybePromise<string>);
  readonly handle: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: readonly Handle<"com.intellij.dvcs.push.PushInfo">[], arg2: Handle<"com.intellij.openapi.progress.ProgressIndicator">) => MaybePromise<string>;
}
type Optional_com_intellij_dvcs_push_PrePushHandler = Record<never, never>;

type Required_com_intellij_ide_presentation_PresentationProvider = Record<never, never>;
interface Optional_com_intellij_ide_presentation_PresentationProvider {
  readonly getName?: (t: unknown) => MaybePromise<string | null | undefined>;
  readonly getTypeName?: (t: unknown) => MaybePromise<string | null | undefined>;
}

interface Required_com_intellij_ide_actions_PrintActionHandler {
  readonly canPrint: (arg0: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<boolean>;
  readonly print: (arg0: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<void>;
}
type Optional_com_intellij_ide_actions_PrintActionHandler = Record<never, never>;

interface Required_com_intellij_codeInsight_daemon_ProblemHighlightFilter {
  readonly shouldHighlight: (arg0: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_codeInsight_daemon_ProblemHighlightFilter {
  readonly shouldProcessInBatch?: (psiFile: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
}

type Required_com_intellij_featureStatistics_ProductivityFeaturesProvider = Record<never, never>;
interface Optional_com_intellij_featureStatistics_ProductivityFeaturesProvider {
  readonly getXmlFilesUrls?: readonly string[] | (() => MaybePromise<readonly string[]>);
}

interface Required_com_intellij_profiler_api_CallTreeFilterProvider {
  readonly isFiltered: (arg0: Handle<"com.intellij.profiler.api.BaseCallStackElement">) => MaybePromise<boolean>;
}
type Optional_com_intellij_profiler_api_CallTreeFilterProvider = Record<never, never>;

interface Required_com_intellij_profiler_PerformanceHintsManagerListener {
  readonly isAvailable: boolean | (() => MaybePromise<boolean>);
  readonly onEventSelectionChange: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: unknown, arg2: string) => MaybePromise<void>;
  readonly onProfilerDumpClosed: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: unknown) => MaybePromise<void>;
  readonly onProfilerDumpOpen: (arg0: Handle<"com.intellij.profiler.api.ProfilerData">, arg1: Handle<"com.intellij.openapi.project.Project">, arg2: unknown) => MaybePromise<void>;
  readonly onProfilerDumpSelectionChange: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: unknown, arg2: boolean) => MaybePromise<void>;
}
type Optional_com_intellij_profiler_PerformanceHintsManagerListener = Record<never, never>;

interface Required_com_intellij_execution_runners_ProgramRunner {
  readonly canRun: (arg0: string, arg1: Handle<"com.intellij.execution.configurations.RunProfile">) => MaybePromise<boolean>;
  readonly execute: (arg0: Handle<"com.intellij.execution.runners.ExecutionEnvironment">) => MaybePromise<void>;
  readonly getRunnerId: string | (() => MaybePromise<string>);
}
interface Optional_com_intellij_execution_runners_ProgramRunner {
  readonly checkConfiguration?: (settings: Handle<"com.intellij.execution.configurations.RunnerSettings">, configurationPerRunnerSettings: Handle<"com.intellij.execution.configurations.ConfigurationPerRunnerSettings"> | null) => MaybePromise<void>;
  readonly getContentToolWindowId?: (environment: Handle<"com.intellij.execution.runners.ExecutionEnvironment">) => MaybePromise<string | null | undefined>;
  readonly getStartActionText?: (executor: Handle<"com.intellij.execution.Executor">, configuration: Handle<"com.intellij.execution.configurations.RunConfiguration">) => MaybePromise<string | null | undefined>;
  readonly onProcessStarted?: (settings: Handle<"com.intellij.execution.configurations.RunnerSettings">, executionResult: Handle<"com.intellij.execution.ExecutionResult">) => MaybePromise<void>;
}

interface Required_com_intellij_openapi_project_ProjectCloseHandler {
  readonly canClose: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}
type Optional_com_intellij_openapi_project_ProjectCloseHandler = Record<never, never>;

type Required_com_intellij_facet_ProjectFacetListener = Record<never, never>;
interface Optional_com_intellij_facet_ProjectFacetListener {
  readonly allFacetsRemoved?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
  readonly beforeFacetRemoved?: (facet: unknown) => MaybePromise<void>;
  readonly facetAdded?: (facet: unknown) => MaybePromise<void>;
  readonly facetConfigurationChanged?: (facet: unknown) => MaybePromise<void>;
  readonly facetRemoved?: (facet: unknown, project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
  readonly firstFacetAdded?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
}

type Required_com_intellij_util_indexing_diagnostic_ProjectIndexingActivityHistoryListener = Record<never, never>;
interface Optional_com_intellij_util_indexing_diagnostic_ProjectIndexingActivityHistoryListener {
  readonly onFinishedDumbIndexing?: (history: Handle<"com.intellij.util.indexing.diagnostic.ProjectDumbIndexingHistory">) => MaybePromise<void>;
  readonly onFinishedScanning?: (history: Handle<"com.intellij.util.indexing.diagnostic.ProjectScanningHistory">) => MaybePromise<void>;
  readonly onStartedDumbIndexing?: (history: Handle<"com.intellij.util.indexing.diagnostic.ProjectDumbIndexingHistory">) => MaybePromise<void>;
  readonly onStartedScanning?: (history: Handle<"com.intellij.util.indexing.diagnostic.ProjectScanningHistory">) => MaybePromise<void>;
}

type Required_com_intellij_openapi_project_ex_ProjectNameProvider = Record<never, never>;
type Optional_com_intellij_openapi_project_ex_ProjectNameProvider = Record<never, never>;

interface Required_com_intellij_projectImport_ProjectOpenProcessor {
  readonly canOpenProject: (arg0: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
  readonly getName: string | (() => MaybePromise<string>);
}
interface Optional_com_intellij_projectImport_ProjectOpenProcessor {
  readonly askConfirmationForOpeningProject?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile">, project: Handle<"com.intellij.openapi.project.Project"> | null) => MaybePromise<number>;
  readonly canImportProjectAfterwards?: boolean | (() => MaybePromise<boolean>);
  readonly importProjectAfterwards?: (project: Handle<"com.intellij.openapi.project.Project">, file: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<void>;
  readonly importProjectAfterwardsAsync?: (project: Handle<"com.intellij.openapi.project.Project">, file: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<void>;
  readonly isProjectFile?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
  readonly isStrongProjectInfoHolder?: boolean | (() => MaybePromise<boolean>);
  readonly lookForProjectsInDirectory?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_ide_projectView_ProjectPaneSelectableFileContributor {
  readonly isSelectable: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
}
type Optional_com_intellij_ide_projectView_ProjectPaneSelectableFileContributor = Record<never, never>;

interface Required_com_intellij_codeInsight_daemon_ProjectSdkSetupValidator {
  readonly getErrorMessage: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<string | null | undefined>;
  readonly isApplicableFor: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_codeInsight_daemon_ProjectSdkSetupValidator {
  readonly doFix?: (project: Handle<"com.intellij.openapi.project.Project">, file: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<void>;
}

interface Required_com_intellij_projectImport_ProjectSetProcessor {
  readonly getId: string | (() => MaybePromise<string>);
  readonly processEntries: (arg0: readonly Handle<"com.intellij.openapi.util.Pair">[], arg1: Handle<"com.intellij.projectImport.ProjectSetProcessor$Context">, arg2: Handle<"java.lang.Runnable">) => MaybePromise<void>;
}
type Optional_com_intellij_projectImport_ProjectSetProcessor = Record<never, never>;

type Required_com_intellij_task_ProjectTaskRunner = Record<never, never>;
interface Optional_com_intellij_task_ProjectTaskRunner {
  readonly canRun?: (project: Handle<"com.intellij.openapi.project.Project">, projectTask: Handle<"com.intellij.task.ProjectTask">, context: Handle<"com.intellij.task.ProjectTaskContext"> | null) => MaybePromise<boolean>;
  readonly isFileGeneratedEventsSupported?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_ide_util_projectWizard_ProjectTemplateFileProcessor {
  readonly encodeFileText: (arg0: string, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg2: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<string | null | undefined>;
}
type Optional_com_intellij_ide_util_projectWizard_ProjectTemplateFileProcessor = Record<never, never>;

interface Required_com_intellij_openapi_command_impl_UndoProvider {
  readonly commandFinished: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
  readonly commandStarted: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
}
type Optional_com_intellij_openapi_command_impl_UndoProvider = Record<never, never>;

interface Required_com_intellij_ide_projectView_ProjectViewNestingRulesProvider {
  readonly addFileNestingRules: (arg0: Handle<"com.intellij.ide.projectView.ProjectViewNestingRulesProvider$Consumer">) => MaybePromise<void>;
}
type Optional_com_intellij_ide_projectView_ProjectViewNestingRulesProvider = Record<never, never>;

interface Required_com_intellij_ide_projectView_ProjectViewNodeDecorator {
  readonly decorate: (arg0: Handle<"com.intellij.ide.projectView.ProjectViewNode">, arg1: Handle<"com.intellij.ide.projectView.PresentationData">) => MaybePromise<void>;
}
type Optional_com_intellij_ide_projectView_ProjectViewNodeDecorator = Record<never, never>;

interface Required_com_intellij_properties_provider_PropertiesProvider {
  readonly getPropertyValue: (arg0: string, arg1: Handle<"com.intellij.psi.search.GlobalSearchScope">) => MaybePromise<string | null | undefined>;
}
type Optional_com_intellij_properties_provider_PropertiesProvider = Record<never, never>;

interface Required_com_intellij_psi_impl_PsiFileEx_BatchReferenceProcessingSuppressor {
  readonly isSuppressed: (arg0: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
}
type Optional_com_intellij_psi_impl_PsiFileEx_BatchReferenceProcessingSuppressor = Record<never, never>;

interface Required_com_intellij_psi_impl_source_resolve_reference_impl_providers_FileReferenceHelper {
  readonly isMine: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_psi_impl_source_resolve_reference_impl_providers_FileReferenceHelper {
  readonly isFallback?: boolean | (() => MaybePromise<boolean>);
  readonly processContexts?: (parameters: Handle<"com.intellij.psi.impl.source.resolve.reference.impl.providers.FileReferenceSetParameters">, hostFile: Handle<"com.intellij.openapi.vfs.VirtualFile">, bind: boolean, processor: Handle<"com.intellij.util.Processor">) => MaybePromise<boolean>;
  readonly processTargetContexts?: (parameters: Handle<"com.intellij.psi.impl.source.resolve.reference.impl.providers.FileReferenceSetParameters">, hostFile: Handle<"com.intellij.openapi.vfs.VirtualFile">, processor: Handle<"com.intellij.util.Processor">) => MaybePromise<boolean>;
  readonly trimUrl?: (url: string) => MaybePromise<string>;
}

type Required_com_intellij_model_psi_ImplicitReferenceProvider = Record<never, never>;
type Optional_com_intellij_model_psi_ImplicitReferenceProvider = Record<never, never>;

interface Required_com_intellij_psi_PsiReferenceContributor {
  readonly registerReferenceProviders: (arg0: Handle<"com.intellij.psi.PsiReferenceRegistrar">) => MaybePromise<void>;
}
type Optional_com_intellij_psi_PsiReferenceContributor = Record<never, never>;

interface Required_com_intellij_psi_PsiTreeChangeListener {
  readonly beforeChildAddition: (arg0: Handle<"com.intellij.psi.PsiTreeChangeEvent">) => MaybePromise<void>;
  readonly beforeChildMovement: (arg0: Handle<"com.intellij.psi.PsiTreeChangeEvent">) => MaybePromise<void>;
  readonly beforeChildRemoval: (arg0: Handle<"com.intellij.psi.PsiTreeChangeEvent">) => MaybePromise<void>;
  readonly beforeChildReplacement: (arg0: Handle<"com.intellij.psi.PsiTreeChangeEvent">) => MaybePromise<void>;
  readonly beforeChildrenChange: (arg0: Handle<"com.intellij.psi.PsiTreeChangeEvent">) => MaybePromise<void>;
  readonly beforePropertyChange: (arg0: Handle<"com.intellij.psi.PsiTreeChangeEvent">) => MaybePromise<void>;
  readonly childAdded: (arg0: Handle<"com.intellij.psi.PsiTreeChangeEvent">) => MaybePromise<void>;
  readonly childMoved: (arg0: Handle<"com.intellij.psi.PsiTreeChangeEvent">) => MaybePromise<void>;
  readonly childRemoved: (arg0: Handle<"com.intellij.psi.PsiTreeChangeEvent">) => MaybePromise<void>;
  readonly childReplaced: (arg0: Handle<"com.intellij.psi.PsiTreeChangeEvent">) => MaybePromise<void>;
  readonly childrenChanged: (arg0: Handle<"com.intellij.psi.PsiTreeChangeEvent">) => MaybePromise<void>;
  readonly propertyChanged: (arg0: Handle<"com.intellij.psi.PsiTreeChangeEvent">) => MaybePromise<void>;
}
type Optional_com_intellij_psi_PsiTreeChangeListener = Record<never, never>;

interface Required_com_intellij_psi_impl_PsiTreeChangePreprocessor {
  readonly treeChanged: (arg0: Handle<"com.intellij.psi.impl.PsiTreeChangeEventImpl">) => MaybePromise<void>;
}
type Optional_com_intellij_psi_impl_PsiTreeChangePreprocessor = Record<never, never>;

interface Required_com_jetbrains_rd_ui_bindable_popup_BeShowPopupHandler {
  readonly isApplicable: (arg0: Handle<"com.jetbrains.rd.ide.model.BePopupPositionContext"> | null) => MaybePromise<boolean>;
  readonly showPopup: (arg0: Handle<"com.intellij.openapi.ui.popup.JBPopup">, arg1: Handle<"com.jetbrains.rd.ide.model.BePopupPositionContext"> | null) => MaybePromise<void>;
}
type Optional_com_jetbrains_rd_ui_bindable_popup_BeShowPopupHandler = Record<never, never>;

interface Required_com_jetbrains_rd_ide_document_DocumentSynchronizerListener {
  readonly documentSynchronizerCreated: (arg0: Handle<"com.jetbrains.rd.util.lifetime.Lifetime">, arg1: Handle<"com.jetbrains.rd.ide.document.DocumentSynchronizer">) => MaybePromise<void>;
}
type Optional_com_jetbrains_rd_ide_document_DocumentSynchronizerListener = Record<never, never>;

interface Required_com_jetbrains_rd_ide_editor_EditorSynchronizerListener {
  readonly editorSynchronizerChanged: (arg0: Handle<"com.jetbrains.rd.ide.model.RdEditorChange">, arg1: Handle<"com.jetbrains.rd.ide.editor.EditorSynchronizer">) => MaybePromise<void>;
  readonly editorSynchronizerCreated: (arg0: Handle<"com.jetbrains.rd.ide.editor.EditorSynchronizer">) => MaybePromise<void>;
}
type Optional_com_jetbrains_rd_ide_editor_EditorSynchronizerListener = Record<never, never>;

interface Required_com_jetbrains_rd_protocol_ProtocolExtListener {
  readonly extensionCreated: (arg0: Handle<"com.jetbrains.rd.util.lifetime.Lifetime">, arg1: Handle<"com.intellij.openapi.client.ClientSession">, arg2: unknown, arg3: unknown) => MaybePromise<void>;
}
type Optional_com_jetbrains_rd_protocol_ProtocolExtListener = Record<never, never>;

interface Required_com_jetbrains_rdclient_engine_handlers_FrontendRdPatchItemHandler {
  readonly apply: (arg0: unknown, arg1: Handle<"com.jetbrains.rdclient.engine.handlers.FrontendRdPatchHandlerContext">) => MaybePromise<void>;
}
interface Optional_com_jetbrains_rdclient_engine_handlers_FrontendRdPatchItemHandler {
  readonly update?: (version: unknown, context: Handle<"com.jetbrains.rdclient.engine.handlers.FrontendRdPatchHandlerContext">) => MaybePromise<void>;
  readonly validate?: (version: unknown, context: Handle<"com.jetbrains.rdclient.engine.handlers.FrontendRdPatchHandlerContext">) => MaybePromise<boolean>;
}

interface Required_com_jetbrains_rdclient_engine_handlers_FrontendRdPatchPreprocessor {
  readonly prepare: (arg0: Handle<"com.intellij.openapi.client.ClientAppSession">, arg1: readonly Handle<"com.jetbrains.rd.ide.model.RdPatch">[]) => MaybePromise<void>;
}
type Optional_com_jetbrains_rdclient_engine_handlers_FrontendRdPatchPreprocessor = Record<never, never>;

type Required_com_jetbrains_rd_protocol_IdeRootMarshallersProvider = Record<never, never>;
type Optional_com_jetbrains_rd_protocol_IdeRootMarshallersProvider = Record<never, never>;

interface Required_com_jetbrains_rd_platform_diagnostics_LogTraceCategoriesListener {
  readonly traceCategoriesUpdated: (arg0: readonly string[]) => MaybePromise<void>;
}
type Optional_com_jetbrains_rd_platform_diagnostics_LogTraceCategoriesListener = Record<never, never>;

interface Required_com_jetbrains_rd_protocol_RootExtListener {
  readonly extensionCreated: (arg0: Handle<"com.jetbrains.rd.util.lifetime.Lifetime">, arg1: Handle<"com.intellij.openapi.client.ClientAppSession">, arg2: unknown) => MaybePromise<void>;
}
type Optional_com_jetbrains_rd_protocol_RootExtListener = Record<never, never>;

interface Required_com_jetbrains_rd_protocol_SolutionExtListener {
  readonly extensionCreated: (arg0: Handle<"com.jetbrains.rd.util.lifetime.Lifetime">, arg1: Handle<"com.intellij.openapi.client.ClientProjectSession">, arg2: unknown) => MaybePromise<void>;
}
type Optional_com_jetbrains_rd_protocol_SolutionExtListener = Record<never, never>;

interface Required_com_jetbrains_rdclient_protocol_RdStartUpSerializerRegistrar {
  readonly register: (arg0: Handle<"com.jetbrains.rd.framework.ISerializers">) => MaybePromise<void>;
}
type Optional_com_jetbrains_rdclient_protocol_RdStartUpSerializerRegistrar = Record<never, never>;

type Required_com_jetbrains_rdclient_actions_base_BackendDelegatingActionCustomization = Record<never, never>;
interface Optional_com_jetbrains_rdclient_actions_base_BackendDelegatingActionCustomization {
  readonly executeBackend?: (e: Handle<"com.intellij.openapi.actionSystem.AnActionEvent">, frontendActionId: string) => MaybePromise<void>;
  readonly getActionCallStrategy?: (dataContext: Handle<"com.intellij.openapi.actionSystem.DataContext">, frontendActionId: string) => MaybePromise<string | null | undefined>;
  readonly isAvailable?: (dataContext: Handle<"com.intellij.openapi.actionSystem.DataContext">, fileType: Handle<"com.intellij.openapi.fileTypes.FileType"> | null) => MaybePromise<boolean>;
  readonly frontendUpdate?: (frontendActionId: string, dataContext: Handle<"com.intellij.openapi.actionSystem.DataContext">, presentation: Handle<"com.intellij.openapi.actionSystem.Presentation"> | null, place: string, inputEvent: Handle<"java.awt.event.InputEvent"> | null) => MaybePromise<boolean>;
}

interface Required_com_jetbrains_rdclient_actions_cwm_FrontendActionTimestampValidator {
  readonly validate: (arg0: string, arg1: Handle<"com.jetbrains.rd.ide.model.ActionTimestampSetModel">, arg2: Handle<"com.jetbrains.rd.ide.model.ActionTimestampSetModel">) => MaybePromise<boolean>;
}
type Optional_com_jetbrains_rdclient_actions_cwm_FrontendActionTimestampValidator = Record<never, never>;

interface Required_com_jetbrains_rdclient_document_FrontendDocumentBindingPolicy {
  readonly shouldBind: (arg0: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<string>;
}
type Optional_com_jetbrains_rdclient_document_FrontendDocumentBindingPolicy = Record<never, never>;

interface Required_com_jetbrains_rdclient_editorActions_cwm_FrontendEditorActionHandlerStrategyCustomizer {
  readonly getCustomStrategy: (arg0: string, arg1: Handle<"com.intellij.openapi.editor.Editor">, arg2: Handle<"com.intellij.openapi.editor.Caret"> | null, arg3: Handle<"com.intellij.openapi.actionSystem.DataContext">, arg4: Handle<"com.intellij.openapi.fileTypes.FileType"> | null) => MaybePromise<string | null | undefined>;
}
type Optional_com_jetbrains_rdclient_editorActions_cwm_FrontendEditorActionHandlerStrategyCustomizer = Record<never, never>;

interface Required_com_jetbrains_rdclient_daemon_FrontendHighlighterExtensionHandler {
  readonly processExtension: (arg0: Handle<"com.intellij.openapi.editor.ex.RangeHighlighterEx">, arg1: Handle<"com.jetbrains.rd.ide.model.HighlighterModel">, arg2: readonly Handle<"com.jetbrains.rd.ide.model.HighlighterExtension">[]) => MaybePromise<void>;
}
type Optional_com_jetbrains_rdclient_daemon_FrontendHighlighterExtensionHandler = Record<never, never>;

interface Required_com_jetbrains_rdclient_daemon_FrontendHighlighterSuppressionHandler {
  readonly shouldSuppress: (arg0: Handle<"com.jetbrains.rd.ide.model.HighlighterModel">, arg1: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<boolean>;
}
type Optional_com_jetbrains_rdclient_daemon_FrontendHighlighterSuppressionHandler = Record<never, never>;

interface Required_com_jetbrains_rdclient_actions_cwm_FrontendPresentationDecorator {
  readonly decorate: (arg0: Handle<"com.intellij.openapi.actionSystem.AnAction"> | null, arg1: Handle<"com.intellij.openapi.actionSystem.AnActionEvent">) => MaybePromise<void>;
}
type Optional_com_jetbrains_rdclient_actions_cwm_FrontendPresentationDecorator = Record<never, never>;

interface Required_com_jetbrains_rdclient_editors_FrontendTextControlBindingPolicy {
  readonly shouldBind: (arg0: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<string>;
}
type Optional_com_jetbrains_rdclient_editors_FrontendTextControlBindingPolicy = Record<never, never>;

interface Required_com_jetbrains_rdclient_editors_extensionProcessors_TextControlExtensionProcessor {
  readonly process: (arg0: Handle<"com.intellij.openapi.editor.Editor">, arg1: Handle<"com.jetbrains.rd.ide.model.TextControlModel">, arg2: Handle<"com.intellij.openapi.client.ClientAppSession">, arg3: Handle<"com.jetbrains.rd.util.lifetime.Lifetime">, arg4: Handle<"com.jetbrains.rd.ide.model.TextControlId">) => MaybePromise<void>;
}
type Optional_com_jetbrains_rdclient_editors_extensionProcessors_TextControlExtensionProcessor = Record<never, never>;

interface Required_com_intellij_codeInsight_highlighting_ReadWriteAccessDetector {
  readonly getExpressionAccess: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<string>;
  readonly getReferenceAccess: (arg0: Handle<"com.intellij.psi.PsiElement">, arg1: Handle<"com.intellij.psi.PsiReference">) => MaybePromise<string>;
  readonly isDeclarationWriteAccess: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly isReadWriteAccessible: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}
type Optional_com_intellij_codeInsight_highlighting_ReadWriteAccessDetector = Record<never, never>;

interface Required_com_intellij_codeInsight_actions_ReaderModeMatcher {
  readonly matches: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg2: Handle<"com.intellij.openapi.editor.Editor"> | null, arg3: EnumValue<"com.intellij.codeInsight.actions.ReaderModeProvider$ReaderMode">) => MaybePromise<boolean | null | undefined>;
}
type Optional_com_intellij_codeInsight_actions_ReaderModeMatcher = Record<never, never>;

type Required_com_intellij_codeInsight_actions_ReaderModeProvider = Record<never, never>;
interface Optional_com_intellij_codeInsight_actions_ReaderModeProvider {
  readonly applyModeChanged?: (project: Handle<"com.intellij.openapi.project.Project">, editor: Handle<"com.intellij.openapi.editor.Editor">, readerMode: boolean, fileIsOpenAlready: boolean) => MaybePromise<void>;
}

interface Required_com_intellij_refactoring_RefactoringCodeVisionSupport {
  readonly supportsChangeSignature: (arg0: Handle<"com.intellij.openapi.fileTypes.FileType">) => MaybePromise<boolean>;
  readonly supportsRename: (arg0: Handle<"com.intellij.openapi.fileTypes.FileType">) => MaybePromise<boolean>;
}
type Optional_com_intellij_refactoring_RefactoringCodeVisionSupport = Record<never, never>;

interface Required_com_intellij_refactoring_copy_CopyHandlerDelegate {
  readonly canCopy: (arg0: readonly Handle<"com.intellij.psi.PsiElement">[]) => MaybePromise<boolean>;
  readonly doClone: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<void>;
  readonly doCopy: (arg0: readonly Handle<"com.intellij.psi.PsiElement">[], arg1: Handle<"com.intellij.psi.PsiDirectory">) => MaybePromise<void>;
}
interface Optional_com_intellij_refactoring_copy_CopyHandlerDelegate {
  readonly getActionName?: (elements: readonly Handle<"com.intellij.psi.PsiElement">[]) => MaybePromise<string | null | undefined>;
}

interface Required_com_intellij_refactoring_RefactoringActionHandler {
  readonly invoke: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: readonly Handle<"com.intellij.psi.PsiElement">[], arg2: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<void>;
}
type Optional_com_intellij_refactoring_RefactoringActionHandler = Record<never, never>;

interface Required_com_intellij_refactoring_move_moveClassesOrPackages_MoveDirectoryWithClassesHelper {
  readonly afterMove: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<void>;
  readonly beforeMove: (arg0: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<void>;
  readonly findUsages: (arg0: readonly Handle<"com.intellij.psi.PsiFile">[], arg1: readonly Handle<"com.intellij.psi.PsiDirectory">[], arg2: readonly Handle<"com.intellij.usageView.UsageInfo">[], arg3: boolean, arg4: boolean, arg5: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
  readonly move: (arg0: Handle<"com.intellij.psi.PsiFile">, arg1: Handle<"com.intellij.psi.PsiDirectory">, arg2: TaggedMap<Handle<"com.intellij.psi.PsiElement">, Handle<"com.intellij.psi.PsiElement">>, arg3: readonly Handle<"com.intellij.psi.PsiFile">[], arg4: Handle<"com.intellij.refactoring.listeners.RefactoringElementListener">) => MaybePromise<boolean>;
  readonly postProcessUsages: (arg0: readonly Handle<"com.intellij.usageView.UsageInfo">[], arg1: Handle<"com.intellij.util.Function">) => MaybePromise<void>;
}
interface Optional_com_intellij_refactoring_move_moveClassesOrPackages_MoveDirectoryWithClassesHelper {
  readonly preprocessUsages?: (project: Handle<"com.intellij.openapi.project.Project">, files: readonly Handle<"com.intellij.psi.PsiFile">[], infos: Handle<"com.intellij.openapi.util.Ref">, targetDirectory: Handle<"com.intellij.psi.PsiDirectory">, conflicts: Handle<"com.intellij.util.containers.MultiMap">) => MaybePromise<void>;
}

type Required_com_intellij_refactoring_move_MoveHandlerDelegate = Record<never, never>;
interface Optional_com_intellij_refactoring_move_MoveHandlerDelegate {
  readonly canMove?: (dataContext: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<boolean>;
  readonly collectFilesOrDirsFromContext?: (dataContext: Handle<"com.intellij.openapi.actionSystem.DataContext">, filesOrDirs: readonly Handle<"com.intellij.psi.PsiElement">[]) => MaybePromise<void>;
  readonly doMove?: (project: Handle<"com.intellij.openapi.project.Project">, elements: readonly Handle<"com.intellij.psi.PsiElement">[], targetContainer: Handle<"com.intellij.psi.PsiElement"> | null, callback: Handle<"com.intellij.refactoring.move.MoveCallback"> | null) => MaybePromise<void>;
  readonly getActionName?: (elements: readonly Handle<"com.intellij.psi.PsiElement">[]) => MaybePromise<string | null | undefined>;
  readonly isMoveRedundant?: (source: Handle<"com.intellij.psi.PsiElement">, target: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly isValidTarget?: (targetElement: Handle<"com.intellij.psi.PsiElement"> | null, sources: readonly Handle<"com.intellij.psi.PsiElement">[]) => MaybePromise<boolean>;
  readonly supportsLanguage?: (language: Handle<"com.intellij.lang.Language">) => MaybePromise<boolean>;
  readonly tryToMove?: (element: Handle<"com.intellij.psi.PsiElement">, project: Handle<"com.intellij.openapi.project.Project">, dataContext: Handle<"com.intellij.openapi.actionSystem.DataContext">, reference: Handle<"com.intellij.psi.PsiReference"> | null, editor: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<boolean>;
}

type Required_com_intellij_codeInsight_daemon_ReferenceImporter = Record<never, never>;
interface Optional_com_intellij_codeInsight_daemon_ReferenceImporter {
  readonly autoImportReferenceAtCursor?: (editor: Handle<"com.intellij.openapi.editor.Editor">, psiFile: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
  readonly getActionMode?: string | (() => MaybePromise<string>);
  readonly isAddUnambiguousImportsOnTheFlyEnabled?: (psiFile: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
}

interface Required_org_intellij_lang_regexp_RegExpMatcherProvider {
  readonly matches: (arg0: string, arg1: Handle<"com.intellij.psi.PsiFile">, arg2: Handle<"com.intellij.psi.PsiElement">, arg3: string, arg4: number) => MaybePromise<string | null | undefined>;
}
type Optional_org_intellij_lang_regexp_RegExpMatcherProvider = Record<never, never>;

interface Required_org_intellij_lang_regexp_RegExpModifierProvider {
  readonly getFlags: (arg0: Handle<"com.intellij.psi.PsiElement">, arg1: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<number>;
}
type Optional_org_intellij_lang_regexp_RegExpModifierProvider = Record<never, never>;

interface Required_com_intellij_remoteDev_downloader_ConfigureClientHook {
  readonly beforeRun: (arg0: Handle<"com.intellij.remoteDev.downloader.FrontendInstallation">, arg1: Handle<"com.intellij.remoteDev.util.ProductInfo">, arg2: Handle<"com.intellij.remoteDev.downloader.FrontendConfigPaths">) => MaybePromise<void>;
}
type Optional_com_intellij_remoteDev_downloader_ConfigureClientHook = Record<never, never>;

interface Required_com_intellij_remoteServer_impl_configuration_deployment_DeployToServerRunConfigurationExtension {
  readonly isApplicableFor: (arg0: unknown) => MaybePromise<boolean>;
  readonly isEnabledFor: (arg0: unknown, arg1: Handle<"com.intellij.execution.configurations.RunnerSettings"> | null) => MaybePromise<boolean>;
  readonly patchCommandLine: (arg0: unknown, arg1: Handle<"com.intellij.execution.configurations.RunnerSettings"> | null, arg2: Handle<"com.intellij.execution.configurations.GeneralCommandLine">, arg3: string) => MaybePromise<void>;
}
interface Optional_com_intellij_remoteServer_impl_configuration_deployment_DeployToServerRunConfigurationExtension {
  readonly extendCreatedConfiguration?: (configuration: Handle<"com.intellij.remoteServer.impl.configuration.deployment.DeployToServerRunConfiguration">) => MaybePromise<void>;
  readonly patchDeploymentTask?: (runConfiguration: Handle<"com.intellij.remoteServer.impl.configuration.deployment.DeployToServerRunConfiguration">, deploymentTask: Handle<"com.intellij.remoteServer.runtime.deployment.DeploymentTask">) => MaybePromise<void>;
  readonly attachToProcess?: (configuration: unknown, handler: Handle<"com.intellij.execution.process.ProcessHandler">, runnerSettings: Handle<"com.intellij.execution.configurations.RunnerSettings"> | null) => MaybePromise<void>;
  readonly extendTemplateConfiguration?: (configuration: unknown) => MaybePromise<void>;
  readonly getEditorTitle?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getSerializationId?: string | (() => MaybePromise<string>);
  readonly readExternal?: (runConfiguration: unknown, element: Handle<"org.jdom.Element">) => MaybePromise<void>;
  readonly validateConfiguration?: (configuration: unknown, isExecution: boolean) => MaybePromise<void>;
  readonly writeExternal?: (runConfiguration: unknown, element: Handle<"org.jdom.Element">) => MaybePromise<void>;
}

type Required_com_intellij_refactoring_actions_RenameFileActionProvider = Record<never, never>;
interface Optional_com_intellij_refactoring_actions_RenameFileActionProvider {
  readonly enabledInProjectView?: (file: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
}

interface Required_com_intellij_refactoring_rename_RenameHandler {
  readonly isAvailableOnDataContext: (arg0: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<boolean>;
  readonly invoke: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: readonly Handle<"com.intellij.psi.PsiElement">[], arg2: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<void>;
}
interface Optional_com_intellij_refactoring_rename_RenameHandler {
  readonly isRenaming?: (dataContext: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<boolean>;
}

interface Required_com_intellij_refactoring_rename_RenamePsiElementProcessorBase {
  readonly canProcessElement: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_refactoring_rename_RenamePsiElementProcessorBase {
  readonly findCollisions?: (element: Handle<"com.intellij.psi.PsiElement">, newName: string, allRenames: TaggedMap<Handle<"com.intellij.psi.PsiElement">, string>, result: readonly Handle<"com.intellij.usageView.UsageInfo">[]) => MaybePromise<void>;
  readonly findExistingNameConflicts?: (element: Handle<"com.intellij.psi.PsiElement">, newName: string, conflicts: Handle<"com.intellij.util.containers.MultiMap">) => MaybePromise<void>;
  readonly forcesShowPreview?: boolean | (() => MaybePromise<boolean>);
  readonly getHelpID?: (element: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<string | null | undefined>;
  readonly getQualifiedNameAfterRename?: (element: Handle<"com.intellij.psi.PsiElement">, newName: string, nonJava: boolean) => MaybePromise<string | null | undefined>;
  readonly isInplaceRenameSupported?: boolean | (() => MaybePromise<boolean>);
  readonly isToSearchForTextOccurrences?: (element: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly isToSearchInComments?: (element: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly prepareRenaming?: (element: Handle<"com.intellij.psi.PsiElement">, newName: string, allRenames: TaggedMap<Handle<"com.intellij.psi.PsiElement">, string>) => MaybePromise<void>;
  readonly renameElement?: (element: Handle<"com.intellij.psi.PsiElement">, newName: string, usages: readonly Handle<"com.intellij.usageView.UsageInfo">[], listener: Handle<"com.intellij.refactoring.listeners.RefactoringElementListener"> | null) => MaybePromise<void>;
  readonly setToSearchForTextOccurrences?: (element: Handle<"com.intellij.psi.PsiElement">, enabled: boolean) => MaybePromise<void>;
  readonly setToSearchInComments?: (element: Handle<"com.intellij.psi.PsiElement">, enabled: boolean) => MaybePromise<void>;
  readonly showRenamePreviewButton?: (psiElement: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}

interface Required_com_intellij_openapi_startup_StartupActivity_RequiredForSmartMode {
  readonly runActivity: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
}
type Optional_com_intellij_openapi_startup_StartupActivity_RequiredForSmartMode = Record<never, never>;

interface Required_com_intellij_internal_retype_RetypeFileAssistant {
  readonly acceptLookupElement: (arg0: Handle<"com.intellij.codeInsight.lookup.LookupElement">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_internal_retype_RetypeFileAssistant {
  readonly retypeDone?: (editor: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<void>;
}

type Required_com_intellij_ide_actions_runAnything_commands_RunAnythingCommandCustomizer = Record<never, never>;
type Optional_com_intellij_ide_actions_runAnything_commands_RunAnythingCommandCustomizer = Record<never, never>;

interface Required_com_intellij_execution_impl_RunConfigurationBeforeRunProviderDelegate {
  readonly beforeRun: (arg0: Handle<"com.intellij.execution.runners.ExecutionEnvironment">) => MaybePromise<void>;
}
type Optional_com_intellij_execution_impl_RunConfigurationBeforeRunProviderDelegate = Record<never, never>;

interface Required_com_intellij_execution_actions_RunConfigurationProducer {
  readonly isConfigurationFromContext: (arg0: unknown, arg1: Handle<"com.intellij.execution.actions.ConfigurationContext">) => MaybePromise<boolean>;
  readonly setupConfigurationFromContext: (arg0: unknown, arg1: Handle<"com.intellij.execution.actions.ConfigurationContext">, arg2: Handle<"com.intellij.openapi.util.Ref">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_execution_actions_RunConfigurationProducer {
  readonly isPreferredConfiguration?: (self: Handle<"com.intellij.execution.actions.ConfigurationFromContext">, other: Handle<"com.intellij.execution.actions.ConfigurationFromContext">) => MaybePromise<boolean>;
  readonly onFirstRun?: (configuration: Handle<"com.intellij.execution.actions.ConfigurationFromContext">, context: Handle<"com.intellij.execution.actions.ConfigurationContext">, startRunnable: Handle<"java.lang.Runnable">) => MaybePromise<void>;
  readonly shouldReplace?: (self: Handle<"com.intellij.execution.actions.ConfigurationFromContext">, other: Handle<"com.intellij.execution.actions.ConfigurationFromContext">) => MaybePromise<boolean>;
  readonly isDumbAware?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_execution_RunConfigurationProducerSuppressor {
  readonly shouldSuppress: (arg0: Handle<"com.intellij.execution.actions.RunConfigurationProducer">, arg1: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}
type Optional_com_intellij_execution_RunConfigurationProducerSuppressor = Record<never, never>;

type Required_com_intellij_codeInspection_actions_RunInspectionDialogExtension = Record<never, never>;
interface Optional_com_intellij_codeInspection_actions_RunInspectionDialogExtension {
  readonly beforeInspectionRun?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
}

interface Required_com_intellij_ide_actions_SaveFileAsTemplateHandler {
  readonly getTemplateText: (arg0: Handle<"com.intellij.psi.PsiFile">, arg1: string, arg2: string) => MaybePromise<string | null | undefined>;
}
type Optional_com_intellij_ide_actions_SaveFileAsTemplateHandler = Record<never, never>;

type Required_com_intellij_ide_scratch_ScratchFileCreationHelper = Record<never, never>;
interface Optional_com_intellij_ide_scratch_ScratchFileCreationHelper {
  readonly afterCreate?: (project: Handle<"com.intellij.openapi.project.Project">, context: Handle<"com.intellij.ide.scratch.ScratchFileCreationHelper$Context">, scratchFile: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<void>;
  readonly afterLanguageChange?: (project: Handle<"com.intellij.openapi.project.Project">, files: readonly Handle<"com.intellij.openapi.vfs.VirtualFile">[]) => MaybePromise<void>;
  readonly beforeCreate?: (project: Handle<"com.intellij.openapi.project.Project">, context: Handle<"com.intellij.ide.scratch.ScratchFileCreationHelper$Context">) => MaybePromise<void>;
  readonly prepareText?: (project: Handle<"com.intellij.openapi.project.Project">, context: Handle<"com.intellij.ide.scratch.ScratchFileCreationHelper$Context">, dataContext: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<boolean>;
}

type Required_com_intellij_ide_scratch_RootType = Record<never, never>;
interface Optional_com_intellij_ide_scratch_RootType {
  readonly containsFile?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile"> | null) => MaybePromise<boolean>;
  readonly fileOpened?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile">, source: Handle<"com.intellij.openapi.fileEditor.FileEditorManager">) => MaybePromise<void>;
  readonly isHidden?: boolean | (() => MaybePromise<boolean>);
  readonly isIgnored?: (project: Handle<"com.intellij.openapi.project.Project">, element: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
  readonly registerTreeUpdater?: (project: Handle<"com.intellij.openapi.project.Project">, disposable: Handle<"com.intellij.openapi.Disposable">, onUpdate: Handle<"java.lang.Runnable">) => MaybePromise<void>;
  readonly substituteName?: (project: Handle<"com.intellij.openapi.project.Project">, file: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<string | null | undefined>;
}

interface Required_com_intellij_openapi_roots_ui_configuration_projectRoot_SdkDownload {
  readonly showDownloadUI: (arg0: Handle<"com.intellij.openapi.projectRoots.SdkTypeId">, arg1: Handle<"com.intellij.openapi.projectRoots.SdkModel">, arg2: Handle<"javax.swing.JComponent">, arg3: Handle<"com.intellij.openapi.projectRoots.Sdk"> | null, arg4: Handle<"java.util.function.Consumer">) => MaybePromise<void>;
  readonly supportsDownload: (arg0: Handle<"com.intellij.openapi.projectRoots.SdkTypeId">) => MaybePromise<boolean>;
}
type Optional_com_intellij_openapi_roots_ui_configuration_projectRoot_SdkDownload = Record<never, never>;

type Required_com_intellij_openapi_roots_impl_SdkFinder = Record<never, never>;
type Optional_com_intellij_openapi_roots_impl_SdkFinder = Record<never, never>;

type Required_com_intellij_ide_ui_search_SearchableOptionContributor = Record<never, never>;
interface Optional_com_intellij_ide_ui_search_SearchableOptionContributor {
  readonly contribute?: (processor: Handle<"com.intellij.ide.ui.search.SearchableOptionProcessor">) => MaybePromise<void>;
  readonly processOptions?: (processor: Handle<"com.intellij.ide.ui.search.SearchableOptionProcessor">) => MaybePromise<void>;
}

interface Required_com_intellij_ide_SearchTopHitProvider {
  readonly consumeTopHits: (arg0: string, arg1: Handle<"java.util.function.Consumer">, arg2: Handle<"com.intellij.openapi.project.Project"> | null) => MaybePromise<void>;
}
type Optional_com_intellij_ide_SearchTopHitProvider = Record<never, never>;

interface Required_com_intellij_platform_searchEverywhere_frontend_SeTabFactory {
  readonly getId: string | (() => MaybePromise<string>);
}
type Optional_com_intellij_platform_searchEverywhere_frontend_SeTabFactory = Record<never, never>;

interface Required_com_intellij_platform_searchEverywhere_providers_target_selection_SeTargetItemSelectionProcessor {
  readonly process: (arg0: Handle<"com.intellij.platform.searchEverywhere.SeItem">, arg1: Handle<"com.intellij.platform.searchEverywhere.SeItemsProvider">, arg2: number, arg3: string) => MaybePromise<boolean>;
}
type Optional_com_intellij_platform_searchEverywhere_providers_target_selection_SeTargetItemSelectionProcessor = Record<never, never>;

type Required_com_intellij_psi_search_SearchScopeProvider = Record<never, never>;
interface Optional_com_intellij_psi_search_SearchScopeProvider {
  readonly getDisplayName?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
}

interface Required_com_intellij_ide_SelectInTarget {
  readonly canSelect: (arg0: Handle<"com.intellij.ide.SelectInContext">) => MaybePromise<boolean>;
  readonly selectIn: (arg0: Handle<"com.intellij.ide.SelectInContext">, arg1: boolean) => MaybePromise<void>;
  readonly toString: string | (() => MaybePromise<string>);
}
interface Optional_com_intellij_ide_SelectInTarget {
  readonly getMinorViewId?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getToolWindowId?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getWeight?: number | (() => MaybePromise<number>);
  readonly isAvailable?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
  readonly isDumbAware?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_semantic_SemContributor {
  readonly registerSemProviders: (arg0: Handle<"com.intellij.semantic.SemRegistrar">, arg1: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
}
interface Optional_com_intellij_semantic_SemContributor {
  readonly isAvailable?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}

interface Required_com_intellij_spellchecker_BundledDictionaryProvider {
  readonly getBundledDictionaries: readonly string[] | (() => MaybePromise<readonly string[]>);
}
type Optional_com_intellij_spellchecker_BundledDictionaryProvider = Record<never, never>;

interface Required_com_intellij_spellchecker_dictionary_DictionaryChecker {
  readonly isCorrect: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: string) => MaybePromise<boolean>;
}
type Optional_com_intellij_spellchecker_dictionary_DictionaryChecker = Record<never, never>;

interface Required_com_intellij_spellchecker_statistics_SpellcheckerDomainProvider {
  readonly getDomain: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<string | null | undefined>;
}
type Optional_com_intellij_spellchecker_statistics_SpellcheckerDomainProvider = Record<never, never>;

type Required_com_intellij_spellchecker_tokenizer_SpellcheckingStrategy = Record<never, never>;
interface Optional_com_intellij_spellchecker_tokenizer_SpellcheckingStrategy {
  readonly elementFitsScope?: (element: Handle<"com.intellij.psi.PsiElement">, scope: readonly Handle<"com.intellij.spellchecker.inspections.SpellCheckingInspection$SpellCheckingScope">[]) => MaybePromise<boolean>;
  readonly isComment?: (psiElement: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly isLiteral?: (psiElement: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly isMyContext?: (element: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly useTextLevelSpellchecking?: boolean | (() => MaybePromise<boolean>);
  readonly isDumbAware?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_execution_console_ConsoleLineModifier {
  readonly modify: (arg0: string) => MaybePromise<string | null | undefined>;
}
type Optional_com_intellij_execution_console_ConsoleLineModifier = Record<never, never>;

interface Required_com_intellij_codeInsight_editorActions_moveUpDown_StatementUpDownMover {
  readonly checkAvailable: (arg0: Handle<"com.intellij.openapi.editor.Editor">, arg1: Handle<"com.intellij.psi.PsiFile">, arg2: Handle<"com.intellij.codeInsight.editorActions.moveUpDown.StatementUpDownMover$MoveInfo">, arg3: boolean) => MaybePromise<boolean>;
}
interface Optional_com_intellij_codeInsight_editorActions_moveUpDown_StatementUpDownMover {
  readonly afterMove?: (editor: Handle<"com.intellij.openapi.editor.Editor">, file: Handle<"com.intellij.psi.PsiFile">, info: Handle<"com.intellij.codeInsight.editorActions.moveUpDown.StatementUpDownMover$MoveInfo">, down: boolean) => MaybePromise<void>;
  readonly beforeMove?: (editor: Handle<"com.intellij.openapi.editor.Editor">, info: Handle<"com.intellij.codeInsight.editorActions.moveUpDown.StatementUpDownMover$MoveInfo">, down: boolean) => MaybePromise<void>;
}

interface Required_com_intellij_internal_statistic_eventLog_StatisticsEventLoggerProvider {
  readonly isRecordEnabled: boolean | (() => MaybePromise<boolean>);
  readonly isSendEnabled: boolean | (() => MaybePromise<boolean>);
}
interface Optional_com_intellij_internal_statistic_eventLog_StatisticsEventLoggerProvider {
  readonly isLoggingAlwaysActive?: boolean | (() => MaybePromise<boolean>);
}

type Required_com_intellij_internal_statistic_eventLog_validator_rules_impl_CustomValidationRule = Record<never, never>;
interface Optional_com_intellij_internal_statistic_eventLog_validator_rules_impl_CustomValidationRule {
  readonly acceptRuleId?: (ruleId: string | null) => MaybePromise<boolean>;
  readonly doValidate?: (data: string, context: Handle<"com.jetbrains.fus.reporting.api.IEventContext">) => MaybePromise<string>;
  readonly getEventDataField?: (context: Handle<"com.jetbrains.fus.reporting.api.IEventContext">, name: string) => MaybePromise<string | null | undefined>;
  readonly getRuleId?: string | (() => MaybePromise<string>);
  readonly getRuleType?: string | (() => MaybePromise<string>);
}

interface Required_com_intellij_openapi_wm_StatusBarWidgetFactory {
  readonly getDisplayName: string | (() => MaybePromise<string>);
  readonly getId: string | (() => MaybePromise<string>);
  widgetText(project: Handle<"com.intellij.openapi.project.Project">): MaybePromise<string>;
}
interface Optional_com_intellij_openapi_wm_StatusBarWidgetFactory {
  readonly canBeEnabledOn?: (statusBar: Handle<"com.intellij.openapi.wm.StatusBar">) => MaybePromise<boolean>;
  readonly disposeWidget?: (widget: Handle<"com.intellij.openapi.wm.StatusBarWidget">) => MaybePromise<void>;
  readonly isAvailable?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
  readonly isConfigurable?: boolean | (() => MaybePromise<boolean>);
  readonly isEnabledByDefault?: boolean | (() => MaybePromise<boolean>);
  readonly isInternal?: boolean | (() => MaybePromise<boolean>);
  widgetTooltip?(project: Handle<"com.intellij.openapi.project.Project">): MaybePromise<string | null>;
}

interface Required_com_intellij_psi_stubs_StubRegistryExtension {
  readonly register: (arg0: Handle<"com.intellij.psi.stubs.StubRegistry">) => MaybePromise<void>;
}
type Optional_com_intellij_psi_stubs_StubRegistryExtension = Record<never, never>;

interface Required_com_intellij_codeInsight_TargetElementEvaluator {
  readonly includeSelfInGotoImplementation: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}
type Optional_com_intellij_codeInsight_TargetElementEvaluator = Record<never, never>;

interface Required_com_intellij_codeInsight_TargetElementUtilExtender {
  readonly getAdditionalDefinitionSearchFlags: number | (() => MaybePromise<number>);
  readonly getAdditionalReferenceSearchFlags: number | (() => MaybePromise<number>);
  readonly getAllAdditionalFlags: number | (() => MaybePromise<number>);
}
type Optional_com_intellij_codeInsight_TargetElementUtilExtender = Record<never, never>;

interface Required_com_intellij_codeInsight_template_macro_TemplateCompletionProcessor {
  readonly nextTabOnItemSelected: (arg0: Handle<"com.intellij.codeInsight.template.ExpressionContext">, arg1: Handle<"com.intellij.codeInsight.lookup.LookupElement">) => MaybePromise<boolean>;
}
type Optional_com_intellij_codeInsight_template_macro_TemplateCompletionProcessor = Record<never, never>;

interface Required_com_intellij_codeInsight_completion_TemplateParameterTraversalPolicy {
  readonly invoke: (arg0: Handle<"com.intellij.openapi.editor.Editor">, arg1: Handle<"com.intellij.psi.PsiFile">, arg2: boolean) => MaybePromise<void>;
  readonly isValidForFile: (arg0: Handle<"com.intellij.openapi.editor.Editor">, arg1: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
}
type Optional_com_intellij_codeInsight_completion_TemplateParameterTraversalPolicy = Record<never, never>;

interface Required_com_intellij_testIntegration_TestCreator {
  readonly createTest: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.editor.Editor">, arg2: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<void>;
  readonly isAvailable: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.editor.Editor">, arg2: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_testIntegration_TestCreator {
  readonly isDumbAware?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_openapi_roots_TestSourcesFilter {
  readonly isTestSource: (arg0: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg1: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}
type Optional_com_intellij_openapi_roots_TestSourcesFilter = Record<never, never>;

interface Required_com_intellij_openapi_wm_impl_TitleInfoProvider {
  readonly addUpdateListener: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.Disposable">, arg2: Handle<"kotlin.jvm.functions.Function1">) => MaybePromise<void>;
  readonly getBorderlessPrefix: string | (() => MaybePromise<string>);
  readonly getBorderlessSuffix: string | (() => MaybePromise<string>);
  readonly getValue: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<string>;
  readonly isActive: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}
type Optional_com_intellij_openapi_wm_impl_TitleInfoProvider = Record<never, never>;

interface Required_com_intellij_psi_impl_cache_impl_todo_TodoIndexers_ExtraPlaceChecker {
  readonly accept: (arg0: Handle<"com.intellij.openapi.project.Project"> | null, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
}
type Optional_com_intellij_psi_impl_cache_impl_todo_TodoIndexers_ExtraPlaceChecker = Record<never, never>;

interface Required_com_intellij_ide_startup_importSettings_transfer_ExternalProjectImportChecker {
  readonly shouldImportProject: (arg0: Handle<"java.nio.file.Path">) => MaybePromise<boolean | null | undefined>;
}
type Optional_com_intellij_ide_startup_importSettings_transfer_ExternalProjectImportChecker = Record<never, never>;

interface Required_com_intellij_troubleshooting_TroubleInfoCollector {
  readonly collectInfo: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<string>;
}
type Optional_com_intellij_troubleshooting_TroubleInfoCollector = Record<never, never>;

interface Required_com_intellij_codeInsight_editorActions_TypingActionsExtension {
  readonly isSuitableContext: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_codeInsight_editorActions_TypingActionsExtension {
  readonly endCopy?: (project: Handle<"com.intellij.openapi.project.Project">, editor: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<void>;
  readonly endPaste?: (project: Handle<"com.intellij.openapi.project.Project">, editor: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<void>;
  readonly format?: (project: Handle<"com.intellij.openapi.project.Project">, editor: Handle<"com.intellij.openapi.editor.Editor">, howtoReformat: number, startOffset: number, endOffset: number, anchorColumn: number, indentationBeforeReformat: boolean, formatInjected: boolean) => MaybePromise<void>;
  readonly startCopy?: (project: Handle<"com.intellij.openapi.project.Project">, editor: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<void>;
  readonly startPaste?: (project: Handle<"com.intellij.openapi.project.Project">, editor: Handle<"com.intellij.openapi.editor.Editor">) => MaybePromise<void>;
}

interface Required_com_intellij_openapi_actionSystem_UiDataRule {
  readonly uiDataSnapshot: (arg0: Handle<"com.intellij.openapi.actionSystem.DataSink">, arg1: Handle<"com.intellij.openapi.actionSystem.DataSnapshot">) => MaybePromise<void>;
}
type Optional_com_intellij_openapi_actionSystem_UiDataRule = Record<never, never>;

interface Required_com_intellij_openapi_vcs_checkin_UnresolvedMergeCheckProvider {
  readonly checkUnresolvedConflicts: (arg0: Handle<"com.intellij.openapi.vcs.CheckinProjectPanel">, arg1: Handle<"com.intellij.openapi.vcs.changes.CommitContext">, arg2: Handle<"com.intellij.openapi.vcs.checkin.CommitInfo">) => MaybePromise<string | null | undefined>;
}
type Optional_com_intellij_openapi_vcs_checkin_UnresolvedMergeCheckProvider = Record<never, never>;

interface Required_com_intellij_psi_impl_file_UpdateAddedFileProcessor {
  readonly canProcessElement: (arg0: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
  readonly update: (arg0: Handle<"com.intellij.psi.PsiFile">, arg1: Handle<"com.intellij.psi.PsiFile"> | null) => MaybePromise<void>;
}
interface Optional_com_intellij_psi_impl_file_UpdateAddedFileProcessor {
  readonly mustKeepReferences?: (element: Handle<"com.intellij.psi.PsiFile">, originalElement: Handle<"com.intellij.psi.PsiFile"> | null) => MaybePromise<boolean>;
}

interface Required_com_intellij_openapi_updateSettings_impl_UpdateSettingsProvider {
  readonly getPluginRepositories: readonly string[] | (() => MaybePromise<readonly string[]>);
}
type Optional_com_intellij_openapi_updateSettings_impl_UpdateSettingsProvider = Record<never, never>;

interface Required_com_intellij_openapi_updateSettings_impl_UpdateSettingsUIProvider {
  readonly init: (arg0: Handle<"com.intellij.ui.dsl.builder.Panel">) => MaybePromise<void>;
}
type Optional_com_intellij_openapi_updateSettings_impl_UpdateSettingsUIProvider = Record<never, never>;

type Required_com_intellij_usages_rules_UsageFilteringRuleProvider = Record<never, never>;
type Optional_com_intellij_usages_rules_UsageFilteringRuleProvider = Record<never, never>;

type Required_com_intellij_usages_rules_UsageGroupingRuleProvider = Record<never, never>;
type Optional_com_intellij_usages_rules_UsageGroupingRuleProvider = Record<never, never>;

type Required_com_intellij_usages_UsageTargetProvider = Record<never, never>;
interface Optional_com_intellij_usages_UsageTargetProvider {
  readonly isDumbAware?: boolean | (() => MaybePromise<boolean>);
}

type Required_com_intellij_usages_impl_UsageViewElementsListener = Record<never, never>;
interface Optional_com_intellij_usages_impl_UsageViewElementsListener {
  readonly beforeUsageAdded?: (view: Handle<"com.intellij.usages.UsageView">, usage: Handle<"com.intellij.usages.Usage">) => MaybePromise<void>;
  readonly isExcludedByDefault?: (view: Handle<"com.intellij.usages.UsageView">, usage: Handle<"com.intellij.usages.Usage">) => MaybePromise<boolean>;
  readonly skipUsage?: (view: Handle<"com.intellij.usages.UsageView">, usage: Handle<"com.intellij.usages.Usage">) => MaybePromise<boolean>;
}

type Required_com_intellij_openapi_vfs_encoding_Utf8BomOptionProvider = Record<never, never>;
interface Optional_com_intellij_openapi_vfs_encoding_Utf8BomOptionProvider {
  readonly getBOMDecisionForNewUtf8File?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<string>;
  readonly shouldAddBOMForNewUtf8File?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
}

interface Required_com_intellij_openapi_vcs_changes_ChangeListChangeAssigner {
  readonly beforeChangesProcessing: (arg0: Handle<"com.intellij.openapi.vcs.changes.VcsDirtyScope"> | null) => MaybePromise<void>;
  readonly getChangeListIdFor: (arg0: Handle<"com.intellij.openapi.vcs.changes.Change">, arg1: Handle<"com.intellij.openapi.vcs.changes.ChangeListManagerGate">) => MaybePromise<string | null | undefined>;
  readonly markChangesProcessed: (arg0: Handle<"com.intellij.openapi.vcs.changes.VcsDirtyScope"> | null) => MaybePromise<void>;
}
type Optional_com_intellij_openapi_vcs_changes_ChangeListChangeAssigner = Record<never, never>;

interface Required_com_intellij_openapi_vcs_changes_ChangeListDecorator {
  readonly decorateChangeList: (arg0: Handle<"com.intellij.openapi.vcs.changes.LocalChangeList">, arg1: Handle<"com.intellij.ui.ColoredTreeCellRenderer">, arg2: boolean, arg3: boolean, arg4: boolean) => MaybePromise<void>;
}
type Optional_com_intellij_openapi_vcs_changes_ChangeListDecorator = Record<never, never>;

type Required_com_intellij_openapi_vcs_changes_ChangesViewModifier = Record<never, never>;
interface Optional_com_intellij_openapi_vcs_changes_ChangesViewModifier {
  readonly modifyTreeModelBuilder?: (builder: Handle<"com.intellij.openapi.vcs.changes.ui.ChangesViewModelBuilder">) => MaybePromise<void>;
}

interface Required_com_intellij_openapi_vcs_changes_CommitExecutor {
  readonly getActionText: string | (() => MaybePromise<string>);
}
interface Optional_com_intellij_openapi_vcs_changes_CommitExecutor {
  readonly areChangesRequired?: boolean | (() => MaybePromise<boolean>);
  readonly getId?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly requiresSyncCommitChecks?: boolean | (() => MaybePromise<boolean>);
  readonly supportsPartialCommit?: boolean | (() => MaybePromise<boolean>);
  readonly useDefaultAction?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_openapi_vcs_VcsCheckoutProcessor {
  readonly checkout: (arg0: TaggedMap<string, string>, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg2: string) => MaybePromise<boolean>;
  readonly getId: string | (() => MaybePromise<string>);
}
type Optional_com_intellij_openapi_vcs_VcsCheckoutProcessor = Record<never, never>;

interface Required_com_intellij_codeInsight_hints_VcsCodeVisionLanguageContext {
  readonly handleClick: (arg0: Handle<"java.awt.event.MouseEvent">, arg1: Handle<"com.intellij.openapi.editor.Editor">, arg2: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<void>;
  readonly isAccepted: (arg0: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_codeInsight_hints_VcsCodeVisionLanguageContext {
  readonly isCustomFileAccepted?: (file: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
}

type Required_com_intellij_vcs_commit_message_BaseCommitMessageInspection = Record<never, never>;
interface Optional_com_intellij_vcs_commit_message_BaseCommitMessageInspection {
  readonly canReformat?: (project: Handle<"com.intellij.openapi.project.Project">, document: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<boolean>;
  readonly createOptions?: (arg0: Handle<"com.intellij.ui.dsl.builder.Panel">, project: Handle<"com.intellij.openapi.project.Project">, disposable: Handle<"com.intellij.openapi.Disposable">) => MaybePromise<boolean>;
  readonly getGroupDisplayName?: string | (() => MaybePromise<string>);
  readonly getStaticDescription?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly hasProblems?: (project: Handle<"com.intellij.openapi.project.Project">, document: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<boolean>;
  readonly isSuppressedFor?: (element: Handle<"com.intellij.psi.PsiElement">) => MaybePromise<boolean>;
  readonly reformat?: (project: Handle<"com.intellij.openapi.project.Project">, document: Handle<"com.intellij.openapi.editor.Document">) => MaybePromise<void>;
  readonly getAlternativeID?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getID?: string | (() => MaybePromise<string>);
  readonly inspectionFinished?: (session: Handle<"com.intellij.codeInspection.LocalInspectionToolSession">, problemsHolder: Handle<"com.intellij.codeInspection.ProblemsHolder">) => MaybePromise<void>;
  readonly inspectionStarted?: (session: Handle<"com.intellij.codeInspection.LocalInspectionToolSession">, isOnTheFly: boolean) => MaybePromise<void>;
  readonly isAvailableForFile?: (file: Handle<"com.intellij.psi.PsiFile">) => MaybePromise<boolean>;
  readonly runForWholeFile?: boolean | (() => MaybePromise<boolean>);
  readonly cleanup?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
  readonly getDescriptionFileName?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getDisplayName?: string | (() => MaybePromise<string>);
  readonly getEditorAttributesKey?: string | (() => MaybePromise<string>);
  readonly getGroupKey?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getGroupPath?: readonly string[] | (() => MaybePromise<readonly string[]>);
  readonly getLanguage?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getMainToolId?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly getShortName?: string | (() => MaybePromise<string>);
  readonly initialize?: (context: Handle<"com.intellij.codeInspection.GlobalInspectionContext">) => MaybePromise<void>;
  readonly isEnabledByDefault?: boolean | (() => MaybePromise<boolean>);
  readonly isInitialized?: boolean | (() => MaybePromise<boolean>);
  readonly loadDescription?: string | null | undefined | (() => MaybePromise<string | null | undefined>);
  readonly readSettings?: (node: Handle<"org.jdom.Element">) => MaybePromise<void>;
  readonly setNameProvider?: (nameProvider: Handle<"com.intellij.codeInspection.InspectionProfileEntry$DefaultNameProvider">) => MaybePromise<void>;
  readonly showDefaultConfigurationOptions?: boolean | (() => MaybePromise<boolean>);
  readonly writeSettings?: (node: Handle<"org.jdom.Element">) => MaybePromise<void>;
  readonly isDumbAware?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_openapi_vcs_changes_ui_CommitMessageProvider {
  readonly getCommitMessage: (arg0: Handle<"com.intellij.openapi.vcs.changes.LocalChangeList">, arg1: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<string | null | undefined>;
}
type Optional_com_intellij_openapi_vcs_changes_ui_CommitMessageProvider = Record<never, never>;

interface Required_com_intellij_openapi_vcs_VcsEnvCustomizer {
  readonly customizeCommandAndEnvironment: (arg0: Handle<"com.intellij.openapi.project.Project"> | null, arg1: TaggedMap<string, string>, arg2: Handle<"com.intellij.openapi.vcs.VcsEnvCustomizer$VcsExecutableContext">) => MaybePromise<void>;
}
type Optional_com_intellij_openapi_vcs_VcsEnvCustomizer = Record<never, never>;

type Required_com_intellij_openapi_vcs_VcsFileListenerIgnoredFilesProvider = Record<never, never>;
interface Optional_com_intellij_openapi_vcs_VcsFileListenerIgnoredFilesProvider {
  readonly isAdditionIgnored?: (project: Handle<"com.intellij.openapi.project.Project">, filePath: Handle<"com.intellij.openapi.vcs.FilePath">) => MaybePromise<boolean>;
  readonly isDeletionIgnored?: (project: Handle<"com.intellij.openapi.project.Project">, filePath: Handle<"com.intellij.openapi.vcs.FilePath">) => MaybePromise<boolean>;
}

interface Required_com_intellij_openapi_vcs_changes_shelf_ShelveSilentlyTitleProvider {
  readonly getTitle: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: readonly Handle<"com.intellij.openapi.vcs.changes.Change">[]) => MaybePromise<string>;
}
type Optional_com_intellij_openapi_vcs_changes_shelf_ShelveSilentlyTitleProvider = Record<never, never>;

interface Required_com_intellij_openapi_vcs_checkout_VcsAwareCheckoutListener {
  readonly processCheckedOutDirectory: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"java.nio.file.Path">, arg2: Handle<"com.intellij.openapi.vcs.VcsKey">) => MaybePromise<boolean>;
}
type Optional_com_intellij_openapi_vcs_checkout_VcsAwareCheckoutListener = Record<never, never>;

interface Required_com_intellij_openapi_vcs_changes_ChangesViewRefresher {
  readonly refresh: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
}
type Optional_com_intellij_openapi_vcs_changes_ChangesViewRefresher = Record<never, never>;

type Required_com_intellij_openapi_vcs_actions_VcsQuickListContentProvider = Record<never, never>;
interface Optional_com_intellij_openapi_vcs_actions_VcsQuickListContentProvider {
  readonly replaceVcsActionsFor?: (activeVcs: Handle<"com.intellij.openapi.vcs.AbstractVcs">, dataContext: Handle<"com.intellij.openapi.actionSystem.DataContext">) => MaybePromise<boolean>;
}

interface Required_com_intellij_openapi_vfs_LocalFileOperationsHandler {
  readonly createDirectory: (arg0: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg1: string) => MaybePromise<boolean>;
  readonly createFile: (arg0: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg1: string) => MaybePromise<boolean>;
  readonly delete: (arg0: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
  readonly move: (arg0: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
  readonly rename: (arg0: Handle<"com.intellij.openapi.vfs.VirtualFile">, arg1: string) => MaybePromise<boolean>;
}
interface Optional_com_intellij_openapi_vfs_LocalFileOperationsHandler {
  readonly afterDone?: (invoker: Handle<"com.intellij.util.ThrowableConsumer">) => MaybePromise<void>;
  readonly completed?: () => MaybePromise<void>;
  readonly copyFile?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile">, toDir: Handle<"com.intellij.openapi.vfs.VirtualFile">, copyName: string) => MaybePromise<boolean>;
}

type Required_com_intellij_openapi_vfs_VirtualFileManagerListener = Record<never, never>;
interface Optional_com_intellij_openapi_vfs_VirtualFileManagerListener {
  readonly afterRefreshFinish?: (asynchronous: boolean) => MaybePromise<void>;
  readonly beforeRefreshStart?: (asynchronous: boolean) => MaybePromise<void>;
}

interface Required_com_intellij_openapi_vfs_VirtualFilePreCloseCheck {
  readonly canCloseFile: (arg0: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_openapi_vfs_VirtualFilePreCloseCheck {
  readonly canCloseFiles?: (files: readonly Handle<"com.intellij.openapi.vfs.VirtualFile">[]) => MaybePromise<boolean>;
}

interface Required_com_intellij_ide_actions_VirtualFileQualifiedNameProvider {
  readonly getQualifiedName: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<string | null | undefined>;
}
type Optional_com_intellij_ide_actions_VirtualFileQualifiedNameProvider = Record<never, never>;

interface Required_com_intellij_ide_warmup_WarmupConfigurator {
  readonly getConfiguratorPresentableName: string | (() => MaybePromise<string>);
  readonly runWarmup: (arg0: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_ide_warmup_WarmupConfigurator {
  readonly prepareEnvironment?: (projectPath: Handle<"java.nio.file.Path">) => MaybePromise<void>;
}

type Required_com_intellij_ide_browsers_WebBrowserUrlProvider = Record<never, never>;
interface Optional_com_intellij_ide_browsers_WebBrowserUrlProvider {
  readonly canHandleElement?: (request: Handle<"com.intellij.ide.browsers.OpenInBrowserRequest">) => MaybePromise<boolean>;
  readonly isDumbAware?: boolean | (() => MaybePromise<boolean>);
}

interface Required_com_intellij_openapi_help_WebHelpProvider {
  readonly getHelpPageUrl: (arg0: string) => MaybePromise<string | null | undefined>;
}
interface Optional_com_intellij_openapi_help_WebHelpProvider {
  readonly getHelpTopicPrefix?: string | (() => MaybePromise<string>);
}

interface Required_com_intellij_openapi_wm_impl_welcomeScreen_ProjectDetector {
  readonly detectProjects: (arg0: Handle<"java.util.function.Consumer">) => MaybePromise<void>;
}
interface Optional_com_intellij_openapi_wm_impl_welcomeScreen_ProjectDetector {
  readonly logRecentProjectOpened?: (projectGroup: Handle<"com.intellij.ide.ProjectGroup"> | null) => MaybePromise<void>;
}

type Required_com_intellij_openapi_wm_WelcomeScreenCustomization = Record<never, never>;
type Optional_com_intellij_openapi_wm_WelcomeScreenCustomization = Record<never, never>;

type Required_com_intellij_openapi_wm_WelcomeTabFactory = Record<never, never>;
interface Optional_com_intellij_openapi_wm_WelcomeTabFactory {
  readonly isApplicable?: boolean | (() => MaybePromise<boolean>);
}

type Required_com_intellij_openapi_editor_actions_WordBoundaryFilter = Record<never, never>;
interface Optional_com_intellij_openapi_editor_actions_WordBoundaryFilter {
  readonly isWordBoundary?: (previousTokenType: Handle<"com.intellij.psi.tree.IElementType">, tokenType: Handle<"com.intellij.psi.tree.IElementType">) => MaybePromise<boolean>;
}

interface Required_com_intellij_platform_workspace_jps_serialization_CustomImlComponentNameContributor {
  readonly getComponentName: string | (() => MaybePromise<string>);
}
type Optional_com_intellij_platform_workspace_jps_serialization_CustomImlComponentNameContributor = Record<never, never>;

interface Required_com_intellij_workspaceModel_ide_OptionalExclusionContributor {
  readonly canCancelExclusion: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
  readonly requestExclusion: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
  readonly requestExclusionCancellation: (arg0: Handle<"com.intellij.openapi.project.Project">, arg1: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
}
type Optional_com_intellij_workspaceModel_ide_OptionalExclusionContributor = Record<never, never>;

type Required_com_intellij_openapi_vfs_WritingAccessProvider = Record<never, never>;
interface Optional_com_intellij_openapi_vfs_WritingAccessProvider {
  readonly getReadOnlyMessage?: string | (() => MaybePromise<string>);
  readonly isPotentiallyWritable?: (file: Handle<"com.intellij.openapi.vfs.VirtualFile">) => MaybePromise<boolean>;
}

type Required_com_intellij_xdebugger_impl_ui_attach_dialog_extensions_XAttachHostSettingsProvider = Record<never, never>;
interface Optional_com_intellij_xdebugger_impl_ui_attach_dialog_extensions_XAttachHostSettingsProvider {
  readonly addSettingsChangedListener?: (project: Handle<"com.intellij.openapi.project.Project">, disposable: Handle<"com.intellij.openapi.Disposable">, runnable: Handle<"java.lang.Runnable">) => MaybePromise<void>;
  readonly openAndCreateTemplate?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
  readonly openHostsSettings?: (project: Handle<"com.intellij.openapi.project.Project">) => MaybePromise<void>;
}

interface Required_com_intellij_xdebugger_XBreakpointBehaviorPolicy {
  readonly chooseBreakpointErrorAction: (arg0: Handle<"com.intellij.xdebugger.XDebugSession">, arg1: Handle<"com.intellij.xdebugger.breakpoints.XBreakpoint">, arg2: Handle<"com.intellij.xdebugger.BreakpointErrorData">) => MaybePromise<string>;
}
type Optional_com_intellij_xdebugger_XBreakpointBehaviorPolicy = Record<never, never>;

type Required_com_intellij_xdebugger_settings_DebuggerConfigurableProvider = Record<never, never>;
interface Optional_com_intellij_xdebugger_settings_DebuggerConfigurableProvider {
  readonly generalApplied?: (category: EnumValue<"com.intellij.xdebugger.settings.DebuggerSettingsCategory">) => MaybePromise<void>;
  readonly isTargetedToProduct?: (configurable: Handle<"com.intellij.openapi.options.Configurable">) => MaybePromise<boolean>;
}

interface Required_com_intellij_xdebugger_impl_ui_attach_dialog_extensions_XAttachDialogItemPresentationProvider {
  readonly getPriority: number | (() => MaybePromise<number>);
  readonly isApplicableFor: (arg0: Handle<"com.intellij.xdebugger.impl.ui.attach.dialog.AttachDialogProcessItem">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_xdebugger_impl_ui_attach_dialog_extensions_XAttachDialogItemPresentationProvider {
  readonly getIndexedString?: (item: Handle<"com.intellij.xdebugger.impl.ui.attach.dialog.AttachDialogProcessItem">) => MaybePromise<string>;
  readonly getProcessCommandLineText?: (item: Handle<"com.intellij.xdebugger.impl.ui.attach.dialog.AttachDialogProcessItem">) => MaybePromise<string>;
  readonly getProcessExecutableText?: (item: Handle<"com.intellij.xdebugger.impl.ui.attach.dialog.AttachDialogProcessItem">) => MaybePromise<string>;
}

interface Required_com_intellij_xdebugger_impl_ui_attach_dialog_extensions_XAttachDialogPresentationProvider {
  readonly getCustomHostTypeDisplayText: (arg0: Handle<"com.intellij.xdebugger.impl.ui.attach.dialog.AttachDialogHostType">) => MaybePromise<string | null | undefined>;
  readonly getPriority: number | (() => MaybePromise<number>);
}
type Optional_com_intellij_xdebugger_impl_ui_attach_dialog_extensions_XAttachDialogPresentationProvider = Record<never, never>;

interface Required_com_intellij_xdebugger_breakpoints_InlineBreakpointsDisabler {
  readonly areInlineBreakpointsDisabled: (arg0: Handle<"com.intellij.openapi.vfs.VirtualFile"> | null) => MaybePromise<boolean>;
}
type Optional_com_intellij_xdebugger_breakpoints_InlineBreakpointsDisabler = Record<never, never>;

interface Required_com_intellij_xdebugger_impl_inline_InlineValuePopupProvider {
  readonly accepts: (arg0: Handle<"com.intellij.xdebugger.impl.ui.tree.nodes.XValueNodeImpl">) => MaybePromise<boolean>;
}
interface Optional_com_intellij_xdebugger_impl_inline_InlineValuePopupProvider {
  readonly showPopup?: (xValueNode: Handle<"com.intellij.xdebugger.impl.ui.tree.nodes.XValueNodeImpl">, session: Handle<"com.intellij.platform.debugger.impl.shared.proxy.XDebugSessionProxy">, position: Handle<"com.intellij.xdebugger.XSourcePosition">, treeCreator: Handle<"com.intellij.xdebugger.impl.evaluate.quick.XDebuggerTreeCreator">, editor: Handle<"com.intellij.openapi.editor.Editor">, point: Handle<"java.awt.Point">, hideRunnable: Handle<"java.lang.Runnable"> | null) => MaybePromise<void>;
}

/** Every extension point `defineExtension` accepts, with the methods and attributes an extension of it has. */
export interface ExtensionPoints {
  "com.intellij.aboutPopupDescriptionProvider": ExtensionPoint<Required_com_intellij_ide_AboutPopupDescriptionProvider, Optional_com_intellij_ide_AboutPopupDescriptionProvider, Record<never, never>>;
  "com.intellij.actionOnSave": ExtensionPoint<Required_com_intellij_ide_actionsOnSave_impl_ActionsOnSaveFileDocumentManagerListener_ActionOnSave, Optional_com_intellij_ide_actionsOnSave_impl_ActionsOnSaveFileDocumentManagerListener_ActionOnSave, Record<never, never>>;
  "com.intellij.actionPromoter": ExtensionPoint<Required_com_intellij_openapi_actionSystem_ActionPromoter, Optional_com_intellij_openapi_actionSystem_ActionPromoter, Record<never, never>>;
  "com.intellij.activityTracker": ExtensionPoint<Required_com_intellij_platform_backend_observation_ActivityTracker, Optional_com_intellij_platform_backend_observation_ActivityTracker, Record<never, never>>;
  "com.intellij.additionalLibraryRootsProvider": ExtensionPoint<Required_com_intellij_openapi_roots_AdditionalLibraryRootsProvider, Optional_com_intellij_openapi_roots_AdditionalLibraryRootsProvider, Record<never, never>>;
  "com.intellij.appStarter": ExtensionPoint<Required_com_intellij_openapi_application_ApplicationStarter, Optional_com_intellij_openapi_application_ApplicationStarter, { readonly bundle?: string; readonly internal?: boolean; readonly key?: string }>;
  "com.intellij.backgroundPostStartupActivity": ExtensionPoint<Required_com_intellij_openapi_startup_ProjectActivity, Optional_com_intellij_openapi_startup_ProjectActivity, Record<never, never>>;
  "com.intellij.bidiRegionsSeparator": ExtensionPoint<Required_com_intellij_openapi_editor_bidi_BidiRegionsSeparator, Optional_com_intellij_openapi_editor_bidi_BidiRegionsSeparator, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.bundledQuickListsProvider": ExtensionPoint<Required_com_intellij_openapi_actionSystem_impl_BundledQuickListsProvider, Optional_com_intellij_openapi_actionSystem_impl_BundledQuickListsProvider, Record<never, never>>;
  "com.intellij.cachesInvalidator": ExtensionPoint<Required_com_intellij_ide_caches_CachesInvalidator, Optional_com_intellij_ide_caches_CachesInvalidator, Record<never, never>>;
  "com.intellij.checkinHandlerFactory": ExtensionPoint<Required_com_intellij_openapi_vcs_checkin_CheckinHandlerFactory, Optional_com_intellij_openapi_vcs_checkin_CheckinHandlerFactory, Record<never, never>>;
  "com.intellij.checkoutCompletedListener": ExtensionPoint<Required_com_intellij_openapi_vcs_checkout_CheckoutListener, Optional_com_intellij_openapi_vcs_checkout_CheckoutListener, Record<never, never>>;
  "com.intellij.checkoutListener": ExtensionPoint<Required_com_intellij_openapi_vcs_checkout_CheckoutListener, Optional_com_intellij_openapi_vcs_checkout_CheckoutListener, Record<never, never>>;
  "com.intellij.checkoutProvider": ExtensionPoint<Required_com_intellij_openapi_vcs_CheckoutProvider, Optional_com_intellij_openapi_vcs_CheckoutProvider, Record<never, never>>;
  "com.intellij.clonePathProvider": ExtensionPoint<Required_com_intellij_dvcs_repo_ClonePathProvider, Optional_com_intellij_dvcs_repo_ClonePathProvider, Record<never, never>>;
  "com.intellij.codeInsight.codeVision.settings.defaults": ExtensionPoint<Required_com_intellij_codeInsight_codeVision_settings_CodeVisionSettingsDefaults, Optional_com_intellij_codeInsight_codeVision_settings_CodeVisionSettingsDefaults, Record<never, never>>;
  "com.intellij.codeInsight.completion.command.factory": ExtensionPoint<Required_com_intellij_codeInsight_completion_command_CommandCompletionFactory, Optional_com_intellij_codeInsight_completion_command_CommandCompletionFactory, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.codeInsight.completion.command.suffixProvider": ExtensionPoint<Required_com_intellij_codeInsight_completion_command_CommandCompletionSuffixProvider, Optional_com_intellij_codeInsight_completion_command_CommandCompletionSuffixProvider, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.codeInsight.completion.intention.offset.provider": ExtensionPoint<Required_com_intellij_codeInsight_completion_command_commands_IntentionCommandOffsetProvider, Optional_com_intellij_codeInsight_completion_command_commands_IntentionCommandOffsetProvider, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.codeInsight.completion.intention.skipper": ExtensionPoint<Required_com_intellij_codeInsight_completion_command_commands_IntentionCommandSkipper, Optional_com_intellij_codeInsight_completion_command_commands_IntentionCommandSkipper, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.codeInsight.delegateMethods": ExtensionPoint<Required_com_intellij_lang_LanguageCodeInsightActionHandler, Optional_com_intellij_lang_LanguageCodeInsightActionHandler, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.codeInsight.fillParagraph": ExtensionPoint<Required_com_intellij_codeInsight_editorActions_fillParagraph_ParagraphFillHandler, Optional_com_intellij_codeInsight_editorActions_fillParagraph_ParagraphFillHandler, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.codeInsight.folding.collapseBlockHandler": ExtensionPoint<Required_com_intellij_codeInsight_folding_CollapseBlockHandler, Optional_com_intellij_codeInsight_folding_CollapseBlockHandler, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.codeInsight.gotoSuper": ExtensionPoint<Required_com_intellij_codeInsight_CodeInsightActionHandler, Optional_com_intellij_codeInsight_CodeInsightActionHandler, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.codeInsight.implementMethod": ExtensionPoint<Required_com_intellij_lang_LanguageCodeInsightActionHandler, Optional_com_intellij_lang_LanguageCodeInsightActionHandler, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.codeInsight.inlayActionHandler": ExtensionPoint<Required_com_intellij_codeInsight_hints_declarative_InlayActionHandler, Optional_com_intellij_codeInsight_hints_declarative_InlayActionHandler, { readonly handlerId: string }>;
  "com.intellij.codeInsight.inlayHintsSwitch": ExtensionPoint<Required_com_intellij_codeInsight_hints_InlayHintsSwitch, Optional_com_intellij_codeInsight_hints_InlayHintsSwitch, Record<never, never>>;
  "com.intellij.codeInsight.inlayProviderFactory": ExtensionPoint<Required_com_intellij_codeInsight_hints_InlayHintsProviderFactory, Optional_com_intellij_codeInsight_hints_InlayHintsProviderFactory, Record<never, never>>;
  "com.intellij.codeInsight.linkHandler": ExtensionPoint<Required_com_intellij_codeInsight_highlighting_TooltipLinkHandler, Optional_com_intellij_codeInsight_highlighting_TooltipLinkHandler, { readonly prefix?: string }>;
  "com.intellij.codeInsight.overrideMethod": ExtensionPoint<Required_com_intellij_lang_LanguageCodeInsightActionHandler, Optional_com_intellij_lang_LanguageCodeInsightActionHandler, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.codeInsight.parameterNameHintsSuppressor": ExtensionPoint<Required_com_intellij_codeInsight_hints_ParameterNameHintsSuppressor, Optional_com_intellij_codeInsight_hints_ParameterNameHintsSuppressor, Record<never, never>>;
  "com.intellij.codeInsight.wordCompletionFilter": ExtensionPoint<Required_com_intellij_lang_WordCompletionElementFilter, Optional_com_intellij_lang_WordCompletionElementFilter, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.codeStyleSettingsProvider": ExtensionPoint<Required_com_intellij_psi_codeStyle_CodeStyleSettingsProvider, Optional_com_intellij_psi_codeStyle_CodeStyleSettingsProvider, Record<never, never>>;
  "com.intellij.codeUsageScopeOptimizer": ExtensionPoint<Required_com_intellij_psi_search_ScopeOptimizer, Optional_com_intellij_psi_search_ScopeOptimizer, Record<never, never>>;
  "com.intellij.colorAndFontOptionsImportHandler": ExtensionPoint<Required_com_intellij_application_options_colors_ImportHandler, Optional_com_intellij_application_options_colors_ImportHandler, Record<never, never>>;
  "com.intellij.commandLineEnvCustomizer": ExtensionPoint<Required_com_intellij_execution_process_CommandLineEnvCustomizer, Optional_com_intellij_execution_process_CommandLineEnvCustomizer, Record<never, never>>;
  "com.intellij.commandLineInspectionProjectConfigurator": ExtensionPoint<Required_com_intellij_ide_CommandLineInspectionProjectConfigurator, Optional_com_intellij_ide_CommandLineInspectionProjectConfigurator, Record<never, never>>;
  "com.intellij.commentCompleteHandler": ExtensionPoint<Required_com_intellij_codeInsight_editorActions_CommentCompleteHandler, Optional_com_intellij_codeInsight_editorActions_CommentCompleteHandler, Record<never, never>>;
  "com.intellij.commentTokenSetProvider": ExtensionPoint<Required_com_intellij_psi_impl_cache_CommentTokenSetProvider, Optional_com_intellij_psi_impl_cache_CommentTokenSetProvider, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.commitNodeUiRenderExtension": ExtensionPoint<Required_com_intellij_dvcs_push_ui_CommitNodeUiRenderExtension, Optional_com_intellij_dvcs_push_ui_CommitNodeUiRenderExtension, Record<never, never>>;
  "com.intellij.completion.preselectionBehaviourProvider": ExtensionPoint<Required_com_intellij_codeInsight_completion_CompletionPreselectionBehaviourProvider, Optional_com_intellij_codeInsight_completion_CompletionPreselectionBehaviourProvider, Record<never, never>>;
  "com.intellij.completion.skip": ExtensionPoint<Required_com_intellij_codeInsight_completion_CompletionPreselectSkipper, Optional_com_intellij_codeInsight_completion_CompletionPreselectSkipper, Record<never, never>>;
  "com.intellij.concatenationAwareInjector": ExtensionPoint<Required_com_intellij_lang_injection_ConcatenationAwareInjector, Optional_com_intellij_lang_injection_ConcatenationAwareInjector, Record<never, never>>;
  "com.intellij.config.codeVisionGroupSettingProvider": ExtensionPoint<Required_com_intellij_codeInsight_codeVision_settings_CodeVisionGroupSettingProvider, Optional_com_intellij_codeInsight_codeVision_settings_CodeVisionGroupSettingProvider, Record<never, never>>;
  "com.intellij.configFolderChangedListener": ExtensionPoint<Required_com_intellij_openapi_project_impl_shared_ConfigFolderChangedListener, Optional_com_intellij_openapi_project_impl_shared_ConfigFolderChangedListener, Record<never, never>>;
  "com.intellij.console.folding": ExtensionPoint<Required_com_intellij_execution_ConsoleFolding, Optional_com_intellij_execution_ConsoleFolding, Record<never, never>>;
  "com.intellij.consoleActionsPostProcessor": ExtensionPoint<Required_com_intellij_execution_actions_ConsoleActionsPostProcessor, Optional_com_intellij_execution_actions_ConsoleActionsPostProcessor, Record<never, never>>;
  "com.intellij.copyPastePreProcessor": ExtensionPoint<Required_com_intellij_codeInsight_editorActions_CopyPastePreProcessor, Optional_com_intellij_codeInsight_editorActions_CopyPastePreProcessor, Record<never, never>>;
  "com.intellij.coverageRunner": ExtensionPoint<Required_com_intellij_coverage_CoverageRunner, Optional_com_intellij_coverage_CoverageRunner, Record<never, never>>;
  "com.intellij.customFileDropHandler": ExtensionPoint<Required_com_intellij_openapi_editor_CustomFileDropHandler, Optional_com_intellij_openapi_editor_CustomFileDropHandler, Record<never, never>>;
  "com.intellij.customFoldingProvider": ExtensionPoint<Required_com_intellij_lang_folding_CustomFoldingProvider, Optional_com_intellij_lang_folding_CustomFoldingProvider, Record<never, never>>;
  "com.intellij.customPasteProvider": ExtensionPoint<Required_com_intellij_ide_PasteProvider, Optional_com_intellij_ide_PasteProvider, Record<never, never>>;
  "com.intellij.customScopesFilter": ExtensionPoint<Required_com_intellij_psi_search_scope_packageSet_CustomScopesFilter, Optional_com_intellij_psi_search_scope_packageSet_CustomScopesFilter, Record<never, never>>;
  "com.intellij.customUsageSearcher": ExtensionPoint<Required_com_intellij_find_findUsages_CustomUsageSearcher, Optional_com_intellij_find_findUsages_CustomUsageSearcher, Record<never, never>>;
  "com.intellij.customizableActionGroupProvider": ExtensionPoint<Required_com_intellij_ide_ui_customization_CustomizableActionGroupProvider, Optional_com_intellij_ide_ui_customization_CustomizableActionGroupProvider, Record<never, never>>;
  "com.intellij.cutElementMarker": ExtensionPoint<Required_com_intellij_openapi_ide_CutElementMarker, Optional_com_intellij_openapi_ide_CutElementMarker, Record<never, never>>;
  "com.intellij.daemon.essentialHighlightingRestarterDisablement": ExtensionPoint<Required_com_intellij_codeInsight_daemon_EssentialHighlightingRestarterDisablement, Optional_com_intellij_codeInsight_daemon_EssentialHighlightingRestarterDisablement, Record<never, never>>;
  "com.intellij.daemon.highlightInfoFilter": ExtensionPoint<Required_com_intellij_codeInsight_daemon_impl_HighlightInfoFilter, Optional_com_intellij_codeInsight_daemon_impl_HighlightInfoFilter, Record<never, never>>;
  "com.intellij.daemon.indentGuidePassFilter": ExtensionPoint<Required_com_intellij_codeInsight_daemon_impl_indentGuide_IndentGuidePassFilter, Optional_com_intellij_codeInsight_daemon_impl_indentGuide_IndentGuidePassFilter, Record<never, never>>;
  "com.intellij.daemon.intentionActionFilter": ExtensionPoint<Required_com_intellij_codeInsight_daemon_impl_IntentionActionFilter, Optional_com_intellij_codeInsight_daemon_impl_IntentionActionFilter, Record<never, never>>;
  "com.intellij.defaultHighlightingSettingProvider": ExtensionPoint<Required_com_intellij_codeInsight_daemon_impl_analysis_DefaultHighlightingSettingProvider, Optional_com_intellij_codeInsight_daemon_impl_analysis_DefaultHighlightingSettingProvider, Record<never, never>>;
  "com.intellij.defaultTemplatePropertiesProvider": ExtensionPoint<Required_com_intellij_ide_fileTemplates_DefaultTemplatePropertiesProvider, Optional_com_intellij_ide_fileTemplates_DefaultTemplatePropertiesProvider, Record<never, never>>;
  "com.intellij.defaultToolWindowLayout": ExtensionPoint<Required_com_intellij_toolWindow_DefaultToolWindowLayoutExtension, Optional_com_intellij_toolWindow_DefaultToolWindowLayoutExtension, Record<never, never>>;
  "com.intellij.definitionsScopedSearch": ExtensionPoint<Required_com_intellij_util_QueryExecutor, Optional_com_intellij_util_QueryExecutor, Record<never, never>>;
  "com.intellij.definitionsSearch": ExtensionPoint<Required_com_intellij_util_QueryExecutor, Optional_com_intellij_util_QueryExecutor, Record<never, never>>;
  "com.intellij.diff.DiffExtension": ExtensionPoint<Required_com_intellij_diff_DiffExtension, Optional_com_intellij_diff_DiffExtension, Record<never, never>>;
  "com.intellij.diff.DiffTool": ExtensionPoint<Required_com_intellij_diff_DiffTool, Optional_com_intellij_diff_DiffTool, Record<never, never>>;
  "com.intellij.diff.actions.ShowDiffAction.ExtensionProvider": ExtensionPoint<Required_com_intellij_openapi_actionSystem_AnActionExtensionProvider, Optional_com_intellij_openapi_actionSystem_AnActionExtensionProvider, Record<never, never>>;
  "com.intellij.diff.actions.ShowStandaloneDiffAction.ExtensionProvider": ExtensionPoint<Required_com_intellij_openapi_actionSystem_AnActionExtensionProvider, Optional_com_intellij_openapi_actionSystem_AnActionExtensionProvider, Record<never, never>>;
  "com.intellij.diff.editor.diffRequestProcessorEditorCustomizer": ExtensionPoint<Required_com_intellij_diff_editor_DiffRequestProcessorEditorCustomizer, Optional_com_intellij_diff_editor_DiffRequestProcessorEditorCustomizer, Record<never, never>>;
  "com.intellij.diff.lang.DiffLangSpecificAdjuster": ExtensionPoint<Required_com_intellij_diff_lang_DiffLangSpecificProvider, Optional_com_intellij_diff_lang_DiffLangSpecificProvider, Record<never, never>>;
  "com.intellij.diff.merge.conflict.semantic.resolver": ExtensionPoint<Required_com_intellij_diff_merge_LangSpecificMergeConflictResolver, Optional_com_intellij_diff_merge_LangSpecificMergeConflictResolver, Record<never, never>>;
  "com.intellij.diff.merge.external.AutomaticExternalMergeTool": ExtensionPoint<Required_com_intellij_diff_merge_external_AutomaticExternalMergeTool, Optional_com_intellij_diff_merge_external_AutomaticExternalMergeTool, Record<never, never>>;
  "com.intellij.directoryIndexExcludePolicy": ExtensionPoint<Required_com_intellij_openapi_roots_impl_DirectoryIndexExcludePolicy, Optional_com_intellij_openapi_roots_impl_DirectoryIndexExcludePolicy, Record<never, never>>;
  "com.intellij.directoryProjectConfigurator": ExtensionPoint<Required_com_intellij_platform_DirectoryProjectConfigurator, Optional_com_intellij_platform_DirectoryProjectConfigurator, Record<never, never>>;
  "com.intellij.directorySearchEngine": ExtensionPoint<Required_com_intellij_find_DirectorySearchEngine, Optional_com_intellij_find_DirectorySearchEngine, Record<never, never>>;
  "com.intellij.documentMerger": ExtensionPoint<Required_com_intellij_formatting_service_DocumentMerger, Optional_com_intellij_formatting_service_DocumentMerger, Record<never, never>>;
  "com.intellij.documentationActionProvider": ExtensionPoint<Required_com_intellij_codeInsight_documentation_DocumentationActionProvider, Optional_com_intellij_codeInsight_documentation_DocumentationActionProvider, Record<never, never>>;
  "com.intellij.documentationCssProvider": ExtensionPoint<Required_com_intellij_codeInsight_documentation_DocumentationCssProvider, Optional_com_intellij_codeInsight_documentation_DocumentationCssProvider, Record<never, never>>;
  "com.intellij.documentationProvider": ExtensionPoint<Required_com_intellij_lang_documentation_DocumentationProvider, Optional_com_intellij_lang_documentation_DocumentationProvider, Record<never, never>>;
  "com.intellij.dynamicActionConfigurationCustomizer": ExtensionPoint<Required_com_intellij_openapi_actionSystem_impl_DynamicActionConfigurationCustomizer, Optional_com_intellij_openapi_actionSystem_impl_DynamicActionConfigurationCustomizer, Record<never, never>>;
  "com.intellij.dynamicContextProvider": ExtensionPoint<Required_com_intellij_openapi_paths_DynamicContextProvider, Optional_com_intellij_openapi_paths_DynamicContextProvider, Record<never, never>>;
  "com.intellij.editor.backspaceModeOverride": ExtensionPoint<Required_com_intellij_codeInsight_editorActions_BackspaceModeOverride, Optional_com_intellij_codeInsight_editorActions_BackspaceModeOverride, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.editorActionHandler": ExtensionPoint<Required_com_intellij_openapi_editor_actionSystem_EditorActionHandler, Optional_com_intellij_openapi_editor_actionSystem_EditorActionHandler, { readonly action: string }>;
  "com.intellij.editorFactoryDocumentListener": ExtensionPoint<Required_com_intellij_openapi_editor_event_DocumentListener, Optional_com_intellij_openapi_editor_event_DocumentListener, Record<never, never>>;
  "com.intellij.editorFactoryListener": ExtensionPoint<Required_com_intellij_openapi_editor_event_EditorFactoryListener, Optional_com_intellij_openapi_editor_event_EditorFactoryListener, Record<never, never>>;
  "com.intellij.editorFactoryMouseListener": ExtensionPoint<Required_com_intellij_openapi_editor_event_EditorMouseListener, Optional_com_intellij_openapi_editor_event_EditorMouseListener, Record<never, never>>;
  "com.intellij.editorFactoryMouseMotionListener": ExtensionPoint<Required_com_intellij_openapi_editor_event_EditorMouseMotionListener, Optional_com_intellij_openapi_editor_event_EditorMouseMotionListener, Record<never, never>>;
  "com.intellij.editorNavigation": ExtensionPoint<Required_com_intellij_openapi_editor_EditorNavigationDelegate, Optional_com_intellij_openapi_editor_EditorNavigationDelegate, Record<never, never>>;
  "com.intellij.editorTabTitleProvider": ExtensionPoint<Required_com_intellij_openapi_fileEditor_impl_EditorTabTitleProvider, Optional_com_intellij_openapi_fileEditor_impl_EditorTabTitleProvider, Record<never, never>>;
  "com.intellij.elementDescriptionProvider": ExtensionPoint<Required_com_intellij_psi_ElementDescriptionProvider, Optional_com_intellij_psi_ElementDescriptionProvider, Record<never, never>>;
  "com.intellij.elementLookupRenderer": ExtensionPoint<Required_com_intellij_codeInsight_lookup_impl_ElementLookupRenderer, Optional_com_intellij_codeInsight_lookup_impl_ElementLookupRenderer, Record<never, never>>;
  "com.intellij.elementPreviewProvider": ExtensionPoint<Required_com_intellij_codeInsight_preview_ElementPreviewProvider, Optional_com_intellij_codeInsight_preview_ElementPreviewProvider, Record<never, never>>;
  "com.intellij.enterBetweenBracesDelegate": ExtensionPoint<Required_com_intellij_codeInsight_editorActions_enter_EnterBetweenBracesDelegate, Optional_com_intellij_codeInsight_editorActions_enter_EnterBetweenBracesDelegate, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.errorHandler": ExtensionPoint<Required_com_intellij_openapi_diagnostic_ErrorReportSubmitter, Optional_com_intellij_openapi_diagnostic_ErrorReportSubmitter, Record<never, never>>;
  "com.intellij.errorQuickFixProvider": ExtensionPoint<Required_com_intellij_codeInsight_daemon_impl_analysis_ErrorQuickFixProvider, Optional_com_intellij_codeInsight_daemon_impl_analysis_ErrorQuickFixProvider, Record<never, never>>;
  "com.intellij.errorReportSink": ExtensionPoint<Required_com_intellij_openapi_diagnostic_ErrorReportSink, Optional_com_intellij_openapi_diagnostic_ErrorReportSink, Record<never, never>>;
  "com.intellij.eventLogCategory": ExtensionPoint<Required_com_intellij_notification_EventLogCategory, Optional_com_intellij_notification_EventLogCategory, Record<never, never>>;
  "com.intellij.externalExecutionAware": ExtensionPoint<Required_com_intellij_openapi_externalSystem_service_execution_ExternalSystemExecutionAware, Optional_com_intellij_openapi_externalSystem_service_execution_ExternalSystemExecutionAware, { readonly key?: string }>;
  "com.intellij.externalProjectWatcherContributor": ExtensionPoint<Required_com_intellij_openapi_externalSystem_service_project_autoimport_ExternalSystemProjectsWatcherImpl_Contributor, Optional_com_intellij_openapi_externalSystem_service_project_autoimport_ExternalSystemProjectsWatcherImpl_Contributor, Record<never, never>>;
  "com.intellij.externalSystem.runConfigurationEx": ExtensionPoint<Required_com_intellij_openapi_externalSystem_service_execution_configuration_ExternalSystemRunConfigurationExtension, Optional_com_intellij_openapi_externalSystem_service_execution_configuration_ExternalSystemRunConfigurationExtension, Record<never, never>>;
  "com.intellij.externalSystemConfigurationHandler": ExtensionPoint<Required_com_intellij_openapi_externalSystem_service_project_settings_ConfigurationHandler, Optional_com_intellij_openapi_externalSystem_service_project_settings_ConfigurationHandler, Record<never, never>>;
  "com.intellij.externalSystemCrcCalculator": ExtensionPoint<Required_com_intellij_openapi_externalSystem_util_ExternalSystemCrcCalculator, Optional_com_intellij_openapi_externalSystem_util_ExternalSystemCrcCalculator, Record<never, never>>;
  "com.intellij.externalSystemSettingsListener": ExtensionPoint<Required_com_intellij_openapi_externalSystem_settings_ExternalSystemSettingsListenerEx, Optional_com_intellij_openapi_externalSystem_settings_ExternalSystemSettingsListenerEx, Record<never, never>>;
  "com.intellij.externalSystemTaskNotificationListener": ExtensionPoint<Required_com_intellij_openapi_externalSystem_model_task_ExternalSystemTaskNotificationListener, Optional_com_intellij_openapi_externalSystem_model_task_ExternalSystemTaskNotificationListener, Record<never, never>>;
  "com.intellij.externalSystemTaskProgressIndicatorUpdater": ExtensionPoint<Required_com_intellij_openapi_externalSystem_service_ExternalSystemTaskProgressIndicatorUpdater, Optional_com_intellij_openapi_externalSystem_service_ExternalSystemTaskProgressIndicatorUpdater, Record<never, never>>;
  "com.intellij.facet.toolWindow": ExtensionPoint<Required_com_intellij_openapi_wm_ToolWindowFactory, Optional_com_intellij_openapi_wm_ToolWindowFactory, { readonly anchor?: string; readonly canCloseContents?: boolean; readonly conditionClass?: string; readonly doNotActivateOnStart?: boolean; readonly facetIdList: string; readonly icon?: string; readonly id: string; readonly largeStripeAnchor?: string; readonly secondary?: boolean; readonly showOnStripeByDefault?: boolean; readonly side?: boolean }>;
  "com.intellij.favoriteNodeProvider": ExtensionPoint<Required_com_intellij_ide_favoritesTreeView_FavoriteNodeProvider, Optional_com_intellij_ide_favoritesTreeView_FavoriteNodeProvider, Record<never, never>>;
  "com.intellij.feedbackDescriptionProvider": ExtensionPoint<Required_com_intellij_ide_FeedbackDescriptionProvider, Optional_com_intellij_ide_FeedbackDescriptionProvider, Record<never, never>>;
  "com.intellij.fileDocumentManagerListener": ExtensionPoint<Required_com_intellij_openapi_fileEditor_FileDocumentManagerListener, Optional_com_intellij_openapi_fileEditor_FileDocumentManagerListener, Record<never, never>>;
  "com.intellij.fileDocumentSynchronizationVetoer": ExtensionPoint<Required_com_intellij_openapi_fileEditor_FileDocumentSynchronizationVetoer, Optional_com_intellij_openapi_fileEditor_FileDocumentSynchronizationVetoer, Record<never, never>>;
  "com.intellij.fileDropHandler": ExtensionPoint<Required_com_intellij_openapi_editor_FileDropHandler, Optional_com_intellij_openapi_editor_FileDropHandler, Record<never, never>>;
  "com.intellij.fileIndentOptionsProvider": ExtensionPoint<Required_com_intellij_psi_codeStyle_FileIndentOptionsProvider, Optional_com_intellij_psi_codeStyle_FileIndentOptionsProvider, Record<never, never>>;
  "com.intellij.filePasteProvider": ExtensionPoint<Required_com_intellij_ide_PasteProvider, Optional_com_intellij_ide_PasteProvider, Record<never, never>>;
  "com.intellij.fileVisibilityProvider": ExtensionPoint<Required_com_intellij_openapi_vfs_FileVisibilityProvider, Optional_com_intellij_openapi_vfs_FileVisibilityProvider, Record<never, never>>;
  "com.intellij.filetype.decompiler": ExtensionPoint<Required_com_intellij_openapi_fileTypes_BinaryFileDecompiler, Optional_com_intellij_openapi_fileTypes_BinaryFileDecompiler, { readonly filetype: string }>;
  "com.intellij.flipCommaIntention.flipper": ExtensionPoint<Required_com_intellij_openapi_editor_actions_FlipCommaIntention_Flipper, Optional_com_intellij_openapi_editor_actions_FlipCommaIntention_Flipper, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.formatOnSaveOptions.defaultsProvider": ExtensionPoint<Required_com_intellij_codeInsight_actions_onSave_FormatOnSaveOptionsBase_DefaultsProvider, Optional_com_intellij_codeInsight_actions_onSave_FormatOnSaveOptionsBase_DefaultsProvider, Record<never, never>>;
  "com.intellij.formatting.caretRestorationDecider": ExtensionPoint<Required_com_intellij_formatting_CaretRestorationDecider, Optional_com_intellij_formatting_CaretRestorationDecider, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.formatting.injectedOptions": ExtensionPoint<Required_com_intellij_formatting_InjectedFormattingOptionsProvider, Optional_com_intellij_formatting_InjectedFormattingOptionsProvider, Record<never, never>>;
  "com.intellij.generalTroubleInfoCollector": ExtensionPoint<Required_com_intellij_troubleshooting_GeneralTroubleInfoCollector, Optional_com_intellij_troubleshooting_GeneralTroubleInfoCollector, Record<never, never>>;
  "com.intellij.generatedSourceUsageFilter": ExtensionPoint<Required_com_intellij_usages_rules_GeneratedSourceUsageFilter, Optional_com_intellij_usages_rules_GeneratedSourceUsageFilter, Record<never, never>>;
  "com.intellij.generatedSourcesFilter": ExtensionPoint<Required_com_intellij_openapi_roots_GeneratedSourcesFilter, Optional_com_intellij_openapi_roots_GeneratedSourcesFilter, Record<never, never>>;
  "com.intellij.gitRepositoryInitializer": ExtensionPoint<Required_com_intellij_openapi_GitRepositoryInitializer, Optional_com_intellij_openapi_GitRepositoryInitializer, Record<never, never>>;
  "com.intellij.globalInspection": ExtensionPoint<Required_com_intellij_codeInspection_GlobalInspectionTool, Optional_com_intellij_codeInspection_GlobalInspectionTool, { readonly applyToDialects?: boolean; readonly bundle?: string; readonly cleanupTool?: boolean; readonly displayName?: string; readonly editorAttributes?: string; readonly enabledByDefault?: boolean; readonly factoryArgument?: string; readonly factoryClass?: string; readonly groupBundle?: string; readonly groupKey?: string; readonly groupName?: string; readonly groupPath?: string; readonly groupPathKey?: string; readonly hasStaticDescription?: boolean; readonly id?: string; readonly isInternal?: boolean; readonly key?: string; readonly language: string; readonly level?: string; readonly presentation?: string; readonly projectType?: string; readonly shortName?: string }>;
  "com.intellij.gotoActionAliasMatcher": ExtensionPoint<Required_com_intellij_ide_util_gotoByName_GotoActionAliasMatcher, Optional_com_intellij_ide_util_gotoByName_GotoActionAliasMatcher, Record<never, never>>;
  "com.intellij.gotoRelatedProvider": ExtensionPoint<Required_com_intellij_navigation_GotoRelatedProvider, Optional_com_intellij_navigation_GotoRelatedProvider, Record<never, never>>;
  "com.intellij.highlightErrorFilter": ExtensionPoint<Required_com_intellij_codeInsight_highlighting_HighlightErrorFilter, Optional_com_intellij_codeInsight_highlighting_HighlightErrorFilter, Record<never, never>>;
  "com.intellij.highlightInfoPostFilter": ExtensionPoint<Required_com_intellij_codeInsight_daemon_impl_HighlightInfoPostFilter, Optional_com_intellij_codeInsight_daemon_impl_HighlightInfoPostFilter, Record<never, never>>;
  "com.intellij.highlightRangeExtension": ExtensionPoint<Required_com_intellij_codeInsight_daemon_impl_HighlightRangeExtension, Optional_com_intellij_codeInsight_daemon_impl_HighlightRangeExtension, Record<never, never>>;
  "com.intellij.highlightingPassFactory": ExtensionPoint<Required_com_intellij_codeHighlighting_TextEditorHighlightingPassFactoryRegistrar, Optional_com_intellij_codeHighlighting_TextEditorHighlightingPassFactoryRegistrar, Record<never, never>>;
  "com.intellij.history.activityPresentationProvider": ExtensionPoint<Required_com_intellij_history_ActivityPresentationProvider, Optional_com_intellij_history_ActivityPresentationProvider, Record<never, never>>;
  "com.intellij.httpRequestHandler": ExtensionPoint<Required_org_jetbrains_ide_HttpRequestHandler, Optional_org_jetbrains_ide_HttpRequestHandler, Record<never, never>>;
  "com.intellij.ide.dynamicPluginVetoer": ExtensionPoint<Required_com_intellij_ide_plugins_DynamicPluginVetoer, Optional_com_intellij_ide_plugins_DynamicPluginVetoer, Record<never, never>>;
  "com.intellij.ideEventQueueDispatcher": ExtensionPoint<Required_com_intellij_ide_IdeEventQueue_EventDispatcher, Optional_com_intellij_ide_IdeEventQueue_EventDispatcher, Record<never, never>>;
  "com.intellij.ideRootPaneNorth": ExtensionPoint<Required_com_intellij_openapi_wm_IdeRootPaneNorthExtension, Optional_com_intellij_openapi_wm_IdeRootPaneNorthExtension, Record<never, never>>;
  "com.intellij.implicitUsageProvider": ExtensionPoint<Required_com_intellij_codeInsight_daemon_ImplicitUsageProvider, Optional_com_intellij_codeInsight_daemon_ImplicitUsageProvider, Record<never, never>>;
  "com.intellij.importFilteringRule": ExtensionPoint<Required_com_intellij_usages_rules_ImportFilteringRule, Optional_com_intellij_usages_rules_ImportFilteringRule, Record<never, never>>;
  "com.intellij.indexPatternSearch": ExtensionPoint<Required_com_intellij_util_QueryExecutor, Optional_com_intellij_util_QueryExecutor, Record<never, never>>;
  "com.intellij.inlineActionHandler": ExtensionPoint<Required_com_intellij_lang_refactoring_InlineActionHandler, Optional_com_intellij_lang_refactoring_InlineActionHandler, Record<never, never>>;
  "com.intellij.inspection.basicVisitor": ExtensionPoint<Required_com_intellij_psi_PsiElementVisitor, Optional_com_intellij_psi_PsiElementVisitor, Record<never, never>>;
  "com.intellij.inspectionCustomComponent": ExtensionPoint<Required_com_intellij_codeInspection_options_CustomComponentExtension, Optional_com_intellij_codeInspection_options_CustomComponentExtension, Record<never, never>>;
  "com.intellij.inspectionElementsMerger": ExtensionPoint<Required_com_intellij_codeInspection_ex_InspectionElementsMerger, Optional_com_intellij_codeInspection_ex_InspectionElementsMerger, Record<never, never>>;
  "com.intellij.inspectionProblemAddedListener": ExtensionPoint<Required_com_intellij_codeInspection_ui_InspectionProblemAddedListener, Optional_com_intellij_codeInspection_ui_InspectionProblemAddedListener, Record<never, never>>;
  "com.intellij.inspectionProfileActionProvider": ExtensionPoint<Required_com_intellij_profile_codeInspection_ui_InspectionProfileActionProvider, Optional_com_intellij_profile_codeInspection_ui_InspectionProfileActionProvider, Record<never, never>>;
  "com.intellij.inspectionTreeAdvertiser": ExtensionPoint<Required_com_intellij_profile_codeInspection_ui_InspectionTreeAdvertiser, Optional_com_intellij_profile_codeInspection_ui_InspectionTreeAdvertiser, Record<never, never>>;
  "com.intellij.inspectionsReportConverter": ExtensionPoint<Required_com_intellij_codeInspection_InspectionsReportConverter, Optional_com_intellij_codeInspection_InspectionsReportConverter, Record<never, never>>;
  "com.intellij.internal.statistic.extensibility.eventLogToolWindowEPLogProvider": ExtensionPoint<Required_com_intellij_internal_statistic_extensibility_StatisticsEventLogToolWindowEPLogProvider, Optional_com_intellij_internal_statistic_extensibility_StatisticsEventLogToolWindowEPLogProvider, Record<never, never>>;
  "com.intellij.jbProtocolCommand": ExtensionPoint<Required_com_intellij_openapi_application_JBProtocolCommand, Optional_com_intellij_openapi_application_JBProtocolCommand, Record<never, never>>;
  "com.intellij.joinLinesHandler": ExtensionPoint<Required_com_intellij_codeInsight_editorActions_JoinLinesHandlerDelegate, Optional_com_intellij_codeInsight_editorActions_JoinLinesHandlerDelegate, Record<never, never>>;
  "com.intellij.lang.commenter": ExtensionPoint<Required_com_intellij_lang_Commenter, Optional_com_intellij_lang_Commenter, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.lang.documentationFixer": ExtensionPoint<Required_com_intellij_codeInsight_documentation_DocCommentFixer, Optional_com_intellij_codeInsight_documentation_DocCommentFixer, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.lang.documentationProvider": ExtensionPoint<Required_com_intellij_lang_documentation_DocumentationProvider, Optional_com_intellij_lang_documentation_DocumentationProvider, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.lang.emacs": ExtensionPoint<Required_com_intellij_codeInsight_editorActions_emacs_EmacsProcessingHandler, Optional_com_intellij_codeInsight_editorActions_emacs_EmacsProcessingHandler, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.lang.findUsagesProvider": ExtensionPoint<Required_com_intellij_lang_findUsages_FindUsagesProvider, Optional_com_intellij_lang_findUsages_FindUsagesProvider, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.lang.floatingToolbar": ExtensionPoint<Required_com_intellij_ui_codeFloatingToolbar_FloatingToolbarCustomization, Optional_com_intellij_ui_codeFloatingToolbar_FloatingToolbarCustomization, { readonly actionGroup?: string; readonly hideConfigurationsGroup?: boolean; readonly hideIntentionsGroup?: boolean; readonly language: string; readonly minimal?: boolean; readonly selectionRequired?: boolean }>;
  "com.intellij.lang.floatingToolbarCustomizer": ExtensionPoint<Required_com_intellij_ui_codeFloatingToolbar_FloatingToolbarCustomizer, Optional_com_intellij_ui_codeFloatingToolbar_FloatingToolbarCustomizer, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.lang.formatter.newLineIndentMarkerProvider": ExtensionPoint<Required_com_intellij_psi_impl_source_codeStyle_NewLineIndentMarkerProvider, Optional_com_intellij_psi_impl_source_codeStyle_NewLineIndentMarkerProvider, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.lang.formatter.restriction": ExtensionPoint<Required_com_intellij_lang_LanguageFormattingRestriction, Optional_com_intellij_lang_LanguageFormattingRestriction, Record<never, never>>;
  "com.intellij.lang.formatter.syntaxErrorsVerifier": ExtensionPoint<Required_com_intellij_lang_CustomAutoFormatSyntaxErrorsVerifier, Optional_com_intellij_lang_CustomAutoFormatSyntaxErrorsVerifier, Record<never, never>>;
  "com.intellij.lang.implementationTextProcessor": ExtensionPoint<Required_com_intellij_codeInsight_hint_ImplementationTextProcessor, Optional_com_intellij_codeInsight_hint_ImplementationTextProcessor, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.lang.implementationTextSelectioner": ExtensionPoint<Required_com_intellij_codeInsight_hint_ImplementationTextSelectioner, Optional_com_intellij_codeInsight_hint_ImplementationTextSelectioner, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.lang.indentStrategy": ExtensionPoint<Required_com_intellij_openapi_editor_IndentStrategy, Optional_com_intellij_openapi_editor_IndentStrategy, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.lang.lineWrapStrategy": ExtensionPoint<Required_com_intellij_openapi_editor_LineWrapPositionStrategy, Optional_com_intellij_openapi_editor_LineWrapPositionStrategy, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.lang.namesValidator": ExtensionPoint<Required_com_intellij_lang_refactoring_NamesValidator, Optional_com_intellij_lang_refactoring_NamesValidator, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.lang.refactoringSupport": ExtensionPoint<Required_com_intellij_lang_refactoring_RefactoringSupportProvider, Optional_com_intellij_lang_refactoring_RefactoringSupportProvider, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.lang.smartEnterProcessor": ExtensionPoint<Required_com_intellij_codeInsight_editorActions_smartEnter_SmartEnterProcessor, Optional_com_intellij_codeInsight_editorActions_smartEnter_SmartEnterProcessor, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.lang.treePatcher": ExtensionPoint<Required_com_intellij_psi_templateLanguages_TreePatcher, Optional_com_intellij_psi_templateLanguages_TreePatcher, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.lang.whiteSpaceFormattingStrategy": ExtensionPoint<Required_com_intellij_psi_formatter_WhiteSpaceFormattingStrategy, Optional_com_intellij_psi_formatter_WhiteSpaceFormattingStrategy, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.languageInjectionPerformer": ExtensionPoint<Required_com_intellij_lang_injection_general_LanguageInjectionPerformer, Optional_com_intellij_lang_injection_general_LanguageInjectionPerformer, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.languageInjector": ExtensionPoint<Required_com_intellij_psi_LanguageInjector, Optional_com_intellij_psi_LanguageInjector, Record<never, never>>;
  "com.intellij.lineIndentProvider": ExtensionPoint<Required_com_intellij_psi_codeStyle_lineIndent_LineIndentProvider, Optional_com_intellij_psi_codeStyle_lineIndent_LineIndentProvider, Record<never, never>>;
  "com.intellij.liveTemplateContext": ExtensionPoint<Required_com_intellij_codeInsight_template_TemplateContextType, Optional_com_intellij_codeInsight_template_TemplateContextType, { readonly baseContextId?: string; readonly contextId: string }>;
  "com.intellij.liveTemplateOptionalProcessor": ExtensionPoint<Required_com_intellij_codeInsight_template_impl_TemplateOptionalProcessor, Optional_com_intellij_codeInsight_template_impl_TemplateOptionalProcessor, Record<never, never>>;
  "com.intellij.liveTemplatePreprocessor": ExtensionPoint<Required_com_intellij_codeInsight_template_impl_TemplatePreprocessor, Optional_com_intellij_codeInsight_template_impl_TemplatePreprocessor, Record<never, never>>;
  "com.intellij.longLineInspectionPolicy": ExtensionPoint<Required_com_intellij_codeInspection_longLine_LongLineInspectionPolicy, Optional_com_intellij_codeInspection_longLine_LongLineInspectionPolicy, Record<never, never>>;
  "com.intellij.lookup.actionProvider": ExtensionPoint<Required_com_intellij_codeInsight_lookup_LookupActionProvider, Optional_com_intellij_codeInsight_lookup_LookupActionProvider, Record<never, never>>;
  "com.intellij.macro": ExtensionPoint<Required_com_intellij_ide_macro_Macro, Optional_com_intellij_ide_macro_Macro, Record<never, never>>;
  "com.intellij.macroFilter": ExtensionPoint<Required_com_intellij_ide_macro_MacroFilter, Optional_com_intellij_ide_macro_MacroFilter, Record<never, never>>;
  "com.intellij.metaDataContributor": ExtensionPoint<Required_com_intellij_psi_meta_MetaDataContributor, Optional_com_intellij_psi_meta_MetaDataContributor, Record<never, never>>;
  "com.intellij.microservices.featuresAvailabilityProvider": ExtensionPoint<Required_com_intellij_microservices_MicroservicesFeaturesAvailabilityProvider, Optional_com_intellij_microservices_MicroservicesFeaturesAvailabilityProvider, Record<never, never>>;
  "com.intellij.modcompletion.completionItemFilter": ExtensionPoint<Required_com_intellij_modcompletion_ModCompletionItemFilter, Optional_com_intellij_modcompletion_ModCompletionItemFilter, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.modcompletion.completionItemProvider": ExtensionPoint<Required_com_intellij_modcompletion_ModCompletionItemProvider, Optional_com_intellij_modcompletion_ModCompletionItemProvider, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.module.workingDirectoryProvider": ExtensionPoint<Required_com_intellij_openapi_module_WorkingDirectoryProvider, Optional_com_intellij_openapi_module_WorkingDirectoryProvider, Record<never, never>>;
  "com.intellij.moduleRendererFactory": ExtensionPoint<Required_com_intellij_ide_util_ModuleRendererFactory, Optional_com_intellij_ide_util_ModuleRendererFactory, Record<never, never>>;
  "com.intellij.newFileActionCategoryHandler": ExtensionPoint<Required_com_intellij_ide_actions_NewFileActionCategoryHandler, Optional_com_intellij_ide_actions_NewFileActionCategoryHandler, Record<never, never>>;
  "com.intellij.nonLockedIdeEventQueueDispatcher": ExtensionPoint<Required_com_intellij_ide_IdeEventQueue_NonLockedEventDispatcher, Optional_com_intellij_ide_IdeEventQueue_NonLockedEventDispatcher, Record<never, never>>;
  "com.intellij.nonProjectFileWritingAccessExtension": ExtensionPoint<Required_com_intellij_openapi_fileEditor_impl_NonProjectFileWritingAccessExtension, Optional_com_intellij_openapi_fileEditor_impl_NonProjectFileWritingAccessExtension, Record<never, never>>;
  "com.intellij.openapi.vcs.actions.AnnotateToggleAction.Provider": ExtensionPoint<Required_com_intellij_openapi_vcs_actions_AnnotateToggleAction_Provider, Optional_com_intellij_openapi_vcs_actions_AnnotateToggleAction_Provider, Record<never, never>>;
  "com.intellij.openapi.vcs.changes.actions.CreatePatchFromChangesAction.Clipboard.ExtensionProvider": ExtensionPoint<Required_com_intellij_openapi_actionSystem_AnActionExtensionProvider, Optional_com_intellij_openapi_actionSystem_AnActionExtensionProvider, Record<never, never>>;
  "com.intellij.openapi.vcs.changes.actions.CreatePatchFromChangesAction.Dialog.ExtensionProvider": ExtensionPoint<Required_com_intellij_openapi_actionSystem_AnActionExtensionProvider, Optional_com_intellij_openapi_actionSystem_AnActionExtensionProvider, Record<never, never>>;
  "com.intellij.openapi.vcs.changes.vcsPreservingExecutor": ExtensionPoint<Required_com_intellij_openapi_vcs_changes_VcsPreservingExecutor, Optional_com_intellij_openapi_vcs_changes_VcsPreservingExecutor, Record<never, never>>;
  "com.intellij.openapi.vcs.history.actions.GetVersionAction.ExtensionProvider": ExtensionPoint<Required_com_intellij_openapi_actionSystem_AnActionExtensionProvider, Optional_com_intellij_openapi_actionSystem_AnActionExtensionProvider, Record<never, never>>;
  "com.intellij.openapi.vcs.history.actions.ShowDiffAfterWithLocalAction.ExtensionProvider": ExtensionPoint<Required_com_intellij_openapi_actionSystem_AnActionExtensionProvider, Optional_com_intellij_openapi_actionSystem_AnActionExtensionProvider, Record<never, never>>;
  "com.intellij.openapi.vcs.history.actions.ShowDiffBeforeWithLocalAction.ExtensionProvider": ExtensionPoint<Required_com_intellij_openapi_actionSystem_AnActionExtensionProvider, Optional_com_intellij_openapi_actionSystem_AnActionExtensionProvider, Record<never, never>>;
  "com.intellij.optionsApplicabilityFilter": ExtensionPoint<Required_com_intellij_application_options_OptionsApplicabilityFilter, Optional_com_intellij_application_options_OptionsApplicabilityFilter, Record<never, never>>;
  "com.intellij.outerLanguageRangePatcher": ExtensionPoint<Required_com_intellij_psi_templateLanguages_TemplateDataElementType_OuterLanguageRangePatcher, Optional_com_intellij_psi_templateLanguages_TemplateDataElementType_OuterLanguageRangePatcher, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.overrideImplementsAnnotationsFilter": ExtensionPoint<Required_com_intellij_codeInsight_generation_OverrideImplementsAnnotationsFilter, Optional_com_intellij_codeInsight_generation_OverrideImplementsAnnotationsFilter, Record<never, never>>;
  "com.intellij.patch.extension": ExtensionPoint<Required_com_intellij_openapi_diff_impl_patch_PatchEP, Optional_com_intellij_openapi_diff_impl_patch_PatchEP, Record<never, never>>;
  "com.intellij.pathMacroContributor": ExtensionPoint<Required_com_intellij_openapi_application_PathMacroContributor, Optional_com_intellij_openapi_application_PathMacroContributor, Record<never, never>>;
  "com.intellij.pathMacroFilter": ExtensionPoint<Required_com_intellij_openapi_application_PathMacroFilter, Optional_com_intellij_openapi_application_PathMacroFilter, Record<never, never>>;
  "com.intellij.platform.backend.documentation.linkHandler": ExtensionPoint<Required_com_intellij_platform_backend_documentation_DocumentationLinkHandler, Optional_com_intellij_platform_backend_documentation_DocumentationLinkHandler, Record<never, never>>;
  "com.intellij.platform.backend.documentation.psiTargetProvider": ExtensionPoint<Required_com_intellij_platform_backend_documentation_PsiDocumentationTargetProvider, Optional_com_intellij_platform_backend_documentation_PsiDocumentationTargetProvider, Record<never, never>>;
  "com.intellij.platform.backend.documentation.symbolTargetProvider": ExtensionPoint<Required_com_intellij_platform_backend_documentation_SymbolDocumentationTargetProvider, Optional_com_intellij_platform_backend_documentation_SymbolDocumentationTargetProvider, Record<never, never>>;
  "com.intellij.platform.lsp.integrationProvider": ExtensionPoint<Required_com_intellij_platform_lsp_api_LspIntegrationProvider, Optional_com_intellij_platform_lsp_api_LspIntegrationProvider, Record<never, never>>;
  "com.intellij.platform.lsp.serverSupportProvider": ExtensionPoint<Required_com_intellij_platform_lsp_api_LspServerSupportProvider, Optional_com_intellij_platform_lsp_api_LspServerSupportProvider, Record<never, never>>;
  "com.intellij.platform.rpc.backend.remoteApi": ExtensionPoint<Required_fleet_rpc_RemoteApi, Optional_fleet_rpc_RemoteApi, { readonly apiInterface: string }>;
  "com.intellij.platform.rpc.backend.remoteApiProvider": ExtensionPoint<Required_com_intellij_platform_rpc_backend_RemoteApiProvider, Optional_com_intellij_platform_rpc_backend_RemoteApiProvider, Record<never, never>>;
  "com.intellij.pluginReplacement": ExtensionPoint<Required_com_intellij_ide_plugins_PluginReplacement, Optional_com_intellij_ide_plugins_PluginReplacement, Record<never, never>>;
  "com.intellij.polySymbols.context": ExtensionPoint<Required_com_intellij_polySymbols_context_PolyContextProvider, Optional_com_intellij_polySymbols_context_PolyContextProvider, { readonly kind?: string; readonly name: string }>;
  "com.intellij.polySymbols.framework": ExtensionPoint<Required_com_intellij_polySymbols_framework_PolySymbolFramework, Optional_com_intellij_polySymbols_framework_PolySymbolFramework, { readonly id: string }>;
  "com.intellij.polySymbols.highlightingCustomizer": ExtensionPoint<Required_com_intellij_polySymbols_highlighting_PolySymbolHighlightingCustomizer, Optional_com_intellij_polySymbols_highlighting_PolySymbolHighlightingCustomizer, Record<never, never>>;
  "com.intellij.polySymbols.queryConfigurator": ExtensionPoint<Required_com_intellij_polySymbols_query_PolySymbolQueryConfigurator, Optional_com_intellij_polySymbols_query_PolySymbolQueryConfigurator, Record<never, never>>;
  "com.intellij.polySymbols.queryScopeContributor": ExtensionPoint<Required_com_intellij_polySymbols_query_PolySymbolQueryScopeContributor, Optional_com_intellij_polySymbols_query_PolySymbolQueryScopeContributor, Record<never, never>>;
  "com.intellij.pom.declarationSearcher": ExtensionPoint<Required_com_intellij_pom_PomDeclarationSearcher, Optional_com_intellij_pom_PomDeclarationSearcher, Record<never, never>>;
  "com.intellij.postStartupActivity": ExtensionPoint<Required_com_intellij_openapi_startup_ProjectActivity, Optional_com_intellij_openapi_startup_ProjectActivity, Record<never, never>>;
  "com.intellij.prePushHandler": ExtensionPoint<Required_com_intellij_dvcs_push_PrePushHandler, Optional_com_intellij_dvcs_push_PrePushHandler, Record<never, never>>;
  "com.intellij.presentationProvider": ExtensionPoint<Required_com_intellij_ide_presentation_PresentationProvider, Optional_com_intellij_ide_presentation_PresentationProvider, { readonly forClass: string }>;
  "com.intellij.printHandler": ExtensionPoint<Required_com_intellij_ide_actions_PrintActionHandler, Optional_com_intellij_ide_actions_PrintActionHandler, Record<never, never>>;
  "com.intellij.problemHighlightFilter": ExtensionPoint<Required_com_intellij_codeInsight_daemon_ProblemHighlightFilter, Optional_com_intellij_codeInsight_daemon_ProblemHighlightFilter, Record<never, never>>;
  "com.intellij.productivityFeaturesProvider": ExtensionPoint<Required_com_intellij_featureStatistics_ProductivityFeaturesProvider, Optional_com_intellij_featureStatistics_ProductivityFeaturesProvider, Record<never, never>>;
  "com.intellij.profiler.callTreeFilterProvider": ExtensionPoint<Required_com_intellij_profiler_api_CallTreeFilterProvider, Optional_com_intellij_profiler_api_CallTreeFilterProvider, Record<never, never>>;
  "com.intellij.profiler.performanceHints.listener": ExtensionPoint<Required_com_intellij_profiler_PerformanceHintsManagerListener, Optional_com_intellij_profiler_PerformanceHintsManagerListener, Record<never, never>>;
  "com.intellij.programRunner": ExtensionPoint<Required_com_intellij_execution_runners_ProgramRunner, Optional_com_intellij_execution_runners_ProgramRunner, Record<never, never>>;
  "com.intellij.projectCloseHandler": ExtensionPoint<Required_com_intellij_openapi_project_ProjectCloseHandler, Optional_com_intellij_openapi_project_ProjectCloseHandler, Record<never, never>>;
  "com.intellij.projectFacetListener": ExtensionPoint<Required_com_intellij_facet_ProjectFacetListener, Optional_com_intellij_facet_ProjectFacetListener, { readonly "facet-type": string }>;
  "com.intellij.projectIndexingActivityHistoryListener": ExtensionPoint<Required_com_intellij_util_indexing_diagnostic_ProjectIndexingActivityHistoryListener, Optional_com_intellij_util_indexing_diagnostic_ProjectIndexingActivityHistoryListener, Record<never, never>>;
  "com.intellij.projectNameProvider": ExtensionPoint<Required_com_intellij_openapi_project_ex_ProjectNameProvider, Optional_com_intellij_openapi_project_ex_ProjectNameProvider, Record<never, never>>;
  "com.intellij.projectOpenProcessor": ExtensionPoint<Required_com_intellij_projectImport_ProjectOpenProcessor, Optional_com_intellij_projectImport_ProjectOpenProcessor, Record<never, never>>;
  "com.intellij.projectPaneSelectableFileContributor": ExtensionPoint<Required_com_intellij_ide_projectView_ProjectPaneSelectableFileContributor, Optional_com_intellij_ide_projectView_ProjectPaneSelectableFileContributor, Record<never, never>>;
  "com.intellij.projectSdkSetupValidator": ExtensionPoint<Required_com_intellij_codeInsight_daemon_ProjectSdkSetupValidator, Optional_com_intellij_codeInsight_daemon_ProjectSdkSetupValidator, Record<never, never>>;
  "com.intellij.projectSetProcessor": ExtensionPoint<Required_com_intellij_projectImport_ProjectSetProcessor, Optional_com_intellij_projectImport_ProjectSetProcessor, Record<never, never>>;
  "com.intellij.projectTaskRunner": ExtensionPoint<Required_com_intellij_task_ProjectTaskRunner, Optional_com_intellij_task_ProjectTaskRunner, Record<never, never>>;
  "com.intellij.projectTemplateFileProcessor": ExtensionPoint<Required_com_intellij_ide_util_projectWizard_ProjectTemplateFileProcessor, Optional_com_intellij_ide_util_projectWizard_ProjectTemplateFileProcessor, Record<never, never>>;
  "com.intellij.projectUndoProvider": ExtensionPoint<Required_com_intellij_openapi_command_impl_UndoProvider, Optional_com_intellij_openapi_command_impl_UndoProvider, Record<never, never>>;
  "com.intellij.projectViewNestingRulesProvider": ExtensionPoint<Required_com_intellij_ide_projectView_ProjectViewNestingRulesProvider, Optional_com_intellij_ide_projectView_ProjectViewNestingRulesProvider, Record<never, never>>;
  "com.intellij.projectViewNodeDecorator": ExtensionPoint<Required_com_intellij_ide_projectView_ProjectViewNodeDecorator, Optional_com_intellij_ide_projectView_ProjectViewNodeDecorator, Record<never, never>>;
  "com.intellij.properties.files.provider": ExtensionPoint<Required_com_intellij_properties_provider_PropertiesProvider, Optional_com_intellij_properties_provider_PropertiesProvider, Record<never, never>>;
  "com.intellij.psi.batchReferenceProcessingSuppressor": ExtensionPoint<Required_com_intellij_psi_impl_PsiFileEx_BatchReferenceProcessingSuppressor, Optional_com_intellij_psi_impl_PsiFileEx_BatchReferenceProcessingSuppressor, Record<never, never>>;
  "com.intellij.psi.fileReferenceHelper": ExtensionPoint<Required_com_intellij_psi_impl_source_resolve_reference_impl_providers_FileReferenceHelper, Optional_com_intellij_psi_impl_source_resolve_reference_impl_providers_FileReferenceHelper, Record<never, never>>;
  "com.intellij.psi.implicitReferenceProvider": ExtensionPoint<Required_com_intellij_model_psi_ImplicitReferenceProvider, Optional_com_intellij_model_psi_ImplicitReferenceProvider, Record<never, never>>;
  "com.intellij.psi.referenceContributor": ExtensionPoint<Required_com_intellij_psi_PsiReferenceContributor, Optional_com_intellij_psi_PsiReferenceContributor, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language?: string }>;
  "com.intellij.psi.treeChangeListener": ExtensionPoint<Required_com_intellij_psi_PsiTreeChangeListener, Optional_com_intellij_psi_PsiTreeChangeListener, Record<never, never>>;
  "com.intellij.psi.treeChangePreprocessor": ExtensionPoint<Required_com_intellij_psi_impl_PsiTreeChangePreprocessor, Optional_com_intellij_psi_impl_PsiTreeChangePreprocessor, Record<never, never>>;
  "com.intellij.rd.beShowPopupHandler": ExtensionPoint<Required_com_jetbrains_rd_ui_bindable_popup_BeShowPopupHandler, Optional_com_jetbrains_rd_ui_bindable_popup_BeShowPopupHandler, Record<never, never>>;
  "com.intellij.rd.document.synchronizer.listener": ExtensionPoint<Required_com_jetbrains_rd_ide_document_DocumentSynchronizerListener, Optional_com_jetbrains_rd_ide_document_DocumentSynchronizerListener, Record<never, never>>;
  "com.intellij.rd.editor.synchronizer.listener": ExtensionPoint<Required_com_jetbrains_rd_ide_editor_EditorSynchronizerListener, Optional_com_jetbrains_rd_ide_editor_EditorSynchronizerListener, Record<never, never>>;
  "com.intellij.rd.extListener": ExtensionPoint<Required_com_jetbrains_rd_protocol_ProtocolExtListener, Optional_com_jetbrains_rd_protocol_ProtocolExtListener, { readonly endpoint: string; readonly location: string }>;
  "com.intellij.rd.frontendRdPatchItemHandler": ExtensionPoint<Required_com_jetbrains_rdclient_engine_handlers_FrontendRdPatchItemHandler, Optional_com_jetbrains_rdclient_engine_handlers_FrontendRdPatchItemHandler, Record<never, never>>;
  "com.intellij.rd.frontendRdPatchPreprocessor": ExtensionPoint<Required_com_jetbrains_rdclient_engine_handlers_FrontendRdPatchPreprocessor, Optional_com_jetbrains_rdclient_engine_handlers_FrontendRdPatchPreprocessor, Record<never, never>>;
  "com.intellij.rd.ide.root.marshallersProvider": ExtensionPoint<Required_com_jetbrains_rd_protocol_IdeRootMarshallersProvider, Optional_com_jetbrains_rd_protocol_IdeRootMarshallersProvider, Record<never, never>>;
  "com.intellij.rd.platform.logTraceCategoriesListener": ExtensionPoint<Required_com_jetbrains_rd_platform_diagnostics_LogTraceCategoriesListener, Optional_com_jetbrains_rd_platform_diagnostics_LogTraceCategoriesListener, Record<never, never>>;
  "com.intellij.rd.rootExtListener": ExtensionPoint<Required_com_jetbrains_rd_protocol_RootExtListener, Optional_com_jetbrains_rd_protocol_RootExtListener, { readonly endpoint: string }>;
  "com.intellij.rd.solutionExtListener": ExtensionPoint<Required_com_jetbrains_rd_protocol_SolutionExtListener, Optional_com_jetbrains_rd_protocol_SolutionExtListener, { readonly endpoint: string }>;
  "com.intellij.rdStartUpSerializerRegistrar": ExtensionPoint<Required_com_jetbrains_rdclient_protocol_RdStartUpSerializerRegistrar, Optional_com_jetbrains_rdclient_protocol_RdStartUpSerializerRegistrar, Record<never, never>>;
  "com.intellij.rdclient.actionCustomization": ExtensionPoint<Required_com_jetbrains_rdclient_actions_base_BackendDelegatingActionCustomization, Optional_com_jetbrains_rdclient_actions_base_BackendDelegatingActionCustomization, { readonly actionId: string; readonly backend: string }>;
  "com.intellij.rdclient.actionTimestampValidator": ExtensionPoint<Required_com_jetbrains_rdclient_actions_cwm_FrontendActionTimestampValidator, Optional_com_jetbrains_rdclient_actions_cwm_FrontendActionTimestampValidator, Record<never, never>>;
  "com.intellij.rdclient.documentBindingPolicy": ExtensionPoint<Required_com_jetbrains_rdclient_document_FrontendDocumentBindingPolicy, Optional_com_jetbrains_rdclient_document_FrontendDocumentBindingPolicy, Record<never, never>>;
  "com.intellij.rdclient.editorActionHandlerStrategyCustomizer": ExtensionPoint<Required_com_jetbrains_rdclient_editorActions_cwm_FrontendEditorActionHandlerStrategyCustomizer, Optional_com_jetbrains_rdclient_editorActions_cwm_FrontendEditorActionHandlerStrategyCustomizer, Record<never, never>>;
  "com.intellij.rdclient.highlighterExtensionHandler": ExtensionPoint<Required_com_jetbrains_rdclient_daemon_FrontendHighlighterExtensionHandler, Optional_com_jetbrains_rdclient_daemon_FrontendHighlighterExtensionHandler, Record<never, never>>;
  "com.intellij.rdclient.highlighterSuppressionHandler": ExtensionPoint<Required_com_jetbrains_rdclient_daemon_FrontendHighlighterSuppressionHandler, Optional_com_jetbrains_rdclient_daemon_FrontendHighlighterSuppressionHandler, Record<never, never>>;
  "com.intellij.rdclient.presentationDecorator": ExtensionPoint<Required_com_jetbrains_rdclient_actions_cwm_FrontendPresentationDecorator, Optional_com_jetbrains_rdclient_actions_cwm_FrontendPresentationDecorator, Record<never, never>>;
  "com.intellij.rdclient.textControlBindingPolicy": ExtensionPoint<Required_com_jetbrains_rdclient_editors_FrontendTextControlBindingPolicy, Optional_com_jetbrains_rdclient_editors_FrontendTextControlBindingPolicy, Record<never, never>>;
  "com.intellij.rdclient.textControlExtensionProcessor": ExtensionPoint<Required_com_jetbrains_rdclient_editors_extensionProcessors_TextControlExtensionProcessor, Optional_com_jetbrains_rdclient_editors_extensionProcessors_TextControlExtensionProcessor, Record<never, never>>;
  "com.intellij.readWriteAccessDetector": ExtensionPoint<Required_com_intellij_codeInsight_highlighting_ReadWriteAccessDetector, Optional_com_intellij_codeInsight_highlighting_ReadWriteAccessDetector, Record<never, never>>;
  "com.intellij.readerModeMatcher": ExtensionPoint<Required_com_intellij_codeInsight_actions_ReaderModeMatcher, Optional_com_intellij_codeInsight_actions_ReaderModeMatcher, Record<never, never>>;
  "com.intellij.readerModeProvider": ExtensionPoint<Required_com_intellij_codeInsight_actions_ReaderModeProvider, Optional_com_intellij_codeInsight_actions_ReaderModeProvider, Record<never, never>>;
  "com.intellij.refactoring.codeVisionSupport": ExtensionPoint<Required_com_intellij_refactoring_RefactoringCodeVisionSupport, Optional_com_intellij_refactoring_RefactoringCodeVisionSupport, Record<never, never>>;
  "com.intellij.refactoring.copyHandler": ExtensionPoint<Required_com_intellij_refactoring_copy_CopyHandlerDelegate, Optional_com_intellij_refactoring_copy_CopyHandlerDelegate, Record<never, never>>;
  "com.intellij.refactoring.extractIncludeHandler": ExtensionPoint<Required_com_intellij_refactoring_RefactoringActionHandler, Optional_com_intellij_refactoring_RefactoringActionHandler, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.refactoring.moveDirectoryWithClassesHelper": ExtensionPoint<Required_com_intellij_refactoring_move_moveClassesOrPackages_MoveDirectoryWithClassesHelper, Optional_com_intellij_refactoring_move_moveClassesOrPackages_MoveDirectoryWithClassesHelper, Record<never, never>>;
  "com.intellij.refactoring.moveHandler": ExtensionPoint<Required_com_intellij_refactoring_move_MoveHandlerDelegate, Optional_com_intellij_refactoring_move_MoveHandlerDelegate, Record<never, never>>;
  "com.intellij.referenceImporter": ExtensionPoint<Required_com_intellij_codeInsight_daemon_ReferenceImporter, Optional_com_intellij_codeInsight_daemon_ReferenceImporter, Record<never, never>>;
  "com.intellij.referencesSearch": ExtensionPoint<Required_com_intellij_util_QueryExecutor, Optional_com_intellij_util_QueryExecutor, Record<never, never>>;
  "com.intellij.regExpMatcherProvider": ExtensionPoint<Required_org_intellij_lang_regexp_RegExpMatcherProvider, Optional_org_intellij_lang_regexp_RegExpMatcherProvider, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.regExpModifierProvider": ExtensionPoint<Required_org_intellij_lang_regexp_RegExpModifierProvider, Optional_org_intellij_lang_regexp_RegExpModifierProvider, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.remoteDev.configureClientHook": ExtensionPoint<Required_com_intellij_remoteDev_downloader_ConfigureClientHook, Optional_com_intellij_remoteDev_downloader_ConfigureClientHook, Record<never, never>>;
  "com.intellij.remoteServer.runConfigurationExtension": ExtensionPoint<Required_com_intellij_remoteServer_impl_configuration_deployment_DeployToServerRunConfigurationExtension, Optional_com_intellij_remoteServer_impl_configuration_deployment_DeployToServerRunConfigurationExtension, Record<never, never>>;
  "com.intellij.renameFileActionProvider": ExtensionPoint<Required_com_intellij_refactoring_actions_RenameFileActionProvider, Optional_com_intellij_refactoring_actions_RenameFileActionProvider, Record<never, never>>;
  "com.intellij.renameHandler": ExtensionPoint<Required_com_intellij_refactoring_rename_RenameHandler, Optional_com_intellij_refactoring_rename_RenameHandler, Record<never, never>>;
  "com.intellij.renamePsiElementProcessor": ExtensionPoint<Required_com_intellij_refactoring_rename_RenamePsiElementProcessorBase, Optional_com_intellij_refactoring_rename_RenamePsiElementProcessorBase, Record<never, never>>;
  "com.intellij.requiredForSmartModeStartupActivity": ExtensionPoint<Required_com_intellij_openapi_startup_StartupActivity_RequiredForSmartMode, Optional_com_intellij_openapi_startup_StartupActivity_RequiredForSmartMode, Record<never, never>>;
  "com.intellij.retypeFileAssistant": ExtensionPoint<Required_com_intellij_internal_retype_RetypeFileAssistant, Optional_com_intellij_internal_retype_RetypeFileAssistant, Record<never, never>>;
  "com.intellij.runAnything.commandCustomizer": ExtensionPoint<Required_com_intellij_ide_actions_runAnything_commands_RunAnythingCommandCustomizer, Optional_com_intellij_ide_actions_runAnything_commands_RunAnythingCommandCustomizer, Record<never, never>>;
  "com.intellij.runConfigurationBeforeRunProviderDelegate": ExtensionPoint<Required_com_intellij_execution_impl_RunConfigurationBeforeRunProviderDelegate, Optional_com_intellij_execution_impl_RunConfigurationBeforeRunProviderDelegate, Record<never, never>>;
  "com.intellij.runConfigurationProducer": ExtensionPoint<Required_com_intellij_execution_actions_RunConfigurationProducer, Optional_com_intellij_execution_actions_RunConfigurationProducer, Record<never, never>>;
  "com.intellij.runConfigurationProducerSuppressor": ExtensionPoint<Required_com_intellij_execution_RunConfigurationProducerSuppressor, Optional_com_intellij_execution_RunConfigurationProducerSuppressor, Record<never, never>>;
  "com.intellij.runInspectionDialogExtension": ExtensionPoint<Required_com_intellij_codeInspection_actions_RunInspectionDialogExtension, Optional_com_intellij_codeInspection_actions_RunInspectionDialogExtension, Record<never, never>>;
  "com.intellij.saveFileAsTemplateHandler": ExtensionPoint<Required_com_intellij_ide_actions_SaveFileAsTemplateHandler, Optional_com_intellij_ide_actions_SaveFileAsTemplateHandler, Record<never, never>>;
  "com.intellij.scratch.creationHelper": ExtensionPoint<Required_com_intellij_ide_scratch_ScratchFileCreationHelper, Optional_com_intellij_ide_scratch_ScratchFileCreationHelper, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.scratch.rootType": ExtensionPoint<Required_com_intellij_ide_scratch_RootType, Optional_com_intellij_ide_scratch_RootType, Record<never, never>>;
  "com.intellij.sdkDownload": ExtensionPoint<Required_com_intellij_openapi_roots_ui_configuration_projectRoot_SdkDownload, Optional_com_intellij_openapi_roots_ui_configuration_projectRoot_SdkDownload, Record<never, never>>;
  "com.intellij.sdkFinder": ExtensionPoint<Required_com_intellij_openapi_roots_impl_SdkFinder, Optional_com_intellij_openapi_roots_impl_SdkFinder, Record<never, never>>;
  "com.intellij.search.optionContributor": ExtensionPoint<Required_com_intellij_ide_ui_search_SearchableOptionContributor, Optional_com_intellij_ide_ui_search_SearchableOptionContributor, Record<never, never>>;
  "com.intellij.search.topHitProvider": ExtensionPoint<Required_com_intellij_ide_SearchTopHitProvider, Optional_com_intellij_ide_SearchTopHitProvider, Record<never, never>>;
  "com.intellij.searchEverywhere.tabFactory": ExtensionPoint<Required_com_intellij_platform_searchEverywhere_frontend_SeTabFactory, Optional_com_intellij_platform_searchEverywhere_frontend_SeTabFactory, Record<never, never>>;
  "com.intellij.searchEverywhere.targetItemSelectionProcessor": ExtensionPoint<Required_com_intellij_platform_searchEverywhere_providers_target_selection_SeTargetItemSelectionProcessor, Optional_com_intellij_platform_searchEverywhere_providers_target_selection_SeTargetItemSelectionProcessor, Record<never, never>>;
  "com.intellij.searchScopesProvider": ExtensionPoint<Required_com_intellij_psi_search_SearchScopeProvider, Optional_com_intellij_psi_search_SearchScopeProvider, Record<never, never>>;
  "com.intellij.selectInTarget": ExtensionPoint<Required_com_intellij_ide_SelectInTarget, Optional_com_intellij_ide_SelectInTarget, Record<never, never>>;
  "com.intellij.semContributor": ExtensionPoint<Required_com_intellij_semantic_SemContributor, Optional_com_intellij_semantic_SemContributor, Record<never, never>>;
  "com.intellij.spellchecker.bundledDictionaryProvider": ExtensionPoint<Required_com_intellij_spellchecker_BundledDictionaryProvider, Optional_com_intellij_spellchecker_BundledDictionaryProvider, Record<never, never>>;
  "com.intellij.spellchecker.dictionary.checker": ExtensionPoint<Required_com_intellij_spellchecker_dictionary_DictionaryChecker, Optional_com_intellij_spellchecker_dictionary_DictionaryChecker, Record<never, never>>;
  "com.intellij.spellchecker.domainProvider": ExtensionPoint<Required_com_intellij_spellchecker_statistics_SpellcheckerDomainProvider, Optional_com_intellij_spellchecker_statistics_SpellcheckerDomainProvider, Record<never, never>>;
  "com.intellij.spellchecker.support": ExtensionPoint<Required_com_intellij_spellchecker_tokenizer_SpellcheckingStrategy, Optional_com_intellij_spellchecker_tokenizer_SpellcheckingStrategy, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.stacktrace.fold.line.modifier": ExtensionPoint<Required_com_intellij_execution_console_ConsoleLineModifier, Optional_com_intellij_execution_console_ConsoleLineModifier, Record<never, never>>;
  "com.intellij.statementUpDownMover": ExtensionPoint<Required_com_intellij_codeInsight_editorActions_moveUpDown_StatementUpDownMover, Optional_com_intellij_codeInsight_editorActions_moveUpDown_StatementUpDownMover, Record<never, never>>;
  "com.intellij.statistic.eventLog.eventLoggerProvider": ExtensionPoint<Required_com_intellij_internal_statistic_eventLog_StatisticsEventLoggerProvider, Optional_com_intellij_internal_statistic_eventLog_StatisticsEventLoggerProvider, Record<never, never>>;
  "com.intellij.statistics.validation.customValidationRule": ExtensionPoint<Required_com_intellij_internal_statistic_eventLog_validator_rules_impl_CustomValidationRule, Optional_com_intellij_internal_statistic_eventLog_validator_rules_impl_CustomValidationRule, Record<never, never>>;
  "com.intellij.statusBarWidgetFactory": ExtensionPoint<Required_com_intellij_openapi_wm_StatusBarWidgetFactory, Optional_com_intellij_openapi_wm_StatusBarWidgetFactory, Record<never, never>>;
  "com.intellij.stubElementRegistryExtension": ExtensionPoint<Required_com_intellij_psi_stubs_StubRegistryExtension, Optional_com_intellij_psi_stubs_StubRegistryExtension, Record<never, never>>;
  "com.intellij.targetElementEvaluator": ExtensionPoint<Required_com_intellij_codeInsight_TargetElementEvaluator, Optional_com_intellij_codeInsight_TargetElementEvaluator, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.targetElementUtilExtender": ExtensionPoint<Required_com_intellij_codeInsight_TargetElementUtilExtender, Optional_com_intellij_codeInsight_TargetElementUtilExtender, Record<never, never>>;
  "com.intellij.templateCompletionProcessor": ExtensionPoint<Required_com_intellij_codeInsight_template_macro_TemplateCompletionProcessor, Optional_com_intellij_codeInsight_template_macro_TemplateCompletionProcessor, Record<never, never>>;
  "com.intellij.templateParameterTraversalPolicy": ExtensionPoint<Required_com_intellij_codeInsight_completion_TemplateParameterTraversalPolicy, Optional_com_intellij_codeInsight_completion_TemplateParameterTraversalPolicy, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.testCreator": ExtensionPoint<Required_com_intellij_testIntegration_TestCreator, Optional_com_intellij_testIntegration_TestCreator, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.testSourcesFilter": ExtensionPoint<Required_com_intellij_openapi_roots_TestSourcesFilter, Optional_com_intellij_openapi_roots_TestSourcesFilter, Record<never, never>>;
  "com.intellij.titleInfoProvider": ExtensionPoint<Required_com_intellij_openapi_wm_impl_TitleInfoProvider, Optional_com_intellij_openapi_wm_impl_TitleInfoProvider, Record<never, never>>;
  "com.intellij.todoExtraPlaces": ExtensionPoint<Required_com_intellij_psi_impl_cache_impl_todo_TodoIndexers_ExtraPlaceChecker, Optional_com_intellij_psi_impl_cache_impl_todo_TodoIndexers_ExtraPlaceChecker, Record<never, never>>;
  "com.intellij.toolWindow": ExtensionPoint<Required_com_intellij_openapi_wm_ToolWindowFactory, Optional_com_intellij_openapi_wm_ToolWindowFactory, { readonly anchor?: string; readonly canCloseContents?: boolean; readonly conditionClass?: string; readonly doNotActivateOnStart?: boolean; readonly icon?: string; readonly id: string; readonly largeStripeAnchor?: string; readonly secondary?: boolean; readonly side?: boolean }>;
  "com.intellij.transferSettings.externalProjectImportChecker": ExtensionPoint<Required_com_intellij_ide_startup_importSettings_transfer_ExternalProjectImportChecker, Optional_com_intellij_ide_startup_importSettings_transfer_ExternalProjectImportChecker, Record<never, never>>;
  "com.intellij.troubleInfoCollector": ExtensionPoint<Required_com_intellij_troubleshooting_TroubleInfoCollector, Optional_com_intellij_troubleshooting_TroubleInfoCollector, Record<never, never>>;
  "com.intellij.typingActionsExtension": ExtensionPoint<Required_com_intellij_codeInsight_editorActions_TypingActionsExtension, Optional_com_intellij_codeInsight_editorActions_TypingActionsExtension, Record<never, never>>;
  "com.intellij.uiDataRule": ExtensionPoint<Required_com_intellij_openapi_actionSystem_UiDataRule, Optional_com_intellij_openapi_actionSystem_UiDataRule, Record<never, never>>;
  "com.intellij.undoProvider": ExtensionPoint<Required_com_intellij_openapi_command_impl_UndoProvider, Optional_com_intellij_openapi_command_impl_UndoProvider, Record<never, never>>;
  "com.intellij.unresolvedMergeCheckProvider": ExtensionPoint<Required_com_intellij_openapi_vcs_checkin_UnresolvedMergeCheckProvider, Optional_com_intellij_openapi_vcs_checkin_UnresolvedMergeCheckProvider, Record<never, never>>;
  "com.intellij.updateAddedFileProcessor": ExtensionPoint<Required_com_intellij_psi_impl_file_UpdateAddedFileProcessor, Optional_com_intellij_psi_impl_file_UpdateAddedFileProcessor, Record<never, never>>;
  "com.intellij.updateSettingsProvider": ExtensionPoint<Required_com_intellij_openapi_updateSettings_impl_UpdateSettingsProvider, Optional_com_intellij_openapi_updateSettings_impl_UpdateSettingsProvider, Record<never, never>>;
  "com.intellij.updateSettingsUIProvider": ExtensionPoint<Required_com_intellij_openapi_updateSettings_impl_UpdateSettingsUIProvider, Optional_com_intellij_openapi_updateSettings_impl_UpdateSettingsUIProvider, Record<never, never>>;
  "com.intellij.usageFilteringRuleProvider": ExtensionPoint<Required_com_intellij_usages_rules_UsageFilteringRuleProvider, Optional_com_intellij_usages_rules_UsageFilteringRuleProvider, Record<never, never>>;
  "com.intellij.usageGroupingRuleProvider": ExtensionPoint<Required_com_intellij_usages_rules_UsageGroupingRuleProvider, Optional_com_intellij_usages_rules_UsageGroupingRuleProvider, Record<never, never>>;
  "com.intellij.usageTargetProvider": ExtensionPoint<Required_com_intellij_usages_UsageTargetProvider, Optional_com_intellij_usages_UsageTargetProvider, Record<never, never>>;
  "com.intellij.usageViewElementsListener": ExtensionPoint<Required_com_intellij_usages_impl_UsageViewElementsListener, Optional_com_intellij_usages_impl_UsageViewElementsListener, Record<never, never>>;
  "com.intellij.useScopeOptimizer": ExtensionPoint<Required_com_intellij_psi_search_ScopeOptimizer, Optional_com_intellij_psi_search_ScopeOptimizer, Record<never, never>>;
  "com.intellij.utf8BomOptionProvider": ExtensionPoint<Required_com_intellij_openapi_vfs_encoding_Utf8BomOptionProvider, Optional_com_intellij_openapi_vfs_encoding_Utf8BomOptionProvider, Record<never, never>>;
  "com.intellij.vcs.changeListChangeAssigner": ExtensionPoint<Required_com_intellij_openapi_vcs_changes_ChangeListChangeAssigner, Optional_com_intellij_openapi_vcs_changes_ChangeListChangeAssigner, Record<never, never>>;
  "com.intellij.vcs.changeListDecorator": ExtensionPoint<Required_com_intellij_openapi_vcs_changes_ChangeListDecorator, Optional_com_intellij_openapi_vcs_changes_ChangeListDecorator, Record<never, never>>;
  "com.intellij.vcs.changes.changesViewModifier": ExtensionPoint<Required_com_intellij_openapi_vcs_changes_ChangesViewModifier, Optional_com_intellij_openapi_vcs_changes_ChangesViewModifier, Record<never, never>>;
  "com.intellij.vcs.changes.localCommitExecutor": ExtensionPoint<Required_com_intellij_openapi_vcs_changes_CommitExecutor, Optional_com_intellij_openapi_vcs_changes_CommitExecutor, Record<never, never>>;
  "com.intellij.vcs.checkoutProcessor": ExtensionPoint<Required_com_intellij_openapi_vcs_VcsCheckoutProcessor, Optional_com_intellij_openapi_vcs_VcsCheckoutProcessor, Record<never, never>>;
  "com.intellij.vcs.codeVisionLanguageContext": ExtensionPoint<Required_com_intellij_codeInsight_hints_VcsCodeVisionLanguageContext, Optional_com_intellij_codeInsight_hints_VcsCodeVisionLanguageContext, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.vcs.commitMessageInspection": ExtensionPoint<Required_com_intellij_vcs_commit_message_BaseCommitMessageInspection, Optional_com_intellij_vcs_commit_message_BaseCommitMessageInspection, { readonly factoryArgument?: string; readonly factoryClass?: string }>;
  "com.intellij.vcs.commitMessageProvider": ExtensionPoint<Required_com_intellij_openapi_vcs_changes_ui_CommitMessageProvider, Optional_com_intellij_openapi_vcs_changes_ui_CommitMessageProvider, Record<never, never>>;
  "com.intellij.vcs.envCustomizer": ExtensionPoint<Required_com_intellij_openapi_vcs_VcsEnvCustomizer, Optional_com_intellij_openapi_vcs_VcsEnvCustomizer, Record<never, never>>;
  "com.intellij.vcs.fileListenerIgnoredFilesProvider": ExtensionPoint<Required_com_intellij_openapi_vcs_VcsFileListenerIgnoredFilesProvider, Optional_com_intellij_openapi_vcs_VcsFileListenerIgnoredFilesProvider, Record<never, never>>;
  "com.intellij.vcs.shelveSilentlyTitleProvider": ExtensionPoint<Required_com_intellij_openapi_vcs_changes_shelf_ShelveSilentlyTitleProvider, Optional_com_intellij_openapi_vcs_changes_shelf_ShelveSilentlyTitleProvider, Record<never, never>>;
  "com.intellij.vcsAwareCheckoutListener": ExtensionPoint<Required_com_intellij_openapi_vcs_checkout_VcsAwareCheckoutListener, Optional_com_intellij_openapi_vcs_checkout_VcsAwareCheckoutListener, Record<never, never>>;
  "com.intellij.vcsChangesViewRefresher": ExtensionPoint<Required_com_intellij_openapi_vcs_changes_ChangesViewRefresher, Optional_com_intellij_openapi_vcs_changes_ChangesViewRefresher, Record<never, never>>;
  "com.intellij.vcsPopupProvider": ExtensionPoint<Required_com_intellij_openapi_vcs_actions_VcsQuickListContentProvider, Optional_com_intellij_openapi_vcs_actions_VcsQuickListContentProvider, Record<never, never>>;
  "com.intellij.vfs.local.fileOperationsHandler": ExtensionPoint<Required_com_intellij_openapi_vfs_LocalFileOperationsHandler, Optional_com_intellij_openapi_vfs_LocalFileOperationsHandler, Record<never, never>>;
  "com.intellij.virtualFileManagerListener": ExtensionPoint<Required_com_intellij_openapi_vfs_VirtualFileManagerListener, Optional_com_intellij_openapi_vfs_VirtualFileManagerListener, Record<never, never>>;
  "com.intellij.virtualFilePreCloseCheck": ExtensionPoint<Required_com_intellij_openapi_vfs_VirtualFilePreCloseCheck, Optional_com_intellij_openapi_vfs_VirtualFilePreCloseCheck, Record<never, never>>;
  "com.intellij.virtualFileQualifiedNameProvider": ExtensionPoint<Required_com_intellij_ide_actions_VirtualFileQualifiedNameProvider, Optional_com_intellij_ide_actions_VirtualFileQualifiedNameProvider, Record<never, never>>;
  "com.intellij.warmupConfigurator": ExtensionPoint<Required_com_intellij_ide_warmup_WarmupConfigurator, Optional_com_intellij_ide_warmup_WarmupConfigurator, Record<never, never>>;
  "com.intellij.webBrowserUrlProvider": ExtensionPoint<Required_com_intellij_ide_browsers_WebBrowserUrlProvider, Optional_com_intellij_ide_browsers_WebBrowserUrlProvider, Record<never, never>>;
  "com.intellij.webHelpProvider": ExtensionPoint<Required_com_intellij_openapi_help_WebHelpProvider, Optional_com_intellij_openapi_help_WebHelpProvider, Record<never, never>>;
  "com.intellij.welcome.projectDetector": ExtensionPoint<Required_com_intellij_openapi_wm_impl_welcomeScreen_ProjectDetector, Optional_com_intellij_openapi_wm_impl_welcomeScreen_ProjectDetector, Record<never, never>>;
  "com.intellij.welcomeScreenCustomization": ExtensionPoint<Required_com_intellij_openapi_wm_WelcomeScreenCustomization, Optional_com_intellij_openapi_wm_WelcomeScreenCustomization, Record<never, never>>;
  "com.intellij.welcomeTabFactory": ExtensionPoint<Required_com_intellij_openapi_wm_WelcomeTabFactory, Optional_com_intellij_openapi_wm_WelcomeTabFactory, Record<never, never>>;
  "com.intellij.wordBoundaryFilter": ExtensionPoint<Required_com_intellij_openapi_editor_actions_WordBoundaryFilter, Optional_com_intellij_openapi_editor_actions_WordBoundaryFilter, { readonly factoryArgument?: string; readonly factoryClass?: string; readonly language: string }>;
  "com.intellij.workspaceModel.customImlComponentNameContributor": ExtensionPoint<Required_com_intellij_platform_workspace_jps_serialization_CustomImlComponentNameContributor, Optional_com_intellij_platform_workspace_jps_serialization_CustomImlComponentNameContributor, Record<never, never>>;
  "com.intellij.workspaceModel.optionalExclusionContributor": ExtensionPoint<Required_com_intellij_workspaceModel_ide_OptionalExclusionContributor, Optional_com_intellij_workspaceModel_ide_OptionalExclusionContributor, Record<never, never>>;
  "com.intellij.writingAccessProvider": ExtensionPoint<Required_com_intellij_openapi_vfs_WritingAccessProvider, Optional_com_intellij_openapi_vfs_WritingAccessProvider, Record<never, never>>;
  "com.intellij.xdebugger.attachHostSettingsProvider": ExtensionPoint<Required_com_intellij_xdebugger_impl_ui_attach_dialog_extensions_XAttachHostSettingsProvider, Optional_com_intellij_xdebugger_impl_ui_attach_dialog_extensions_XAttachHostSettingsProvider, Record<never, never>>;
  "com.intellij.xdebugger.breakpointBehaviorPolicy": ExtensionPoint<Required_com_intellij_xdebugger_XBreakpointBehaviorPolicy, Optional_com_intellij_xdebugger_XBreakpointBehaviorPolicy, Record<never, never>>;
  "com.intellij.xdebugger.configurableProvider": ExtensionPoint<Required_com_intellij_xdebugger_settings_DebuggerConfigurableProvider, Optional_com_intellij_xdebugger_settings_DebuggerConfigurableProvider, Record<never, never>>;
  "com.intellij.xdebugger.dialog.item.presentation.provider": ExtensionPoint<Required_com_intellij_xdebugger_impl_ui_attach_dialog_extensions_XAttachDialogItemPresentationProvider, Optional_com_intellij_xdebugger_impl_ui_attach_dialog_extensions_XAttachDialogItemPresentationProvider, Record<never, never>>;
  "com.intellij.xdebugger.dialog.presentation.provider": ExtensionPoint<Required_com_intellij_xdebugger_impl_ui_attach_dialog_extensions_XAttachDialogPresentationProvider, Optional_com_intellij_xdebugger_impl_ui_attach_dialog_extensions_XAttachDialogPresentationProvider, Record<never, never>>;
  "com.intellij.xdebugger.inlineBreakpointsDisabler": ExtensionPoint<Required_com_intellij_xdebugger_breakpoints_InlineBreakpointsDisabler, Optional_com_intellij_xdebugger_breakpoints_InlineBreakpointsDisabler, Record<never, never>>;
  "com.intellij.xdebugger.inlineValuePopupProvider": ExtensionPoint<Required_com_intellij_xdebugger_impl_inline_InlineValuePopupProvider, Optional_com_intellij_xdebugger_impl_inline_InlineValuePopupProvider, Record<never, never>>;
}
