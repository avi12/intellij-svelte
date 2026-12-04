import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { Addon, ADDON_TARGETS, cargoArtifactName } from "#src/native-addon/platform.js";

import { missingPrebuilt } from "./prebuilt.ts";

const WORKFLOW = readFileSync(new URL("../../.github/workflows/native-addons.yml", import.meta.url), "utf8");
const PLATFORMS = ["win32", "darwin", "linux"] as const;

test("CI builds every target and both addons, under the names the package looks for", () => {
  const targets = [...WORKFLOW.matchAll(/^ +- target: (\S+)$/gmu)].map(([, target]) => target);
  assert.deepEqual(targets, [...ADDON_TARGETS]);

  for (const addon of Object.values(Addon)) {
    assert.match(WORKFLOW, new RegExp(`--package ${addon.name}\\b`, "u"));
  }

  const libraries = [...WORKFLOW.matchAll(/target: (\w+)-\S+[\s\S]*?prefix: (\S+)\n +suffix: (\S+)/gu)];
  assert.equal(libraries.length, ADDON_TARGETS.length);
  for (const [, system, prefix = "", suffix] of libraries) {
    const platform = PLATFORMS.find(name => name === system);
    assert.ok(platform);
    assert.equal(`${prefix.replaceAll('"', "")}runtime_addon${suffix}`, cargoArtifactName({ platform }));
  }
});

test("names every addon file a release still lacks", () => {
  const directory = mkdtempSync(path.join(tmpdir(), "prebuilt-"));
  try {
    assert.equal(missingPrebuilt(directory).length, ADDON_TARGETS.length * Object.keys(Addon).length);
    writeFileSync(path.join(directory, "toolchain-addon.linux-x64.node"), "");
    const missing = missingPrebuilt(directory);
    assert.ok(!missing.includes("toolchain-addon.linux-x64.node"));
    assert.ok(missing.includes("runtime-addon.linux-x64.node"));
  } finally {
    rmSync(directory, {
      recursive: true,
      force: true
    });
  }
});
