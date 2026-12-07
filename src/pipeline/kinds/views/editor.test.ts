import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import { customEditorOf } from "#src/protocol/areas/editor/custom-editors.js";

import { EDITOR_PROPERTY, editorKind, EditorPlacement } from "./editor.ts";

const CONFIG = configSchema.parse({
  manifest: {
    id: "com.example.table",
    name: "Table",
    vendor: {
      name: "Example"
    },
    description: "Shows tables."
  }
});
const FOLDER = "src/main/kotlin/com/avi12/intellijsvelte/customeditor/editors";

function planEditors(editors: Readonly<Record<string, unknown>>) {
  return bindKind(editorKind).plan({
    entrypoints: Object.keys(editors).map(name => ({
      kind: editorKind.kind,
      name,
      file: `/app/${name}.editor.svelte`
    })),
    config: CONFIG,
    async exportsOf(file) {
      return { editor: Object.entries(editors).find(([name]) => file === `/app/${name}.editor.svelte`)?.[1] };
    }
  });
}

test("an editor gets a provider class named after it, and its options go to the settings", async () => {
  const plan = await planEditors({
    "csv-table": {
      filePatterns: ["*.csv"]
    }
  });
  assert.deepEqual(plan.pluginXml.extensions, [
    '<fileEditorProvider implementation="com.avi12.intellijsvelte.customeditor.editors.CustomEditor_csv_dtable"/>'
  ]);
  assert.deepEqual(JSON.parse(plan.hostProperties[EDITOR_PROPERTY] ?? ""), [
    {
      provider: "csv-table",
      filePatterns: ["*.csv"],
      title: "csv-table",
      placement: EditorPlacement.BESIDE
    }
  ]);
  assert.deepEqual(Object.keys(plan.hostFiles), [`${FOLDER}/CustomEditor_csv_dtable.kt`]);
});

// What `dev` registers again is what changed in the descriptor and the classes: options are in neither
test("an edit of the options changes the settings only, and adding an editor leaves the others' lines alone", async () => {
  const before = await planEditors({
    csv: {
      filePatterns: ["*.csv"]
    }
  });
  const after = await planEditors({
    aaa: {
      filePatterns: ["*.a"]
    },
    csv: {
      filePatterns: ["*.tsv"],
      title: "Table",
      placement: EditorPlacement.REPLACE
    }
  });
  assert.equal(after.pluginXml.extensions?.[1], before.pluginXml.extensions?.[0]);
  const file = `${FOLDER}/CustomEditor_csv.kt`;
  assert.deepEqual(after.hostFiles[file], before.hostFiles[file]);
  assert.notEqual(after.hostProperties[EDITOR_PROPERTY], before.hostProperties[EDITOR_PROPERTY]);
});

test("an editor must say its files", async () => {
  await assert.rejects(planEditors({ csv: undefined }), /defineEditor/u);
  await assert.rejects(
    planEditors({
      csv: {}
    }),
    /filePatterns/u
  );
});

test("a surface names its editor", () => {
  assert.equal(customEditorOf("editor:csv-table:12"), "csv-table");
  assert.equal(customEditorOf("settings:csv"), undefined);
});
