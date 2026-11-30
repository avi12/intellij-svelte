import assert from "node:assert/strict";
import { test } from "node:test";

import { renderProperties } from "./properties-file.ts";

test("plain keys and values are written one per line", () => {
  assert.equal(
    renderProperties({
      notificationGroup: "com.example.todo",
      inlays: "x"
    }),
    "notificationGroup=com.example.todo\ninlays=x\n"
  );
});

test("a backslash, a line break and a leading space are escaped, so JSON survives the round trip", () => {
  const json = JSON.stringify([
    {
      filePatterns: ['a"b.md'],
      description: "one\ntwo"
    }
  ]);
  assert.equal(
    renderProperties({ diagnostics: json }),
    String.raw`diagnostics=[{"filePatterns":["a\\"b.md"],"description":"one\\ntwo"}]` + "\n"
  );
  assert.equal(renderProperties({ key: " a\tb\\" }), "key=\\ a\\tb\\\\\n");
});

test("characters outside ASCII travel as UTF-16 escapes", () => {
  assert.equal(renderProperties({ key: "é ש 😀" }), "key=\\u00e9 \\u05e9 \\ud83d\\ude00\n");
});

test("separators in a key are escaped", () => {
  assert.equal(renderProperties({ "a=b: c": "v" }), "a\\=b\\:\\ c=v\n");
});
