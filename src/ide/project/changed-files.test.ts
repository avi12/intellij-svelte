import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { changedFiles } from "./changed-files.ts";

test("a build redoes what changed until it is committed, and hears of removed files", async () => {
  const cwd = await mkdtemp(path.join(tmpdir(), "changed-"));
  const file = path.join(cwd, "a.proto");
  await writeFile(file, "one");
  const options = {
    cwd,
    include: "*.proto",
    stateFile: path.join(cwd, "state.json")
  };

  const first = await changedFiles(options);
  assert.deepEqual(first.changed, [file]);
  const failed = await changedFiles(options);
  assert.deepEqual(failed.changed, [file]);
  await failed.commit();
  assert.deepEqual((await changedFiles(options)).changed, []);

  await rm(file);
  assert.deepEqual((await changedFiles(options)).removed, [file]);
  await rm(cwd, { recursive: true });
});
