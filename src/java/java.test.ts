import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { USER_CLASSPATH_FILE, USER_CODE_FOLDER } from "#src/pipeline/host/host-contract.js";

import { buildUserCode } from "./build.ts";
import { javaSchema } from "./config.ts";

function accepts(coordinate: string) {
  return javaSchema.safeParse({ dependencies: [coordinate] }).success;
}

test("a dependency names an exact version", () => {
  assert.equal(accepts("org.apache.commons:commons-text:1.15.0"), true);

  for (const moving of ["a:b", "a:b:1.+", "a:b:[1,2)", "a:b:latest.release", "a:b:1.0-SNAPSHOT"]) {
    assert.equal(accepts(moving), false, moving);
  }
});

test("removing the last library drops what a running development host loads", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "java-"));
  const hostDirectory = path.join(root, "out", "host");
  const left = [path.join(hostDirectory, USER_CLASSPATH_FILE), path.join(hostDirectory, USER_CODE_FOLDER, "old.txt")];
  for (const file of left) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, "old");
  }

  await buildUserCode({
    root,
    outDir: "out",
    hostDirectory,
    java: undefined
  });

  assert.deepEqual(
    left.filter(file => existsSync(file)),
    []
  );
  rmSync(root, {
    recursive: true,
    force: true
  });
});
