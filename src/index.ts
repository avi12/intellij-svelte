export type { PluginFeature, PluginFeatureContext } from "./app/feature.ts";
export { customEditorsFeature } from "./app/features/custom-editors.ts";
export { settingsPagesFeature } from "./app/features/settings.ts";
export { ProtocolVersionError, runPlugin } from "./app/run-plugin.ts";
export type { PluginDefinition, RunOptions } from "./app/run-plugin.ts";
export { actionIdsFeature, actionNamesFeature } from "./web-apis/commands/own-commands.ts";
export { actionUpdatesFeature } from "./app/features/actions.ts";
export { statusBarWidgetsFeature } from "./ide/ui/status-bar.ts";
export { toolbarWidgetsFeature } from "./ide/ui/toolbar.ts";
export { fileTemplatesFeature } from "./app/features/project/templates/file-templates.ts";
export { projectTemplatesFeature } from "./app/features/project/templates/project-templates.ts";
export { checkinFeature } from "./app/features/project/vcs/checkin.ts";
export { errorReporterFeature } from "./app/features/error-reporter.ts";
export { languageModelToolsFeature } from "./app/features/platform/language-model-tools.ts";
export { uriHandlerFeature } from "./app/features/platform/uri-handler.ts";
export { buildToolsFeature } from "./app/features/project/build-system/build-tools.ts";
export {
  replaceRunConfigurationInDevelopment,
  runConfigurationsFeature
} from "./app/features/execution/run-configurations.ts";
export { ideTestsFeature, replaceIdeTestsInDevelopment } from "./app/features/execution/tests/ide-tests.ts";
