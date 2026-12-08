import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { ensureServerBinary } from "./binary.ts";

const folder = mkdtempSync(path.join(tmpdir(), "svelte-hot-binary-"));
after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);
const executable = process.platform === "win32" ? "svelte-hot.exe" : "svelte-hot";

function workspace(name: string) {
  const root = path.join(folder, name);
  mkdirSync(path.join(root, "target", "release"), { recursive: true });
  writeFileSync(path.join(root, "Cargo.toml"), "");
  return root;
}

test("builds a missing binary once", () => {
  const root = workspace("missing");
  const binary = path.join(root, "target", "release", executable);
  let builds = 0;
  function ensure() {
    return ensureServerBinary({
      env: {},
      workspace: root,
      cargo() {
        builds += 1;
        writeFileSync(binary, "");
        return { status: 0 };
      }
    });
  }

  assert.equal(ensure(), binary);
  assert.equal(ensure(), binary);
  assert.equal(builds, 1);
});

test("says how to get cargo, and that a build failed", () => {
  const root = workspace("failing");
  assert.throws(
    () =>
      ensureServerBinary({
        env: {},
        workspace: root,
        cargo: () => ({
          status: null,
          error: new Error("ENOENT")
        })
      }),
    /rustup\.rs/u
  );
  assert.throws(
    () =>
      ensureServerBinary({
        env: {},
        workspace: root,
        cargo: () => ({ status: 1 })
      }),
    /cargo build --release/u
  );
});

test("never builds in the place of a named binary", () => {
  assert.throws(
    () =>
      ensureServerBinary({
        env: {
          INTELLIJ_SVELTE_HOT: path.join(folder, "absent")
        },
        workspace: workspace("named"),
        cargo: () => assert.fail("built")
      }),
    /INTELLIJ_SVELTE_HOT names it/u
  );
});
