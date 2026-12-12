import assert from "node:assert/strict";
import { test } from "node:test";

import { fileOf, planActions, PLUGIN_ID, xmlOf } from "./action-fixtures.ts";
import { ACTION_CLASS, ACTION_ICONS_PROPERTY, TOGGLE_ACTION_CLASS } from "./action.ts";
import { Keymap } from "./shortcuts.ts";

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

test("a picture icon names no file: the host draws it from the properties, by action id", async () => {
  const glyph = {
    glyph: {
      fontFamily: "Segoe Fluent Icons",
      codePoint: 0xe700
    }
  };
  const plan = await planActions({
    actions: {
      menu: {
        icon: glyph
      }
    }
  });
  assert.ok(!plan.pluginXml.actions?.[0]?.includes("icon="));
  assert.deepEqual(plan.hostFiles, {});
  const pictures: unknown = JSON.parse(plan.hostProperties[ACTION_ICONS_PROPERTY] ?? "[]");
  assert.deepEqual(pictures, [
    {
      id: `${PLUGIN_ID}.menu`,
      icon: glyph
    }
  ]);
});
