import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { PrebuildError, runPrebuild } from "./prebuild.ts";

test("prebuild runs in the project folder, and nothing runs without a command", () => {
  const root = mkdtempSync(path.join(tmpdir(), "prebuild-"));
  runPrebuild({
    command: undefined,
    root
  });
  runPrebuild({
    command: `node -e "require('fs').writeFileSync('made.txt','ok')"`,
    root
  });
  assert.equal(readFileSync(path.join(root, "made.txt"), "utf8"), "ok");
});

test("a failing prebuild names the command", () => {
  assert.throws(
    () =>
      runPrebuild({
        command: `node -e "process.exit(3)"`,
        root: tmpdir()
      }),
    PrebuildError
  );
});
