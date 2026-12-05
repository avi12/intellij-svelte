import assert from "node:assert/strict";
import { test } from "node:test";

import { createReleaseScope } from "#src/ide/session.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { storageManager } from "./storage-manager.ts";

test("navigator.storage counts the data, and a replaced module's unfinished write is dropped", async () => {
  const ide = await createFakeIde();
  ide.setPlugin();
  const scope = createReleaseScope();
  const root = await storageManager.getDirectory();
  const file = await root.getFileHandle("state.txt", { create: true });
  const writable = await scope.run(() => file.createWritable());
  await writable.write("hello");
  scope.release();
  await assert.rejects(writable.close());
  const read = await file.getFile();
  assert.equal(read.size, 0);
  const { usage, quota } = await storageManager.estimate();
  assert.ok(usage >= 0 && quota > usage);
  await ide.stop();
});
