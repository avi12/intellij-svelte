import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { connectIde, IdeNotConnectedError } from "#src/ide/connection.js";
import type { Frame } from "#src/messaging/frame.js";
import type { PropertyKey, PropertyValue } from "#src/protocol/areas/platform/properties.js";
import { PropertiesMessageType } from "#src/protocol/areas/platform/properties.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { applyPropertyChange, localStorage, Storage, StorageScope, syncStorage } from "./storage.ts";

function startFakeHost(stored: string | null) {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const plugin = createIdeLink({
    transport: pluginEnd,
    onClosed() {}
  });
  const reads: PropertyKey[] = [];
  const writes: PropertyValue[] = [];
  host.onMessage(PropertiesMessageType.READ_PROPERTY, ({ data }) => {
    reads.push(data);
    return stored;
  });
  host.onMessage(PropertiesMessageType.WRITE_PROPERTY, ({ data }) => {
    writes.push(data);
  });
  connectIde(plugin);
  return {
    reads,
    writes,
    stop() {
      connectIde(null);
      host.close();
    }
  };
}

test("a session area is the web's Storage and never reaches the IDE", async () => {
  const { reads, writes, stop } = startFakeHost(null);
  const storage = new Storage(StorageScope.SESSION);
  assert.equal(storage.getItem("missing"), null);
  storage.setItem("first", "1");
  storage.setItem("second", "2");
  storage.setItem("first", "one");
  assert.equal(storage.length, 2);
  assert.equal(storage.getItem("first"), "one");
  assert.equal(storage.key(0), "first");
  assert.equal(storage.key(1), "second");
  assert.equal(storage.key(2), null);
  storage.removeItem("first");
  assert.equal(storage.getItem("first"), null);
  storage.clear();
  assert.equal(storage.length, 0);
  await storage.load();
  await delay(0);
  assert.deepEqual(reads, []);
  assert.deepEqual(writes, []);
  stop();
});

test("a persistent area is read from the IDE once loaded, under the scope's store", async () => {
  const { reads, stop } = startFakeHost(JSON.stringify({ todos: "[]" }));
  const project = new Storage(StorageScope.PROJECT);
  assert.equal(project.getItem("todos"), null);
  await project.load();
  assert.equal(project.getItem("todos"), "[]");
  await new Storage(StorageScope.APPLICATION).load();
  assert.deepEqual(
    reads.map(({ isGlobal }) => isGlobal),
    [false, true]
  );
  stop();
});

test("every change to a persistent area is written back whole", async () => {
  const { writes, stop } = startFakeHost(null);
  const storage = new Storage(StorageScope.APPLICATION);
  storage.setItem("first", "1");
  storage.setItem("second", "2");
  storage.removeItem("first");
  storage.clear();
  await delay(0);
  assert.deepEqual(
    writes.map(({ value }) => value),
    ['{"first":"1"}', '{"first":"1","second":"2"}', '{"second":"2"}', "{}"]
  );
  assert.ok(writes.every(({ isGlobal }) => isGlobal));
  stop();
});

test("what the IDE holds in another shape is left unread", async () => {
  const { stop } = startFakeHost(JSON.stringify({ count: 1 }));
  const storage = new Storage(StorageScope.PROJECT);
  await storage.load();
  assert.equal(storage.length, 0);
  stop();
});

test("a persistent area with no IDE connected throws on a change", () => {
  const storage = new Storage(StorageScope.PROJECT);
  assert.throws(() => {
    storage.setItem("key", "value");
  }, IdeNotConnectedError);
});

test("a change another project made replaces what is held and tells the listeners", () => {
  const { stop } = startFakeHost(null);
  let changes = 0;
  localStorage.onExternalChange(() => {
    changes += 1;
  });
  applyPropertyChange({
    key: "intellij-svelte.storage",
    value: JSON.stringify({ theme: "dark" })
  });
  assert.equal(localStorage.getItem("theme"), "dark");
  assert.equal(changes, 1);
  stop();
});

test("the synced area has a key of its own, so another project's change reaches it and not localStorage", () => {
  const { stop } = startFakeHost(null);
  applyPropertyChange({
    key: "intellij-svelte.storage.sync",
    value: JSON.stringify({ accent: "teal" })
  });
  assert.equal(syncStorage.getItem("accent"), "teal");
  assert.equal(localStorage.getItem("accent"), null);
  stop();
});
