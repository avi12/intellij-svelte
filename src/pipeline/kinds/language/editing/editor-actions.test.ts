import assert from "node:assert/strict";
import test from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";

import { EDITOR_ACTION_CLASSES, EDITOR_ACTIONS_PROPERTY, editorActionsKind } from "./editor-actions.ts";

const CONFIG = configSchema.parse({
  manifest: {
    id: "com.example.editor-actions",
    name: "Editor actions",
    version: "1.0.0",
    vendor: {
      name: "Example"
    },
    description: "Editor actions."
  }
});

function plan(options: unknown) {
  return bindKind(editorActionsKind).plan({
    entrypoints: [
      {
        kind: "editor-actions",
        name: "toy",
        file: "/app/toy.editor-actions.ts"
      }
    ],
    config: CONFIG,
    exportsOf: async () => ({ editorActions: options })
  });
}

test("editor-actions: only the points of the hooks given are registered, and the host learns the hooks", async () => {
  const { hostProperties, pluginXml, entryModule } = await plan({
    filePatterns: ["*.toy"],
    statements: () => [],
    smartEnter: () => []
  });
  assert.deepEqual(JSON.parse(hostProperties[EDITOR_ACTIONS_PROPERTY] ?? ""), [
    {
      provider: "toy",
      filePatterns: ["*.toy"],
      hooks: ["statements", "smartEnter"]
    }
  ]);
  const xml = (pluginXml.extensions ?? []).join("\n");
  assert.match(xml, new RegExp(`<statementUpDownMover implementation="${EDITOR_ACTION_CLASSES.statements}"/>`, "u"));
  assert.match(
    xml,
    new RegExp(`<lang.smartEnterProcessor language="" implementationClass="${EDITOR_ACTION_CLASSES.smartEnter}"/>`, "u")
  );
  assert.doesNotMatch(xml, /extendWordSelectionHandler|copyPastePreProcessor|joinLinesHandler/u);
  assert.match((entryModule.features ?? []).join("\n"), /editorActionsFeature\(\{ "toy": /u);
});

test("editor-actions: an entrypoint with no hook is refused, naming them", async () => {
  await assert.rejects(plan({ filePatterns: ["*.toy"] }), /give at least one of selectionRanges, statements/u);
});
