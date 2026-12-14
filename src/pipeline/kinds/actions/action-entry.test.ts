import assert from "node:assert/strict";
import { test } from "node:test";

import { renderEntryModule } from "#src/pipeline/bundle/entry-module.js";

import { fileOf, planActions, PLUGIN_ID } from "./action-fixtures.ts";
import { ACTION_RULES_PROPERTY } from "./action.ts";

test("the entry hands every handler over under its id and tells the app the plugin's id once", async () => {
  const source = renderEntryModule([
    await planActions({
      actions: {
        first: {},
        second: {}
      }
    })
  ]);
  const lines = source.split("\n");
  assert.equal(
    lines.filter(line => line === 'import { actionNamesFeature, actionUpdatesFeature } from "intellij-svelte";').length,
    1
  );
  assert.ok(lines.includes(`import { default as action1 } from "${fileOf("second")}";`));
  assert.ok(
    source.includes(
      `actions: { "${PLUGIN_ID}.first": action0.run, "${PLUGIN_ID}.second": action1.run }, features: [actionNamesFeature("${PLUGIN_ID}"), actionUpdatesFeature({ "${PLUGIN_ID}.first": action0.update, "${PLUGIN_ID}.second": action1.update })]`
    )
  );
});

test("an action with an id of its own keeps it, and the app learns the name behind it", async () => {
  const source = renderEntryModule([
    await planActions({
      actions: {
        next: {
          id: "CodeWalkthrough.NextStep"
        },
        plain: {}
      }
    })
  ]);
  assert.ok(source.includes('"CodeWalkthrough.NextStep": action0.run'));
  assert.ok(
    source.includes(`actionNamesFeature("${PLUGIN_ID}"), actionIdsFeature({"next":"CodeWalkthrough.NextStep"})`)
  );
});

test("enabledWhen reaches the host as one rule per action, by action id", async () => {
  const plan = await planActions({
    actions: {
      convert: {
        enabledWhen: {
          hasEditor: true,
          filePatterns: ["*.svelte"]
        }
      },
      plain: {}
    }
  });
  assert.deepEqual(JSON.parse(plan.hostProperties[ACTION_RULES_PROPERTY] ?? "null"), [
    {
      id: `${PLUGIN_ID}.convert`,
      hasEditor: true,
      filePatterns: ["*.svelte"]
    }
  ]);
});
