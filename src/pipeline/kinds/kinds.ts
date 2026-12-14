import { actionKind } from "./actions/action.ts";
import { extensionPointKind } from "./api/extension-point.ts";
import { backgroundKind } from "./background.ts";
import { editorTabsKind } from "./cosmetics/editor-tabs.ts";
import { fileIconsKind } from "./cosmetics/file-icons.ts";
import { projectBadgesKind } from "./cosmetics/project-badges.ts";
import { styledThemeKind, themeKind } from "./cosmetics/theme.ts";
import { bindKind } from "./definition.ts";
import type { EntrypointKind } from "./definition.ts";
import { errorReporterKind } from "./error-reporter.ts";
import { EXECUTION_PROVIDER_KINDS } from "./execution/execution-provider-kinds.ts";
import { runConfigurationKind } from "./execution/run-configuration.ts";
import { ideTestKind } from "./execution/tests/ide-test.ts";
import { extensionKind } from "./extension.ts";
import { FEEDING_KINDS } from "./feeding-kinds.ts";
import { EDITING_KINDS } from "./language/editing/editing-kinds.ts";
import { injectionKind } from "./language/injection.ts";
import { hierarchyKind } from "./language/insight/hierarchy.ts";
import { jsonSchemaKind } from "./language/json-schema.ts";
import { LANGUAGE_KINDS } from "./language/language-kinds.ts";
import { spellingKind } from "./language/spelling.ts";
import { indexKind } from "./navigation/file-index.ts";
import { NAVIGATION_KINDS } from "./navigation/navigation-kinds.ts";
import { languageModelToolKind } from "./platform/language-model-tool.ts";
import { uriHandlerKind } from "./platform/uri-handler.ts";
import { buildSystemKind } from "./project/build-system.ts";
import { buildToolKind } from "./project/build-tool.ts";
import { checkinKind } from "./project/checkin.ts";
import { fileTemplateKind } from "./project/file-template.ts";
import { logColumnKind } from "./project/log-column.ts";
import { facetKind } from "./project/model/facet.ts";
import { sdkKind } from "./project/model/sdk.ts";
import { projectTemplateKind } from "./project/project-template.ts";
import { vcsKind } from "./project/vcs.ts";
import { editorKind } from "./views/editor.ts";
import { settingsKind } from "./views/settings.ts";
import { statusBarKind, statusBarSurfaceKind } from "./views/status-bar.ts";
import { toolWindowKind } from "./views/tool-window.ts";
import { toolbarWidgetKind } from "./views/toolbar.ts";
import { treeKind } from "./views/tree.ts";

/**
 * Every kind of entrypoint, in the order their lines appear in `plugin.xml`
 * and the generated entry. A new kind is one module beside this one and one
 * line here; discovery, planning and both generated files only iterate this.
 */
export const KINDS: readonly EntrypointKind[] = [
  bindKind(toolWindowKind),
  bindKind(actionKind),
  bindKind(settingsKind),
  bindKind(editorKind),
  bindKind(backgroundKind),
  bindKind(errorReporterKind),
  bindKind(uriHandlerKind),
  bindKind(languageModelToolKind),
  bindKind(extensionKind),
  bindKind(themeKind),
  bindKind(styledThemeKind),
  ...LANGUAGE_KINDS,
  ...FEEDING_KINDS,
  bindKind(hierarchyKind),
  bindKind(spellingKind),
  bindKind(fileIconsKind),
  bindKind(editorTabsKind),
  bindKind(projectBadgesKind),
  bindKind(statusBarKind),
  bindKind(statusBarSurfaceKind),
  bindKind(toolbarWidgetKind),
  ...EDITING_KINDS,
  ...NAVIGATION_KINDS,
  bindKind(indexKind),
  bindKind(injectionKind),
  bindKind(jsonSchemaKind),
  bindKind(treeKind),
  bindKind(extensionPointKind),
  bindKind(projectTemplateKind),
  bindKind(sdkKind),
  bindKind(facetKind),
  bindKind(fileTemplateKind),
  bindKind(checkinKind),
  bindKind(logColumnKind),
  bindKind(vcsKind),
  bindKind(buildSystemKind),
  bindKind(buildToolKind),
  bindKind(runConfigurationKind),
  bindKind(ideTestKind),
  ...EXECUTION_PROVIDER_KINDS
];
