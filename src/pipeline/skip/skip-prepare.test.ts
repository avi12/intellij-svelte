import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { computePrepareKey } from "#src/toolchain/prepare-key.js";

import { prepareUnlessUnchanged } from "./skip-prepare.ts";

const FLAGS = {
  command: "prepare",
  dev: true
};

/** A stand-in framework, so an edit of the real one while the suite runs never changes a key. */
const FRAMEWORK = mkdtempSync(path.join(tmpdir(), "skip-prepare-framework-"));
writeFileSync(path.join(FRAMEWORK, "package.json"), "{}");
after(() =>
  rmSync(FRAMEWORK, {
    recursive: true,
    force: true
  })
);

function readNonDynamicPoints() {
  return ["com.intellij.toolWindow"];
}

function withPlugin(run: (root: string) => Promise<void> | void) {
  const root = mkdtempSync(path.join(tmpdir(), "skip-prepare-"));
  mkdirSync(path.join(root, "entrypoints"));
  writeFileSync(path.join(root, "entrypoints", "greet.command.ts"), "export const a = 1;\n");
  writeFileSync(path.join(root, "intellij-svelte.config.ts"), "export const config = {};\n");
  // A package file at the root ends the climb for lock files, so the test never reads the repository's
  writeFileSync(path.join(root, "bun.lock"), "");
  return Promise.resolve(run(root)).finally(() => {
    rmSync(root, {
      recursive: true,
      force: true
    });
  });
}

/** A prepare that writes the files a generated host has, and counts its runs. */
function fakePrepare({ root, isFailing = false }: { root: string; isFailing?: boolean }) {
  const counter = { runs: 0 };
  const hostDirectory = path.join(root, ".intellij-svelte", "host");
  async function prepare() {
    counter.runs += 1;

    if (isFailing) {
      throw new Error("prepare failed");
    }

    mkdirSync(path.join(hostDirectory, "src", "main", "resources", "META-INF"), { recursive: true });
    mkdirSync(path.join(hostDirectory, "app"), { recursive: true });
    writeFileSync(path.join(hostDirectory, "src", "main", "resources", "intellij-svelte.properties"), "");
    writeFileSync(path.join(hostDirectory, "src", "main", "resources", "META-INF", "plugin.xml"), "");
    return {
      hostDirectory,
      outDir: ".intellij-svelte",
      sources: {
        root,
        configFile: path.join(root, "intellij-svelte.config.ts"),
        entrypointsDirectory: path.join(root, "entrypoints"),
        alias: {}
      },
      watchFolders: [],
      devOpenHint: undefined,
      properties: {
        pluginName: "demo",
        pluginVersion: "1.0.0",
        pluginSinceBuild: "253"
      }
    };
  }

  return {
    counter,
    prepare
  };
}

test("an unchanged project is prepared once, and its answer comes back the same", () =>
  withPlugin(async root => {
    const { counter, prepare } = fakePrepare({ root });
    const { project: first } = await prepareUnlessUnchanged({
      root,
      flags: FLAGS,
      ide: undefined,
      prepare,
      readNonDynamicPoints,
      frameworkRoot: FRAMEWORK
    });
    const { project: second, nonDynamicPoints } = await prepareUnlessUnchanged({
      root,
      flags: FLAGS,
      ide: undefined,
      prepare,
      readNonDynamicPoints,
      frameworkRoot: FRAMEWORK
    });
    assert.equal(counter.runs, 1);
    assert.deepEqual(second, first);
    assert.deepEqual(nonDynamicPoints, readNonDynamicPoints());
  }));

