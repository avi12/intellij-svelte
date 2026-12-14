import assert from "node:assert/strict";
import { test } from "node:test";

import type { Manifest } from "#src/entrypoints/options.js";
import { ACTION_CLASS, actionKind } from "#src/pipeline/kinds/actions/action.js";
import { backgroundKind, STARTUP_ACTIVITY_CLASS } from "#src/pipeline/kinds/background.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import { KINDS } from "#src/pipeline/kinds/kinds.js";
import { inlaysKind } from "#src/pipeline/kinds/language/insight/inlays.js";
import { TOOL_WINDOW_FACTORY_CLASS, toolWindowKind } from "#src/pipeline/kinds/views/tool-window.js";

import { renderPluginXml } from "./plugin-xml.ts";

const VERSION = "1.2.3";
const MANIFEST: Manifest = {
  id: "com.example.todo",
  name: "Todo",
  vendor: {
    name: "Example"
  },
  description: "Keeps a list.",
  sinceBuild: "253"
};

test("text and attribute values are escaped", () => {
  const xml = renderPluginXml({
    manifest: {
      ...MANIFEST,
      name: 'Tom & "Jerry" <1>'
    },
    version: VERSION,
    plan: [
      bindKind(toolWindowKind).contribute([
        {
          id: 'A<B>&"C"',
          anchor: "right",
          icon: undefined,
          file: "a.panel.svelte"
        }
      ])
    ]
  });
  assert.ok(xml.includes("<name>Tom &amp; &quot;Jerry&quot; &lt;1&gt;</name>"));
  assert.ok(xml.includes('id="A&lt;B&gt;&amp;&quot;C&quot;"'));
});

test("an inlays provider registers the text hints under ids of the plugin's own", () => {
  const xml = renderPluginXml({
    manifest: MANIFEST,
    version: VERSION,
    plan: [
      bindKind(inlaysKind).contribute([
        {
          name: "notes",
          file: "notes.inlay-hints.ts",
          filePatterns: ["*.md"]
        }
      ])
    ]
  });
  assert.ok(xml.includes('language="com.example.todo.hints" providerId="com.example.todo.hints"'));
  assert.ok(xml.includes('handlerId="com.example.todo.hints.open"'));
  assert.ok(!xml.includes("@plugin-id@"));
});

test("a plan with no parts declares the identity and nothing optional", () => {
  const xml = renderPluginXml({
    manifest: MANIFEST,
    version: VERSION,
    plan: KINDS.map(kind => kind.contribute([]))
  });
  assert.ok(xml.includes("<id>com.example.todo</id>"));
  assert.ok(xml.includes(`<version>${VERSION}</version>`));
  assert.ok(xml.includes("<vendor>Example</vendor>"));
  assert.ok(xml.includes('<idea-version since-build="253"/>'));
  for (const absent of ["<actions>", "<toolWindow", "HostStartupActivity", "keyboard-shortcut", "url=", "email="]) {
    assert.ok(!xml.includes(absent), absent);
  }

  assert.ok(xml.endsWith("</idea-plugin>\n"));
});

test("every part the plan has is declared against the host class of its kind", () => {
  const xml = renderPluginXml({
    manifest: {
      ...MANIFEST,
      vendor: {
        name: "Example",
        url: "https://example.com",
        email: "hi@example.com"
      }
    },
    version: VERSION,
    plan: [
      bindKind(toolWindowKind).contribute([
        {
          id: "Todo",
          anchor: "left",
          icon: "/icons/todo.svg",
          file: "todo.panel.svelte"
        }
      ]),
      bindKind(actionKind).contribute([
        {
          id: "com.example.todo.insert",
          text: "Insert",
          description: undefined,
          pluginId: "com.example.todo",
          groupIds: ["ToolsMenu"],
          shortcuts: [
            {
              keymap: "$default",
              first: "control alt T",
              second: undefined
            }
          ],
          groups: [],
          icon: undefined,
          iconFile: undefined,
          isToggle: false,
          file: "insert.command.ts"
        },
        {
          id: "com.example.todo.plain",
          text: "Plain",
          description: "Does it plainly",
          pluginId: "com.example.todo",
          groupIds: ["EditorPopupMenu"],
          shortcuts: [],
          groups: [],
          icon: undefined,
          iconFile: undefined,
          isToggle: false,
          file: "plain.command.ts"
        }
      ]),
      bindKind(backgroundKind).contribute([{ file: "background.ts" }])
    ]
  });
  assert.ok(xml.includes('<vendor url="https://example.com" email="hi@example.com">Example</vendor>'));
  assert.ok(
    xml.includes(
      `<toolWindow id="Todo" anchor="left" icon="/icons/todo.svg" factoryClass="${TOOL_WINDOW_FACTORY_CLASS}"/>`
    )
  );
  assert.ok(xml.includes(`<postStartupActivity implementation="${STARTUP_ACTIVITY_CLASS}"/>`));
  assert.ok(xml.includes(`<action id="com.example.todo.insert" class="${ACTION_CLASS}" text="Insert">`));
  assert.ok(xml.includes('<add-to-group group-id="ToolsMenu" anchor="last"/>'));
  assert.ok(xml.includes('<keyboard-shortcut keymap="$default" first-keystroke="control alt T"/>'));
  assert.ok(xml.includes('text="Plain" description="Does it plainly">'));
  assert.equal(xml.split("<keyboard-shortcut").length, 2);
});
