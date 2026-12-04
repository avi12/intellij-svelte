import assert from "node:assert/strict";
import { test } from "node:test";

import { createFakeIde } from "#src/testing/fake-ide.js";

import { storage } from "./chrome-storage.ts";
import { StorageAreaName } from "./enums.ts";
import { sessionStorage } from "./storage.ts";

test("an area keeps JSON values over the web storage of its scope and tells what changed", async () => {
  const ide = await createFakeIde();
  const heard: unknown[] = [];
  storage.onChanged.addListener((changes, areaName) => heard.push([areaName, changes]));
  await storage.session.set({
    count: 1,
    list: ["a"],
    skipped: undefined
  });
  await storage.session.set({ count: 1 });
  assert.equal(sessionStorage.getItem("count"), "1");
  assert.deepEqual(await storage.session.get("count"), { count: 1 });
  assert.deepEqual(
    await storage.session.get({
      count: 0,
      other: 2
    }),
    {
      count: 1,
      other: 2
    }
  );
  assert.deepEqual(await storage.session.getKeys(), ["count", "list"]);
  assert.equal(await storage.session.getBytesInUse("count"), 6);
  sessionStorage.setItem("plain", "not json");
  assert.deepEqual(await storage.session.get(["plain"]), { plain: "not json" });
  await storage.session.remove(["count", "plain"]);
  await storage.session.clear();
  assert.deepEqual(await storage.session.get(), {});
  assert.deepEqual(heard[0], [
    StorageAreaName.SESSION,
    {
      count: {
        newValue: 1
      },
      list: {
        newValue: ["a"]
      }
    }
  ]);
  assert.equal(heard.length, 4);
  await ide.stop();
});

test("a persistent area writes one whole value for one call", async () => {
  const ide = await createFakeIde();
  const { properties } = ide.keepStorage();
  await storage.project.set({
    first: 1,
    second: 2
  });
  await ide.settle();
  assert.equal(properties.get("intellij-svelte.storage"), '{"first":"1","second":"2"}');
  await storage.project.clear();
  await ide.stop();
});
