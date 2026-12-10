import assert from "node:assert/strict";
import { test } from "node:test";

import { devTarget } from "./dev-project.ts";

function own() {
  return "own";
}

function unsearched() {
  return assert.fail("searched");
}

test("installs into the own IDE unless a sandbox is asked for", () => {
  assert.deepEqual(
    devTarget({
      isSandbox: false,
      findPluginsFolder: own
    }),
    {
      kind: "attached",
      pluginsFolder: "own"
    }
  );
  assert.deepEqual(
    devTarget({
      attach: "named",
      isSandbox: false,
      findPluginsFolder: unsearched
    }),
    {
      kind: "attached",
      pluginsFolder: "named"
    }
  );
  assert.deepEqual(
    devTarget({
      isSandbox: true,
      findPluginsFolder: unsearched
    }),
    { kind: "sandbox" }
  );
});
