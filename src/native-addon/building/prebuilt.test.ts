// An installed package has no cargo build of its own: everything it runs must come from its platform package, and its
// dev servers must be the ones that run, so edits of the plugin keep swapping with nothing to build or restart.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { Binary, ensureServerBinary, serverBinary } from "#src/dev/native/processes/binary.js";
import { Addon, addonFileName, executableName, hostTarget } from "#src/native-addon/platform.js";

import { ensureAddonBuild } from "./build.ts";
import { PLATFORM_PACKAGE_FOLDER, platformPackageName } from "./prebuilt.ts";

const folder = mkdtempSync(path.join(tmpdir(), "installed-"));
after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);
const workspace = path.join(folder, "node_modules", "intellij-svelte");
const platformPackage = path.join(folder, "node_modules", platformPackageName(hostTarget()));
const programs = path.join(platformPackage, PLATFORM_PACKAGE_FOLDER);
mkdirSync(workspace, { recursive: true });
mkdirSync(programs, { recursive: true });
writeFileSync(path.join(platformPackage, "package.json"), "{}");

function put(fileName: string) {
  const file = path.join(programs, fileName);
  writeFileSync(file, "");
  return file;
}

function cargo(): never {
  throw new Error("cargo ran");
}

test("runs every dev server of the platform package, with no cargo", () => {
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

test("loads the build's addon from the platform package, with no cargo", () => {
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
