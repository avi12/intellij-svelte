import assert from "node:assert/strict";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

import { createFakeIde } from "#src/testing/fake-ide.js";

import { WindowState } from "./enums.ts";
import { tabs } from "./tabs.ts";
import type { Tab } from "./types.ts";
import { windows } from "./windows.ts";

test("tabs: create, query, update and remove", async () => {
  const ide = await createFakeIde();
  const first = await tabs.create({ url: pathToFileURL("/project/a.ts").href });
  const second = await tabs.create({
    url: "/project/b.ts",
    active: false,
    pinned: true
  });
  assert.equal(first.title, "a.ts");
  const matched = await tabs.query({ url: "file:*b.ts" });
  assert.deepEqual(
    matched.map(({ id }) => id),
    [second.id]
  );
  const selected = await tabs.update(second.id, { active: true });
  assert.equal(selected.active, true);
  const unpinned = await tabs.update({ pinned: false });
  assert.equal(unpinned.id, second.id);
  await tabs.reload(first.id);
  assert.deepEqual(ide.tabs.reloaded, [first.id]);
  await tabs.remove(first.id);
  await assert.rejects(tabs.get(first.id), /No tab with id/);
  await assert.rejects(
    // @ts-expect-error The IDE cannot tell which tab plays sound
    tabs.query({ audible: true }),
    TypeError
  );
  await ide.stop();
});

test("tabs and windows: events follow what the IDE does", async () => {
  const ide = await createFakeIde();
  const seen: string[] = [];
  function onCreated({ title }: Tab) {
    seen.push(`created ${title}`);
  }

  function onRemoved(tabId: number) {
    seen.push(`removed ${tabId}`);
  }

  function onFocus(windowId: number) {
    seen.push(`focus ${windowId}`);
  }

  tabs.onCreated.addListener(onCreated);
  tabs.onRemoved.addListener(onRemoved);
  windows.onFocusChanged.addListener(onFocus);
  await ide.settle();
  const tabId = await ide.tabs.open("/project/c.ts");
  await ide.tabs.close(tabId);
  const other = await windows.create({ url: "/work/other" });
  await windows.update(other.id, {
    focused: true,
    state: WindowState.MAXIMIZED
  });
  await ide.settle();
  assert.deepEqual(seen, ["created c.ts", `removed ${tabId}`, `focus ${other.id}`]);
  const focused = await windows.getLastFocused();
  assert.equal(focused.state, WindowState.MAXIMIZED);
  const current = await windows.getCurrent({ populate: true });
  assert.deepEqual(current.tabs, []);
  await windows.remove(other.id);
  const remaining = await windows.getAll();
  assert.equal(remaining.length, 1);
  tabs.onCreated.removeListener(onCreated);
  tabs.onRemoved.removeListener(onRemoved);
  windows.onFocusChanged.removeListener(onFocus);
  await ide.stop();
});
