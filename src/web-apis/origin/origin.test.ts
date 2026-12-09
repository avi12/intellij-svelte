import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { test } from "node:test";

import { createReleaseScope } from "#src/ide/session.js";
import { createFakeIde } from "#src/testing/fake-ide.js";
import { dataFolder } from "#src/web-apis/runtime/environment/data-folder.js";

import { caches } from "./cache-storage.ts";

const URL_STORED = "https://example.com/a?x=1";

test("caches keep responses and hold no file once a module is replaced", async () => {
  const ide = await createFakeIde();
  ide.setPlugin();
  const scope = createReleaseScope();
  await scope.run(async () => {
    const cache = await caches.open("v1");
    await cache.put(URL_STORED, new Response("hello"));
  });
  scope.release();
  const hit = await caches.match("https://example.com/a", { ignoreSearch: true });
  assert.equal(await hit?.text(), "hello");
  assert.equal(await caches.match("https://example.com/b"), undefined);
  assert.deepEqual(await caches.keys(), ["v1"]);
  assert.ok(await caches.delete("v1"));
  // Windows refuses to remove an open file
  rmSync(dataFolder("caches"), { recursive: true });
  await ide.stop();
});
