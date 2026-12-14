// An installed package has no cargo build of its own: everything it runs must come from the binaries it downloaded, and its
// dev servers must be the ones that run, so edits of the plugin keep swapping with nothing to build or restart.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { downloadedBinaries } from "#scripts/install/fixture.ts";
import { Binary, ensureServerBinary, serverBinary } from "#src/dev/native/processes/binary.js";
import { Addon, addonFileName, executableName } from "#src/native-addon/platform.js";

import { ensureAddonBuild } from "./build.ts";

const folder = mkdtempSync(path.join(tmpdir(), "installed-"));
after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);
const workspace = path.join(folder, "node_modules", "intellij-svelte");
const programs = downloadedBinaries(workspace);

function put(fileName: string) {
  const file = path.join(programs, fileName);
  writeFileSync(file, "");
  return file;
}

function cargo(): never {
  throw new Error("cargo ran");
}

test("runs every dev server the install downloaded, with no cargo", () => {
  for (const name of Object.values(Binary)) {
    const file = put(executableName({ name }));
    const source = {
      name,
      env: {},
      workspace,
      cargo
    };
    assert.equal(ensureServerBinary(source), file);
    assert.equal(serverBinary(source), file);
  }
});

test("loads the build's addon from the downloaded binaries, with no cargo", () => {
  const file = put(addonFileName({ addon: Addon.TOOLCHAIN }));
  assert.equal(
    ensureAddonBuild({
      addon: Addon.TOOLCHAIN,
      env: {},
      workspace,
      cargo
    }),
    file
  );
});
