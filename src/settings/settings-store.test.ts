import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { z } from "zod";

import { connectIde } from "#src/ide/connection.js";
import type { Frame } from "#src/messaging/frame.js";
import type { PropertyValue } from "#src/protocol/areas/platform/properties.js";
import { PropertiesMessageType } from "#src/protocol/areas/platform/properties.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MemoryEnd } from "#src/transport/memory.js";
import { localStorage, projectStorage, sessionStorage, StorageScope } from "#src/web-apis/storage/storage.js";

import { defineSettings, SettingsDefaultsError } from "./settings-store.ts";

const schema = z.object({
  isCompact: z.boolean().default(false),
  limit: z.int().min(1).default(10)
});

function startFakeHost() {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const writes: PropertyValue[] = [];
  host.onMessage(PropertiesMessageType.WRITE_PROPERTY, ({ data }) => {
    writes.push(data);
  });
  connectIde(
    createIdeLink({
      transport: pluginEnd,
      onClosed() {}
    })
  );
  return {
    writes,
    stop() {
      localStorage.clear();
      projectStorage.clear();
      sessionStorage.clear();
      connectIde(null);
      host.close();
    }
  };
}

test("settings nobody saved are the schema's defaults", () => {
  const settings = defineSettings({
    schema,
    scope: StorageScope.SESSION
  });
  assert.deepEqual(settings.get(), {
    isCompact: false,
    limit: 10
  });
  assert.equal(settings.get(), settings.get());
});

test("set changes what it names, keeps the rest and saves through the storage of the scope", async () => {
  const { writes, stop } = startFakeHost();
  const settings = defineSettings({
    schema,
    scope: StorageScope.PROJECT
  });
  settings.set({ limit: 3 });
  settings.set({ isCompact: true });
  assert.deepEqual(settings.get(), {
    isCompact: true,
    limit: 3
  });
  assert.equal(projectStorage.getItem("settings"), '{"isCompact":true,"limit":3}');
  await delay(0);
  assert.equal(writes.length, 2);
  assert.ok(writes.every(({ isGlobal }) => isGlobal === false));
  stop();
});

test("the IDE's storage is the default scope, and a key keeps two stores apart", async () => {
  const { writes, stop } = startFakeHost();
  const first = defineSettings({ schema });
  const second = defineSettings({
    schema,
    key: "other"
  });
  first.set({ limit: 2 });
  assert.equal(second.get().limit, 10);
  assert.equal(localStorage.getItem("settings"), '{"isCompact":false,"limit":2}');
  await delay(0);
  assert.ok(writes.every(({ isGlobal }) => isGlobal === true));
  stop();
});

test("a value the schema rejects is not saved", () => {
  const settings = defineSettings({
    schema,
    scope: StorageScope.SESSION
  });
  assert.throws(() => {
    settings.set({ limit: 0 });
  }, z.ZodError);
  assert.equal(settings.get().limit, 10);
  assert.equal(sessionStorage.getItem("settings"), null);
});

test("what is stored in another shape, or is not JSON, falls back to the defaults", () => {
  const settings = defineSettings({
    schema,
    scope: StorageScope.SESSION
  });
  for (const stored of ['{"limit":"many"}', "[1]", "{nope"]) {
    sessionStorage.setItem("settings", stored);
    assert.deepEqual(settings.get(), {
      isCompact: false,
      limit: 10
    });
  }

  sessionStorage.setItem("settings", '{"limit":4,"gone":1}');
  assert.deepEqual(settings.get(), {
    isCompact: false,
    limit: 4
  });
  sessionStorage.clear();
});

test("a listener hears the settings at once and after every set, until it stops", () => {
  const settings = defineSettings({
    schema,
    scope: StorageScope.SESSION
  });
  const heard: number[] = [];
  const stop = settings.subscribe(({ limit }) => heard.push(limit));
  settings.set({ limit: 5 });
  settings.set({ isCompact: true });
  stop();
  settings.set({ limit: 6 });
  assert.deepEqual(heard, [10, 5, 5]);
  sessionStorage.clear();
});

test("a schema with a setting that has no default is refused when the store is defined", () => {
  assert.throws(
    () => defineSettings({ schema: z.object({ token: z.string() }) }),
    (error: Error) => error instanceof SettingsDefaultsError && error.message.includes("every setting needs a default")
  );
});
