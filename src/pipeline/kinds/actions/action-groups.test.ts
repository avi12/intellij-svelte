import assert from "node:assert/strict";
import { test } from "node:test";

import { fileOf, GROUPS, planActions, PLUGIN_ID } from "./action-fixtures.ts";
import { ActionGroup } from "./action-groups.ts";
import { ACTION_GROUPS_PROPERTY } from "./action.ts";

test("the plugin's groups in use are declared once, parents first, and its actions added to them", async () => {
  const plan = await planActions({
    actions: {
      first: {
        group: "todo-more"
      },
      second: {
        group: "todo-more"
      },
      third: {
        group: "todo"
      }
    },
    config: {
      actionGroups: [
        ...GROUPS,
        {
          id: "unused",
          text: "Unused"
        }
      ]
    }
  });
  const lines = plan.pluginXml.actions ?? [];
  const outer = lines.indexOf(`<group id="${PLUGIN_ID}.todo" text="Todo" popup="true">`);
  const inner = lines.indexOf(`<group id="${PLUGIN_ID}.todo-more" text="More" popup="false">`);
  const firstAction = lines.findIndex(line => line.startsWith("<action"));
  assert.ok(outer !== -1 && outer < inner && inner < firstAction, lines.join("\n"));
  assert.equal(lines.filter(line => line.startsWith("<group")).length, 2);
  assert.ok(lines.includes('  <add-to-group group-id="EditorPopupMenu" anchor="last"/>'));
  assert.ok(lines.includes(`  <add-to-group group-id="${PLUGIN_ID}.todo" anchor="first"/>`));
  assert.equal(
    lines.filter(line => line === `  <add-to-group group-id="${PLUGIN_ID}.todo-more" anchor="last"/>`).length,
    2
  );
  assert.deepEqual(plan.hostProperties, { [ACTION_GROUPS_PROPERTY]: "EditorPopupMenu" });
});

test("the host is told every group of the IDE the plugin adds to, external ones included", async () => {
  const plan = await planActions({
    actions: {
      commit: {
        group: "VcsGroups"
      },
      greet: {}
    },
    config: {
      externalActionGroups: ["VcsGroups"]
    }
  });
  assert.deepEqual(plan.hostProperties, { [ACTION_GROUPS_PROPERTY]: "VcsGroups,ToolsMenu" });
});

test("a group nobody declared fails the build, naming the file and the groups there are", async () => {
  await assert.rejects(
    planActions({
      actions: {
        greet: {
          group: "tod"
        }
      },
      config: {
        actionGroups: GROUPS
      }
    }),
    ({ message }: Error) =>
      message.startsWith(`${fileOf("greet")}: there is no action group "tod".`) &&
      message.includes('"todo", "todo-more"') &&
      message.includes('"ToolsMenu"') &&
      message.includes("externalActionGroups")
  );
});

test("groups that repeat an id, shadow a built-in one, sit in themselves or have no parent fail the build", async () => {
  const cases: readonly (readonly [readonly Readonly<Record<string, unknown>>[], RegExp])[] = [
    [[GROUPS[0] ?? {}, GROUPS[0] ?? {}], /lists "todo" twice/u],
    [
      [
        {
          id: ActionGroup.TOOLS_MENU,
          text: "Mine"
        }
      ],
      /"ToolsMenu" is a built-in group/u
    ],
    [
      [
        {
          id: "todo",
          text: "Todo",
          parent: "todo-more"
        },
        {
          id: "todo-more",
          text: "More",
          parent: "todo"
        }
      ],
      /is inside itself/u
    ],
    [
      [
        {
          id: "todo",
          text: "Todo",
          parent: "Nowhere"
        }
      ],
      /parent of the group "todo"\): there is no action group "Nowhere"/u
    ]
  ];
  for (const [actionGroups, expected] of cases) {
    await assert.rejects(
      planActions({
        actions: {
          greet: {
            group: "todo"
          }
        },
        config: {
          actionGroups
        }
      }),
      expected
    );
  }
});

test("an action in several groups is added to each, and the host is told every group of the IDE", async () => {
  const plan = await planActions({
    actions: {
      convert: {
        group: ["EditorPopupMenu", "ProjectViewPopupMenu", "todo"]
      }
    },
    config: {
      actionGroups: GROUPS
    }
  });
  const lines = plan.pluginXml.actions ?? [];
  const added = lines.filter(line => line.includes("<add-to-group") && line.endsWith('anchor="last"/>'));
  assert.ok(
    added.some(line => line.includes('group-id="ProjectViewPopupMenu"')),
    lines.join("\n")
  );
  assert.ok(added.some(line => line.includes('group-id="EditorPopupMenu"')));
  assert.ok(added.some(line => line.includes(`group-id="${PLUGIN_ID}.todo"`)));
  assert.deepEqual(plan.hostProperties, { [ACTION_GROUPS_PROPERTY]: "EditorPopupMenu,ProjectViewPopupMenu" });
});
