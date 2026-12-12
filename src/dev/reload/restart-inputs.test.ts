import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { noticeRestartInputs, pluginRestartInputs } from "./restart-inputs.ts";

const SETTLE_MS = 300;

test("a changed input is named once, and its neighbours are not", async () => {
  const folder = mkdtempSync(path.join(tmpdir(), "restart-inputs-"));
  const file = path.join(folder, "bun.lock");
  writeFileSync(file, "a");
  await delay(SETTLE_MS);
  const said: string[] = [];
  const watching = noticeRestartInputs({
    inputs: [
      {
        path: file,
        advice: "restart"
      }
    ],
    say: line => said.push(line)
  });
  await delay(SETTLE_MS);
  writeFileSync(path.join(folder, "other"), "b");
  writeFileSync(file, "b");
  await delay(SETTLE_MS);
  writeFileSync(file, "c");
  await delay(SETTLE_MS);
  watching.stop();
  rmSync(folder, {
    recursive: true,
    force: true
  });
  assert.deepEqual(said, [`${file} changed: restart`]);
});

test("neither a dependency of the plugin nor an edit of a crate, which dev applies, asks for a restart", () => {
  const watched = pluginRestartInputs().map(({ path: input }) => input.replaceAll("\\", "/"));
  assert.ok(!watched.some(input => input.endsWith("bun.lock")));
  assert.ok(!watched.some(input => input.endsWith("tooling/crates")));
  assert.ok(!watched.some(input => input.endsWith("native/crates")));
});
