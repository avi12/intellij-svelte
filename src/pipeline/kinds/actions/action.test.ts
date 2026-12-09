import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { renderEntryModule } from "#src/pipeline/bundle/entry-module.js";
import { renderPluginXml } from "#src/pipeline/descriptor/plugin-xml.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";

import { ActionGroup, GroupAnchor } from "./action-groups.ts";
import {
  ACTION_CLASS,
  ACTION_GROUPS_PROPERTY,
  ACTION_RULES_PROPERTY,
  actionKind,
  TOGGLE_ACTION_CLASS
} from "./action.ts";
import { Keymap } from "./shortcuts.ts";

const PLUGIN_ID = "com.example.todo";
const MANIFEST = {
  id: PLUGIN_ID,
  name: "Todo",
  vendor: {
    name: "Example"
  },
  description: "Keeps a list."
};
const GROUPS = [
  {
    id: "todo",
    text: "Todo",
    parent: ActionGroup.EDITOR_POPUP_MENU
  },
  {
    id: "todo-more",
    text: "More",
    parent: "todo",
    isPopup: false,
    anchor: GroupAnchor.FIRST
  }
];

function fileOf(name: string) {
  return `/app/entrypoints/${name}.action.ts`;
}

function planActions({
  actions,
  config = {}
}: {
  actions: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  config?: Readonly<Record<string, unknown>>;
}) {
  const options = new Map(
    Object.entries(actions).map(([name, action]) => [
      fileOf(name),
      {
        text: name,
        run() {},
        ...action
      }
    ])
  );
  return bindKind(actionKind).plan({
    entrypoints: Object.keys(actions).map(name => ({
      kind: actionKind.kind,
      name,
      file: fileOf(name)
    })),
    config: configSchema.parse({
      manifest: MANIFEST,
      ...config
    }),
    exportsOf: async file => ({ action: options.get(file) })
  });
}

async function xmlOf(parameters: Parameters<typeof planActions>[0]) {
  return renderPluginXml({
    manifest: configSchema.parse({ manifest: MANIFEST }).manifest,
    version: "1.0.0",
    plan: [await planActions(parameters)]
  });
}

test("an action with only text and run goes to the Tools menu under the plugin's id and its name", async () => {
  const xml = await xmlOf({
    actions: {
      greet: {}
    }
  });
  assert.ok(xml.includes(`<action id="${PLUGIN_ID}.greet" class="${ACTION_CLASS}" text="greet">`));
  assert.ok(xml.includes('<add-to-group group-id="ToolsMenu" anchor="last"/>'));
  assert.ok(!xml.includes("<group"));
  assert.ok(!xml.includes("keyboard-shortcut"));
});

test("one shortcut or several each become a keystroke of the default keymap", async () => {
  const xml = await xmlOf({
    actions: {
      one: {
        shortcut: "control alt T"
      },
      two: {
        shortcut: ["control alt U", "alt shift U"]
      }
    }
  });
  for (const keystroke of ["control alt T", "control alt U", "alt shift U"]) {
    assert.ok(xml.includes(`<keyboard-shortcut keymap="$default" first-keystroke="${keystroke}"/>`), keystroke);
  }

  assert.equal(xml.split("<keyboard-shortcut").length, 4);
});

test("a shortcut can name its keymap and take two keystrokes", async () => {
  const xml = await xmlOf({
    actions: {
      one: {
        shortcut: {
          [Keymap.DEFAULT]: "control K, control C",
          [Keymap.MAC_OS]: ["meta alt T"]
        }
      }
    }
  });
  assert.ok(
    xml.includes('<keyboard-shortcut keymap="$default" first-keystroke="control K" second-keystroke="control C"/>')
  );
  assert.ok(xml.includes('<keyboard-shortcut keymap="Mac OS X 10.5+" first-keystroke="meta alt T"/>'));
});

test("a keymap the IDE does not have and a third keystroke are refused", async () => {
  for (const shortcut of [{ "Mac OSX": "meta T" }, "control K, control C, control D"]) {
    await assert.rejects(
      planActions({
        actions: {
          one: {
            shortcut
          }
        }
      })
    );
  }
});

test("a toggle is declared with the host's toggle class, and an icon of the IDE is passed as written", async () => {
  const xml = await xmlOf({
    actions: {
      done: {
        isToggle: true,
        icon: "AllIcons.Actions.Checked"
      }
    }
  });
  assert.ok(
    xml.includes(
      `<action id="${PLUGIN_ID}.done" class="${TOGGLE_ACTION_CLASS}" text="done" icon="AllIcons.Actions.Checked">`
    )
  );
});

test("an icon file is copied into the plugin's resources and named from there", async () => {
  const plan = await planActions({
    actions: {
      add: {
        icon: "assets/add.SVG"
      }
    }
  });
  assert.ok(plan.pluginXml.actions?.[0]?.includes('icon="/icons/add.svg"'));
  assert.deepEqual(plan.hostFiles, {
    "src/main/resources/icons/add.svg": {
      copyFrom: "assets/add.SVG",
      namedBy: fileOf("add")
    },
    "src/main/resources/icons/add_dark.svg": {
      copyFrom: "assets/add_dark.SVG",
      namedBy: fileOf("add"),
      isOptional: true
    }
  });
  await assert.rejects(
    planActions({
      actions: {
        add: {
          icon: "assets/add.txt"
        }
      }
    }),
    (error: Error) => error.message.startsWith(`${fileOf("add")}: the icon "assets/add.txt"`)
  );
});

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
  assert.ok(lines.includes(`import { action as action1 } from "${fileOf("second")}";`));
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
