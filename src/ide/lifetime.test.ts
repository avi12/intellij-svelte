import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { findFileByPath } from "#src/web-apis/files/handles.js";
import { FileSystemObserver } from "#src/web-apis/files/observer.js";

import { createReleaseScope, runForPluginLifetime } from "./session.ts";

const SETTLE_MILLISECONDS = 500;

/** How many times a watcher made by `start` inside a part hears of a deletion after that part was replaced. */
async function heardAfterRelease(start: (task: () => Promise<void>) => Promise<void>) {
  const folder = await mkdtemp(join(tmpdir(), "lifetime-"));
  const path = join(folder, "watched.txt");
  await writeFile(path, "text");
  let heard = 0;
  const observer = new FileSystemObserver(() => {
    heard += 1;
  });
  const part = createReleaseScope();
  await part.run(() =>
    start(async () => {
      const handle = await findFileByPath(path);
      assert.ok(handle);
      await observer.observe(handle);
    })
  );
  part.release();
  await rm(path);
  await delay(SETTLE_MILLISECONDS);
  observer.disconnect();
  await rm(folder, { recursive: true });
  return heard;
}

test("a part that is replaced stops the watchers it made", async () => {
  assert.equal(await heardAfterRelease(task => task()), 0);
});

test("what runs for the plugin's lifetime keeps watching when the part that started it is replaced", async () => {
  assert.equal(await heardAfterRelease(task => runForPluginLifetime(task)), 1);
});
