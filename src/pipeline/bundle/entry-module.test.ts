import assert from "node:assert/strict";
import { test } from "node:test";

import { actionKind } from "#src/pipeline/kinds/actions/action.js";
import { backgroundKind } from "#src/pipeline/kinds/background.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import { KINDS } from "#src/pipeline/kinds/kinds.js";
import { toolWindowKind } from "#src/pipeline/kinds/views/tool-window.js";

import { renderEntryModule } from "./entry-module.ts";

test("a plan with no parts still installs the web APIs and starts the plugin", () => {
  const source = renderEntryModule(KINDS.map(kind => kind.contribute([])));
  assert.deepEqual(source.split("\n"), [
    'import { runPlugin } from "intellij-svelte";',
    'import { installWebApis } from "intellij-svelte/web-apis";',
    'import { loadStorage } from "intellij-svelte/web-apis/storage";',
    "installWebApis();",
    "await runPlugin({ toolWindows: {  }, actions: {  }, setup: loadStorage });",
    ""
  ]);
});

test("every part is imported from its file and handed over under its id", () => {
  const source = renderEntryModule([
    bindKind(toolWindowKind).contribute([
      {
        id: "Todo",
        anchor: "right",
        icon: undefined,
        file: String.raw`C:\app\entrypoints\todo.panel.svelte`
      }
    ]),
    bindKind(actionKind).contribute([
      {
        id: "com.example.insert",
        text: "Insert",
        description: undefined,
        pluginId: "com.example",
        groupIds: ["ToolsMenu"],
        shortcuts: [],
        groups: [],
        icon: undefined,
        iconFile: undefined,
        isToggle: false,
        file: "/app/entrypoints/insert.command.ts"
      }
    ]),
    bindKind(backgroundKind).contribute([{ file: "/app/entrypoints/background.ts" }])
  ]);
  const lines = source.split("\n");
  assert.ok(lines.includes('import ToolWindow0 from "C:/app/entrypoints/todo.panel.svelte";'));
  assert.ok(lines.includes('import { action as action0 } from "/app/entrypoints/insert.command.ts";'));
  assert.ok(lines.includes('import { background } from "/app/entrypoints/background.ts";'));
  assert.ok(
    lines.includes(
      'await runPlugin({ toolWindows: { "Todo": ToolWindow0 }, actions: { "com.example.insert": action0.run }, background, features: [actionNamesFeature("com.example"), actionUpdatesFeature({ "com.example.insert": action0.update })], setup: loadStorage });'
    )
  );
});
