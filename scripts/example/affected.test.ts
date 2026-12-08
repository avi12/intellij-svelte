import assert from "node:assert/strict";
import { test } from "node:test";

import { affectedExamples } from "./affected.ts";

const examples = ["hello", "todo"];

function affected(files: string[]) {
  return affectedExamples({
    files,
    examples
  });
}

test("a change inside an example reaches that example alone", () => {
  assert.deepEqual(affected(["examples/todo/entrypoints/panel.svelte", "README.md"]), ["todo"]);
});

test("a change of the framework, the host or a build crate reaches every example", () => {
  for (const file of ["src/pipeline/plan.ts", "host/build.gradle.kts", "tooling/crates/toolchain/src/lib.rs"]) {
    assert.deepEqual(affected([file]), examples, file);
  }
});

test("tests, documents and the dev servers reach none", () => {
  const files = ["src/pipeline/discover.test.ts", "docs/a.md", "tooling/crates/host-hot/src/main.rs"];
  assert.deepEqual(affected(files), []);
});
