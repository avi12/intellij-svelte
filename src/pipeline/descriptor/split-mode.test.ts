import assert from "node:assert/strict";
import { test } from "node:test";

import { splitMode } from "./split-mode.ts";

test("split mode adds the three modules, their points and descriptors", () => {
  const { pluginXml, files, properties } = splitMode({
    pluginId: "com.example.todo",
    pluginXml: "<idea-plugin>\n  <id>com.example.todo</id>\n</idea-plugin>\n"
  });
  assert.match(pluginXml, /<module name="com\.example\.todo\.frontend"\/>/u);
  assert.match(pluginXml, /<extensionPoint name="splitClient"/u);
  assert.ok(pluginXml.endsWith("</idea-plugin>\n"));
  assert.deepEqual(properties, { splitMode: "com.example.todo" });
  assert.deepEqual(Object.keys(files).toSorted(), [
    "src/split/descriptors/com.example.todo.backend.xml",
    "src/split/descriptors/com.example.todo.frontend.xml",
    "src/split/descriptors/com.example.todo.shared.xml",
    "src/split/shared/kotlin/com/avi12/intellijsvelte/split/SplitIds.kt"
  ]);
});
