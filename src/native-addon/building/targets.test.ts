import assert from "node:assert/strict";
import { test } from "node:test";

import { ADDON_TARGETS } from "#src/native-addon/platform.js";

import { missingTargets } from "./build.ts";

test("a build with every platform's addon lacks none", () => {
  assert.deepEqual(missingTargets(ADDON_TARGETS), []);
});

test("a build made with this machine's addon alone lacks the other platforms", () => {
  assert.deepEqual(
    missingTargets(["win32-x64"]),
    ADDON_TARGETS.filter(target => target !== "win32-x64")
  );
});
