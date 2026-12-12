import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { ActionGroup } from "#src/pipeline/kinds/actions/action-groups.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";

import { TOOLBAR_WIDGET_CLASS, ToolbarPlacement, toolbarWidgetKind } from "./toolbar.ts";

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

function plan(exported: unknown) {
  return bindKind(toolbarWidgetKind).plan({
    entrypoints: [
      {
        kind: toolbarWidgetKind.kind,
        name: "timer",
        file: "/app/entrypoints/timer.toolbar.svelte"
      }
    ],
    config: CONFIG,
    exportsOf: async () => ({ toolbar: exported })
  });
}

test("a toolbar widget with no options is an action of the host's widget class at the right of the top bar", async () => {
  const planned = await plan(undefined);
  const xml = planned.pluginXml.actions?.join("\n");
  assert.ok(xml?.includes(`<action id="com.example.todo.timer.toolbar" class="${TOOLBAR_WIDGET_CLASS}" text="timer">`));
  assert.ok(xml?.includes(`<add-to-group group-id="${ActionGroup.MAIN_TOOLBAR}" anchor="first"/>`));
  assert.ok(
    planned.entryModule.features?.[0]?.includes('{ id: "com.example.todo.timer.toolbar", component: ToolbarWidget0 }')
  );
});

test("placement picks the group of the top bar, and text names the widget", async () => {
  const planned = await plan({
    placement: ToolbarPlacement.CENTER,
    text: "Pomodoro"
  });
  const xml = planned.pluginXml.actions?.join("\n");
  assert.ok(xml?.includes('text="Pomodoro"'));
  assert.ok(xml?.includes(`group-id="${ActionGroup.MAIN_TOOLBAR_CENTER}"`));
});

test("an unknown placement names the key", async () => {
  await assert.rejects(plan({ placement: "middle" }), (error: Error) => error.message.includes("placement"));
});