test("an edit of an entrypoint, of the config, or of a flag prepares again", () =>
  withPlugin(async root => {
    const { counter, prepare } = fakePrepare({ root });
    await prepareUnlessUnchanged({
      root,
      flags: FLAGS,
      ide: undefined,
      prepare,
      readNonDynamicPoints,
      frameworkRoot: FRAMEWORK
    });
    writeFileSync(path.join(root, "entrypoints", "greet.command.ts"), "export const a = 2;\n");
    await prepareUnlessUnchanged({
      root,
      flags: FLAGS,
      ide: undefined,
      prepare,
      readNonDynamicPoints,
      frameworkRoot: FRAMEWORK
    });
    writeFileSync(path.join(root, "intellij-svelte.config.ts"), "export const config = { a: 1 };\n");
    await prepareUnlessUnchanged({
      root,
      flags: FLAGS,
      ide: undefined,
      prepare,
      readNonDynamicPoints,
      frameworkRoot: FRAMEWORK
    });
    await prepareUnlessUnchanged({
      root,
      flags: {
        ...FLAGS,
        "no-hot-fields": true
      },
      ide: undefined,
      prepare,
      readNonDynamicPoints,
      frameworkRoot: FRAMEWORK
    });
    assert.equal(counter.runs, 4);
  }));

test("a different IDE prepares again", () =>
  withPlugin(async root => {
    const { counter, prepare } = fakePrepare({ root });
    const ide = {
      home: "C:/ide",
      build: "WS-1"
    };
    await prepareUnlessUnchanged({
      root,
      flags: FLAGS,
      ide,
      prepare,
      readNonDynamicPoints,
      frameworkRoot: FRAMEWORK
    });
    await prepareUnlessUnchanged({
      root,
      flags: FLAGS,
      ide: {
        ...ide,
        build: "WS-2"
      },
      prepare,
      readNonDynamicPoints,
      frameworkRoot: FRAMEWORK
    });
    assert.equal(counter.runs, 2);
  }));

test("a missing host project prepares again even when nothing else changed", () =>
  withPlugin(async root => {
    const { counter, prepare } = fakePrepare({ root });
    await prepareUnlessUnchanged({
      root,
      flags: FLAGS,
      ide: undefined,
      prepare,
      readNonDynamicPoints,
      frameworkRoot: FRAMEWORK
    });
    rmSync(path.join(root, ".intellij-svelte", "host"), { recursive: true });
    await prepareUnlessUnchanged({
      root,
      flags: FLAGS,
      ide: undefined,
      prepare,
      readNonDynamicPoints,
      frameworkRoot: FRAMEWORK
    });
    assert.equal(counter.runs, 2);
  }));

test("a failed prepare records nothing, and going back to the earlier inputs does not skip the repair", () =>
  withPlugin(async root => {
    const ok = fakePrepare({ root });
    await prepareUnlessUnchanged({
      root,
      flags: FLAGS,
      ide: undefined,
      prepare: ok.prepare,
      readNonDynamicPoints,
      frameworkRoot: FRAMEWORK
    });
    const entry = path.join(root, "entrypoints", "greet.command.ts");
    writeFileSync(entry, "export const a = 2;\n");
    const failing = fakePrepare({
      root,
      isFailing: true
    });
    await assert.rejects(
      prepareUnlessUnchanged({
        root,
        flags: FLAGS,
        ide: undefined,
        prepare: failing.prepare,
        readNonDynamicPoints,
        frameworkRoot: FRAMEWORK
      })
    );
    // The edit is undone: the inputs equal those of the prepare that went through, but the host is half written
    writeFileSync(entry, "export const a = 1;\n");
    await prepareUnlessUnchanged({
      root,
      flags: FLAGS,
      ide: undefined,
      prepare: ok.prepare,
      readNonDynamicPoints,
      frameworkRoot: FRAMEWORK
    });
    assert.equal(ok.counter.runs, 2);
  }));

test("a folder the project reported is part of the key", () =>
  withPlugin(async root => {
    const outside = mkdtempSync(path.join(tmpdir(), "skip-watched-"));
    try {
      writeFileSync(path.join(outside, "lib.jar"), "one");
      const options = {
        root,
        flags: FLAGS,
        ide: undefined,
        watched: [outside]
      };
      const before = computePrepareKey(options);
      writeFileSync(path.join(outside, "lib.jar"), "two");
      assert.notEqual(computePrepareKey(options), before);
      assert.equal(typeof before, "string");
    } finally {
      rmSync(outside, {
        recursive: true,
        force: true
      });
    }
  }));
