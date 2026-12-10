import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";

import { supervisorArguments } from "./launch.ts";

const linked = path.join("repositories", "intellij-svelte");

test("a linked framework's server and supervisor are built again", () => {
  assert.deepEqual(
    supervisorArguments({
      mode: "dev",
      server: "host-hot",
      args: ["--sandbox"],
      env: {},
      workspace: linked
    }),
    ["dev", "--server", "host-hot", "--workspace", linked, "--rebuild-server", "--rebuild-self", "--", "--sandbox"]
  );
});

test("a binary the environment names is never built", () => {
  assert.deepEqual(
    supervisorArguments({
      mode: "pages",
      server: "web-hot",
      args: [],
      env: {
        INTELLIJ_SVELTE_WEB_HOT: "web-hot"
      },
      workspace: linked
    }),
    ["pages", "--server", "web-hot", "--workspace", linked, "--rebuild-self", "--"]
  );
});

test("an installed package is never built again", () => {
  assert.deepEqual(
    supervisorArguments({
      mode: "pages",
      server: "web-hot",
      args: [],
      env: {},
      workspace: path.join("app", "node_modules", "intellij-svelte")
    }),
    ["pages", "--server", "web-hot", "--"]
  );
});
