import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { Binary } from "#src/dev/native/processes/binary.js";
import { Addon, ADDON_TARGETS, cargoArtifactName } from "#src/native-addon/platform.js";

import { platformFileNames, releaseFiles } from "./layout.ts";
import { publishedManifest } from "./pack.ts";
import { writePlatformPackage } from "./platform-packages.ts";
import { missingRelease } from "./prebuilt.ts";

const WORKFLOW = readFileSync(new URL("../../.github/workflows/native-addons.yml", import.meta.url), "utf8");
const PLATFORMS = ["win32", "darwin", "linux"] as const;
const folder = mkdtempSync(path.join(tmpdir(), "release-"));
after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);

test("CI builds every target, addon and program, under the names the package looks for", () => {
  const targets = [...WORKFLOW.matchAll(/^ +- target: (\S+)$/gmu)].map(([, target]) => target);
  assert.deepEqual(targets, [...ADDON_TARGETS]);

  const crates = [...Object.values(Addon).map(addon => addon.name), ...Object.values(Binary)];
  for (const crate of crates) {
    assert.match(WORKFLOW, new RegExp(`--package ${crate}\\b`, "u"));
  }

  const libraries = [...WORKFLOW.matchAll(/target: (\w+)-\S+[\s\S]*?prefix: (\S+)\n +suffix: (\S+)/gu)];
  assert.equal(libraries.length, ADDON_TARGETS.length);
  for (const [, system, prefix = "", suffix] of libraries) {
    const platform = PLATFORMS.find(name => name === system);
    assert.ok(platform);
    assert.equal(`${prefix.replaceAll('"', "")}runtime_addon${suffix}`, cargoArtifactName({ platform }));
  }
});

test("names every file a release still lacks", () => {
  const version = "1.2.3";
  const [first = "", ...rest] = releaseFiles(version);
  assert.equal(rest.length + 1, ADDON_TARGETS.length * 4);
  mkdirSync(path.dirname(path.join(folder, first)), { recursive: true });
  writeFileSync(path.join(folder, first), "");
  assert.deepEqual(
    missingRelease({
      directory: folder,
      version
    }),
    rest
  );
});

test("writes a platform package npm installs only where it runs", () => {
  const from = path.join(folder, "built");
  const directory = path.join(folder, "package");
  mkdirSync(from);
  for (const name of platformFileNames("linux-arm64")) {
    writeFileSync(path.join(from, name), name);
  }

  writePlatformPackage({
    target: "linux-arm64",
    from,
    directory,
    version: "1.2.3"
  });
  const manifest: unknown = JSON.parse(readFileSync(path.join(directory, "package.json"), "utf8"));
  assert.partialDeepStrictEqual(manifest, {
    name: "@intellij-svelte/linux-arm64",
    version: "1.2.3",
    os: ["linux"],
    cpu: ["arm64"],
    libc: ["glibc"]
  });
  assert.equal(readFileSync(path.join(directory, "bin", "svelte-hot"), "utf8"), "svelte-hot");
});

test("names the platform packages in the published manifest only", () => {
  const published: unknown = JSON.parse(
    publishedManifest({
      manifest: '{"name":"intellij-svelte"}',
      version: "1.2.3"
    })
  );
  assert.partialDeepStrictEqual(published, {
    name: "intellij-svelte",
    optionalDependencies: {
      "@intellij-svelte/win32-x64": "1.2.3"
    }
  });
});
