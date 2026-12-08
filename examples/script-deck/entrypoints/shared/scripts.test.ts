import assert from "node:assert/strict";
import { test } from "node:test";

import { matching, scriptsOf, tailOf } from "./scripts.ts";

const MANIFEST = JSON.stringify({
  scripts: {
    dev: "vite",
    "test:unit": "node --test",
    "bad; rm": "echo"
  }
});

test("scriptsOf keeps the scripts with plain names", () => {
  assert.deepEqual(
    scriptsOf(MANIFEST).map(({ name }) => name),
    ["dev", "test:unit"]
  );
});

test("scriptsOf gives nothing for text that is not a manifest", () => {
  assert.deepEqual(scriptsOf("{"), []);
  assert.deepEqual(scriptsOf("[]"), []);
});

test("matching looks in names and commands", () => {
  const found = matching({
    scripts: scriptsOf(MANIFEST),
    query: "VITE"
  });
  assert.deepEqual(
    found.map(({ name }) => name),
    ["dev"]
  );
});

test("tailOf keeps the last lines", () => {
  const tail = tailOf({
    text: "a\nb\nc",
    lines: 2
  });
  assert.equal(tail, "b\nc");
});
