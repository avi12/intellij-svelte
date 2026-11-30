import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { withBuildLock } from "./build-lock.ts";

test("a second holder of the build lock waits for the first, and the lock is freed after a failure", async () => {
  const folder = mkdtempSync(path.join(tmpdir(), "build-lock-"));
  const lock = path.join(folder, "lock");
  const steps: string[] = [];
  const first = withBuildLock({
    lock,
    async work() {
      steps.push("first starts");
      await delay(250);
      steps.push("first ends");
      throw new Error("broken build");
    }
  });
  const second = withBuildLock({
    lock,
    work: () => steps.push("second")
  });
  await assert.rejects(first, /broken build/u);
  await second;
  assert.deepEqual(steps, ["first starts", "first ends", "second"]);
  assert.equal(existsSync(lock), false);
  rmSync(folder, {
    recursive: true,
    force: true
  });
});

test("a lock left by a process that ended is taken over at once", async () => {
  const folder = mkdtempSync(path.join(tmpdir(), "build-lock-"));
  const lock = path.join(folder, "lock");
  const ended = spawnSync(process.execPath, ["--eval", ""]);
  mkdirSync(lock);
  writeFileSync(path.join(lock, "owner"), String(ended.pid));
  const result = await withBuildLock({
    lock,
    work: () => "built"
  });
  assert.equal(result, "built");
  rmSync(folder, {
    recursive: true,
    force: true
  });
});
