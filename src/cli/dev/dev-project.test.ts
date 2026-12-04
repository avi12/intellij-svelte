import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";

import { devIdeArguments } from "./dev-project.ts";

test("a development run opens the plugin's own folder", () => {
  assert.deepEqual(devIdeArguments({ root: "plugin" }), [path.resolve("plugin")]);
});

test("--open names the project the sandbox opens instead", () => {
  assert.deepEqual(
    devIdeArguments({
      root: "plugin",
      open: "app"
    }),
    [path.resolve("app")]
  );
});
