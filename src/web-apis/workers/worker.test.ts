import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

import { createReleaseScope } from "#src/ide/session.js";

import { Worker } from "./worker.ts";

test("a worker answers, and a replaced module's worker is terminated", async () => {
  const folder = mkdtempSync(path.join(tmpdir(), "worker-"));
  const script = path.join(folder, "echo.mjs");
  writeFileSync(script, "self.onmessage = ({ data }) => postMessage(`echo ${data}`);");
  const scope = createReleaseScope();
  const worker = scope.run(() => new Worker(pathToFileURL(script)));
  const answered = once(worker, "message");
  worker.postMessage("hi");
  const [event] = await answered;
  assert.ok(event instanceof MessageEvent);
  assert.equal(event.data, "echo hi");
  scope.release();
  await new Promise(resolve => setTimeout(resolve, 500));
  assert.ok(worker.isTerminated);
  rmSync(folder, { recursive: true });
});
