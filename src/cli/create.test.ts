import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { discoverEntrypoints } from "#src/pipeline/discover.js";

import { createProject, scaffold } from "./create.ts";

test("a new plugin has a tool window the build finds, and a manifest the config accepts", () => {
  const directory = mkdtempSync(path.join(tmpdir(), "intellij-svelte-create-"));
  const target = createProject({
    directory,
    name: "my-plugin"
  });
  const found = discoverEntrypoints(path.join(target, "entrypoints"));
  assert.deepEqual(
    found.map(({ kind, name }) => ({
      kind,
      name
    })),
    [
      {
        kind: "toolWindow",
        name: "my-plugin"
      }
    ]
  );
  assert.match(scaffold({ name: "my-plugin" })["intellij-svelte.config.ts"] ?? "", /"local\.myplugin"/u);
  assert.throws(
    () =>
      createProject({
        directory,
        name: "my-plugin"
      }),
    /already exists/u
  );
});

test("a name that is not lower case words joined by hyphens is refused", () => {
  assert.throws(() => scaffold({ name: "My Plugin" }), /lower case words/u);
});
