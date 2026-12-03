import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { planExample } from "./plan.ts";

const OLD = new Date("2026-01-01");
const NEW = new Date("2026-02-01");
const NEWEST = new Date("2026-03-01");

const repository = mkdtempSync(path.join(tmpdir(), "example-plan-"));
after(() =>
  rmSync(repository, {
    recursive: true,
    force: true
  })
);

function write({ file, modified }: { file: string; modified: Date }) {
  const target = path.join(repository, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, "");
  utimesSync(target, modified, modified);
}

function labels({ env = {} }: { env?: NodeJS.ProcessEnv } = {}) {
  return planExample({
    repository,
    plugin: "todo",
    devArguments: [],
    env
  }).map(step => step.label);
}

write({
  file: "examples/todo/intellij-svelte.config.ts",
  modified: OLD
});
write({
  file: "src/index.ts",
  modified: OLD
});

test("builds the framework when dist is missing or older than the sources", () => {
  assert.deepEqual(labels(), ["build the framework", "build svelte-hot", "start dev"]);
  write({
    file: "dist/cli/main.js",
    modified: NEW
  });
  assert.deepEqual(labels(), ["build svelte-hot", "start dev"]);
  write({
    file: "src/index.ts",
    modified: NEWEST
  });
  assert.deepEqual(labels(), ["build the framework", "build svelte-hot", "start dev"]);
});

test("builds svelte-hot unless a binary is named", () => {
  assert.ok(labels().includes("build svelte-hot"));
  const named = labels({
    env: {
      INTELLIJ_SVELTE_HOT: "svelte-hot"
    }
  });
  assert.ok(!named.includes("build svelte-hot"));
});

test("passes the dev options on", () => {
  const dev = planExample({
    repository,
    plugin: "examples/todo",
    devArguments: ["--sandbox", "--open", "app"],
    env: {}
  }).at(-1);
  const root = path.join(repository, "examples", "todo");
  assert.deepEqual(dev?.args.slice(1), ["dev", "--root", root, "--sandbox", "--open", "app"]);
});

test("names the examples for an unknown plugin", () => {
  assert.throws(
    () =>
      planExample({
        repository,
        plugin: "missing",
        devArguments: []
      }),
    /pass one of todo/u
  );
});
