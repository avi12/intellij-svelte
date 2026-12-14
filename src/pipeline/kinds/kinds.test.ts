import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { cssPropertiesKind } from "#src/pipeline/kinds/language/insight/css-properties.js";
import { valuesKind } from "#src/pipeline/kinds/language/insight/values.js";

import { actionKind } from "./actions/action.ts";
import { extensionPointKind } from "./api/extension-point.ts";
import { backgroundKind } from "./background.ts";
import { editorTabsKind } from "./cosmetics/editor-tabs.ts";
import { fileIconsKind } from "./cosmetics/file-icons.ts";
import { projectBadgesKind } from "./cosmetics/project-badges.ts";
import { styledThemeKind, themeKind } from "./cosmetics/theme.ts";
import { bindKind } from "./definition.ts";
import { errorReporterKind } from "./error-reporter.ts";
import { EXECUTION_PROVIDER_KINDS } from "./execution/execution-provider-kinds.ts";
import { runConfigurationKind } from "./execution/run-configuration.ts";
import { ideTestKind } from "./execution/tests/ide-test.ts";
import { extensionKind } from "./extension.ts";
import { KINDS } from "./kinds.ts";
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

const CONFIG = configSchema.parse({
  manifest: {
    id: "com.example.todo",
    name: "Todo",
    vendor: {
      name: "Example"
    },
    description: "Keeps a list."
  }
});

test("the registry lists every kind once, each naming its entrypoints by a `name` group", () => {
  const names = KINDS.map(kind => kind.kind);
  assert.deepEqual(names, [
    toolWindowKind.kind,
    actionKind.kind,
    settingsKind.kind,
    editorKind.kind,
    backgroundKind.kind,
    errorReporterKind.kind,
    uriHandlerKind.kind,
    languageModelToolKind.kind,
    extensionKind.kind,
    themeKind.kind,
    styledThemeKind.kind,
    ...LANGUAGE_KINDS.map(kind => kind.kind),
    valuesKind.kind,
    cssPropertiesKind.kind,
    hierarchyKind.kind,
    spellingKind.kind,
    fileIconsKind.kind,
    editorTabsKind.kind,
    projectBadgesKind.kind,
    statusBarKind.kind,
    statusBarSurfaceKind.kind,
    toolbarWidgetKind.kind,
    ...EDITING_KINDS.map(kind => kind.kind),
    ...NAVIGATION_KINDS.map(kind => kind.kind),
    indexKind.kind,
    injectionKind.kind,
    jsonSchemaKind.kind,
    treeKind.kind,
    extensionPointKind.kind,
    projectTemplateKind.kind,
    sdkKind.kind,
    facetKind.kind,
    fileTemplateKind.kind,
    checkinKind.kind,
    logColumnKind.kind,
    vcsKind.kind,
    buildSystemKind.kind,
    buildToolKind.kind,
    runConfigurationKind.kind,
    ideTestKind.kind,
    ...EXECUTION_PROVIDER_KINDS.map(kind => kind.kind)
  ]);
  assert.equal(new Set(names).size, names.length);
  for (const { kind, pattern, indexFile } of KINDS) {
    assert.ok(pattern.source.includes("(?<name>"), kind);
    assert.match(indexFile, /^index\.\w+$/u, kind);
  }
});

test("a kind with no entrypoints adds nothing that names a file or a host class", () => {
  for (const kind of KINDS) {
    const { pluginXml, entryModule, hostProperties, devOpenHint } = kind.contribute([]);
    assert.deepEqual(pluginXml.extensions ?? [], [], kind.kind);
    assert.deepEqual(pluginXml.actions ?? [], [], kind.kind);
    assert.deepEqual(entryModule.imports ?? [], [], kind.kind);
    assert.deepEqual(entryModule.features ?? [], [], kind.kind);
    assert.deepEqual(hostProperties, {}, kind.kind);
    assert.equal(devOpenHint, undefined, kind.kind);
  }
});

test("a kind plans each entrypoint from the options its file exports, defaults filled in", async () => {
  const file = "/app/entrypoints/todo.toolwindow.svelte";
  const plan = await bindKind(toolWindowKind).plan({
    entrypoints: [
      {
        kind: toolWindowKind.kind,
        name: "todo",
        file
      }
    ],
    config: CONFIG,
    exportsOf: async () => ({})
  });
  assert.equal(plan.kind, toolWindowKind.kind);
  assert.equal(plan.devOpenHint, "todo");
  assert.ok(plan.pluginXml.extensions?.[0]?.includes('id="todo" anchor="right"'));
  assert.deepEqual(plan.entryModule.definition, ['toolWindows: { "todo": ToolWindow0 }']);
});

test("options that do not fit the schema fail the plan, naming the file", async () => {
  const file = "/app/entrypoints/greet.action.ts";
  await assert.rejects(
    bindKind(actionKind).plan({
      entrypoints: [
        {
          kind: actionKind.kind,
          name: "greet",
          file
        }
      ],
      config: CONFIG,
      exportsOf: async () => ({
        action: {
          text: ""
        }
      })
    }),
    (error: Error) => error.message.startsWith(`${file}: `)
  );
});

test("a kind the build needs no options of is planned without loading its file", async () => {
  const file = "/app/entrypoints/background.ts";
  const plan = await bindKind(backgroundKind).plan({
    entrypoints: [
      {
        kind: backgroundKind.kind,
        name: "background",
        file
      }
    ],
    config: CONFIG,
    exportsOf: () => assert.fail("the background was loaded")
  });
  assert.deepEqual(plan.entryModule.definition, ["background"]);
});
