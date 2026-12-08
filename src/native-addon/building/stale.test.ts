import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { Addon, addonFileName, cargoArtifactName, PREBUILT_DIRECTORY } from "#src/native-addon/platform.js";

import { ensureAddonBuild } from "./build.ts";

const folder = mkdtempSync(path.join(tmpdir(), "addon-stale-"));
after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);

const addon = Addon.TOOLCHAIN;
const PAST_SECONDS = 1_000_000;
const FUTURE_MS = 60_000;

function put({ file, text = "" }: { file: string; text?: string }) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}

/** Sets the file's time, so the test does not depend on the clock's grain. */
function age({ file, isNewer }: { file: string; isNewer: boolean }) {
  const when = isNewer ? new Date(Date.now() + FUTURE_MS) : new Date(PAST_SECONDS);
  utimesSync(file, when, when);
}

/** A workspace of one crate that reads a data file, and a cargo that writes the library and its dep-info. */
function workspaceOf(name: string) {
  const workspace = path.join(folder, name, "native space");
  const sources = {
    manifest: path.join(workspace, "Cargo.toml"),
    lock: path.join(workspace, "Cargo.lock"),
    member: path.join(workspace, "tooling/crates", "a", "Cargo.toml"),
    code: path.join(workspace, "tooling/crates", "a", "src", "lib.rs"),
    data: path.join(folder, name, "generated data", "keys.ts")
  };
  for (const file of Object.values(sources)) {
    put({ file });
    age({
      file,
      isNewer: false
    });
  }

  const built = path.join(workspace, "target", "release", cargoArtifactName({ addon }));
  const runs: number[] = [];
  function build() {
    return ensureAddonBuild({
      addon,
      env: {},
      workspace,
      cargo() {
        runs.push(runs.length);

        // As cargo does, a library that is current already is left as it is
        if (runs.length === 1) {
          put({ file: built });
          const listed = [sources.code, sources.data].map(file => file.replaceAll(" ", "\\ ")).join(" ");
          put({
            file: path.join(path.dirname(built), `${path.parse(built).name}.d`),
            text: `${built.replaceAll(" ", "\\ ")}: ${listed}\n`
          });
        }

        return { status: 0 };
      }
    });
  }

  return {
    workspace,
    sources,
    built,
    runs,
    build
  };
}

test("builds when missing, and not again while nothing it was made from changed", () => {
  const { built, runs, build } = workspaceOf("current");
  assert.equal(build(), built);
  assert.equal(build(), built);
  assert.equal(runs.length, 1);
});

for (const changed of ["code", "data", "manifest", "lock", "member"] as const) {
  test(`rebuilds after a change of the ${changed}`, () => {
    const { sources, runs, build } = workspaceOf(changed);
    build();
    age({
      file: sources[changed],
      isNewer: true
    });
    build();
    assert.equal(runs.length, 2);
  });
}

test("rebuilds when a source it was made from is gone", () => {
  const { sources, runs, build } = workspaceOf("gone");
  build();
  rmSync(sources.data);
  build();
  assert.equal(runs.length, 2);
});

test("uses the prebuilt addon with no cargo, and the local build once there is one", () => {
  const { workspace, built, runs, build } = workspaceOf("prebuilt");
  const prebuilt = path.join(workspace, PREBUILT_DIRECTORY, addonFileName({ addon }));
  put({ file: prebuilt });
  assert.equal(build(), prebuilt);
  assert.equal(runs.length, 0);

  put({ file: built });
  assert.equal(build(), built);
});

test("leaves a stale build alone where cargo must not run", () => {
  const { workspace, sources, built, build } = workspaceOf("installed");
  build();
  age({
    file: sources.code,
    isNewer: true
  });
  const found = ensureAddonBuild({
    addon,
    env: {},
    workspace,
    isStaleRebuilt: false,
    cargo() {
      throw new Error("cargo ran");
    }
  });
  assert.equal(found, built);
});
