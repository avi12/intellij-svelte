import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { WORKSPACE } from "#src/dev/native/processes/binary.js";

import { copyAddons } from "./building/build.ts";
import { watchAddonBuild } from "./building/dev-watch.ts";
import { installAddon } from "./current.ts";
import { flushSchema } from "./exports.ts";
import { onAddonSwap, runtimeAddon } from "./index.ts";
import { loadAddonFile, loadHashedCopy, RUNTIME_ADDON } from "./load.ts";
import { addonFileName, cargoArtifactName, PREBUILT_DIRECTORY } from "./platform.ts";

const folder = mkdtempSync(path.join(tmpdir(), "runtime-addon-"));
after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);

/** Stands in for `process.dlopen`: a fixture's text is the version its addon reports. */
function openFixture(file: string) {
  const version = readFileSync(file, "utf8");
  return {
    addonVersion: () => version,
    cssRegistry: () => "",
    declarationProblem: () => null,
    declarationWarning: () => null,
    checkStylesheet: () => null,
    matchMedia: () => null,
    StyleEngine: class {
      version() {
        return version;
      }
    }
  };
}

test("swaps a rebuilt addon in and tells the listeners", () => {
  const artifact = path.join(folder, "target", cargoArtifactName());
  const cacheDir = path.join(folder, "cache");
  mkdirSync(path.dirname(artifact), { recursive: true });
  writeFileSync(artifact, "A");
  const addonWatch = watchAddonBuild({
    artifact,
    kind: RUNTIME_ADDON,
    install: installAddon,
    cacheDir,
    open: openFixture
  });
  const heard: string[] = [];
  const stop = onAddonSwap(addon => heard.push(addon.addonVersion()));
  assert.equal(runtimeAddon().addonVersion(), "A");
  assert.equal(addonWatch.check(), false, "an unchanged build is not swapped");

  writeFileSync(artifact, "B");
  assert.equal(addonWatch.check(), true);
  assert.deepEqual(heard, ["B"]);
  assert.equal(runtimeAddon().addonVersion(), "B");
  assert.equal(readdirSync(cacheDir).length, 2, "each build loads from its own copy");

  stop();
  addonWatch.close();
});

test("keeps the previous addon when a rebuild does not load", () => {
  const artifact = path.join(folder, "broken", cargoArtifactName());
  mkdirSync(path.dirname(artifact), { recursive: true });
  writeFileSync(artifact, "C");
  const addonWatch = watchAddonBuild({
    artifact,
    kind: RUNTIME_ADDON,
    install: installAddon,
    cacheDir: path.join(folder, "broken-cache"),
    open: file => (readFileSync(file, "utf8") === "C" ? openFixture(file) : {})
  });
  writeFileSync(artifact, "D");
  assert.equal(addonWatch.check(), false);
  assert.equal(runtimeAddon().addonVersion(), "C");
  addonWatch.close();
});

test("names the file whose exports are not the addon's", () => {
  const file = path.join(folder, "foreign.node");
  writeFileSync(file, "");
  assert.throws(
    () =>
      loadAddonFile({
        file,
        kind: RUNTIME_ADDON,
        open: () => ({})
      }),
    /foreign\.node is not the runtime addon \(addonVersion is not a function/
  );
});

test("copies the prebuilt addons beside the bundle and builds this machine's when missing", () => {
  const workspace = path.join(folder, "workspace");
  mkdirSync(path.join(workspace, PREBUILT_DIRECTORY), { recursive: true });
  writeFileSync(path.join(workspace, "Cargo.toml"), "");
  writeFileSync(path.join(workspace, PREBUILT_DIRECTORY, "runtime-addon.linux-arm64.node"), "prebuilt");
  const built = path.join(workspace, "target", "release", cargoArtifactName());
  const outDir = path.join(folder, "app");
  const copied = copyAddons({
    outDir,
    env: {},
    workspace,
    cargo() {
      mkdirSync(path.dirname(built), { recursive: true });
      writeFileSync(built, "host");
      return { status: 0 };
    }
  });
  const host = `${process.platform}-${process.arch}`;
  assert.deepEqual(new Set(copied), new Set(["linux-arm64", host]));
  assert.equal(
    readFileSync(path.join(outDir, "native", addonFileName()), "utf8"),
    host === "linux-arm64" ? "prebuilt" : "host"
  );
});

const realBuild = path.join(WORKSPACE, "target", "release", cargoArtifactName());

test(
  "loads the real addon cargo built",
  { skip: !existsSync(realBuild) && "no release build of runtime-addon" },
  () => {
    const { addon } = loadHashedCopy({
      file: realBuild,
      kind: RUNTIME_ADDON,
      // Outside the folder the tests remove: Windows locks a loaded library until the process ends
      cacheDir: path.join(tmpdir(), "intellij-svelte-addon-test")
    });
    assert.match(addon.addonVersion(), /^\d+\.\d+\.\d+$/);
    const engine = new addon.StyleEngine();
    engine.setStylesheet("a.css", "label { color: red }");
    engine.apply(
      JSON.stringify([
        {
          op: "create",
          id: 0,
          tag: "label"
        },
        {
          op: "surface",
          surface: "tool",
          children: [0]
        }
      ])
    );
    assert.deepEqual(flushSchema.parse(engine.flush()).styles, [
      {
        id: 0,
        style: '{"color":"#ff0000"}'
      }
    ]);
    assert.throws(() => engine.apply('[{"op":"create","id":1,"tag":"label","extra":true}]'), /unknown field/u);
  }
);
