import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { untar } from "#scripts/install/install-binaries.mjs";
import { Binary } from "#src/dev/native/processes/binary.js";
import { Addon, ADDON_TARGETS, cargoArtifactName } from "#src/native-addon/platform.js";

import { writeArchive } from "./archives.ts";
import { ARCHIVE_DIRECTORY, archiveFileNames, archiveName, binariesManifest, releaseFiles } from "./layout.ts";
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

test("packs a target's binaries at the archive's root, as the install unpacks them", () => {
  const from = path.join(folder, "built");
  mkdirSync(from);
  for (const name of archiveFileNames("linux-arm64")) {
    writeFileSync(path.join(from, name), name);
  }

  const archive = path.join(folder, "out", "linux-arm64.tgz");
  writeArchive({
    target: "linux-arm64",
    from,
    staging: path.join(folder, "staging"),
    archive
  });
  const files = untar(readFileSync(archive));
  assert.deepEqual([...files.keys()].toSorted(), archiveFileNames("linux-arm64").toSorted());
  assert.equal(files.get("svelte-hot")?.toString(), "svelte-hot");
});

test("binaries.json lists the archive of all six targets with its checksum", () => {
  const version = "1.2.3";
  for (const target of ADDON_TARGETS) {
    const file = path.join(
      folder,
      ARCHIVE_DIRECTORY,
      archiveName({
        target,
        version
      })
    );
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, target);
  }

  const { assets } = binariesManifest({
    directory: folder,
    version
  });
  assert.deepEqual(Object.keys(assets), [...ADDON_TARGETS]);
  assert.partialDeepStrictEqual(assets["linux-x64"], {
    file: "intellij-svelte-linux-x64-1.2.3.tgz",
    size: "linux-x64".length
  });
  assert.match(assets["linux-x64"]?.sha256 ?? "", /^[\da-f]{64}$/u);
});
