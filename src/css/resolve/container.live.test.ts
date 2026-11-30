import assert from "node:assert/strict";
import { test } from "node:test";

import { registerStylesheet } from "#src/css/stylesheet/registry.js";
import { EngineKey, WireKey } from "#src/css/values/properties.js";
import { OpKind } from "#src/protocol/names/ops.js";
import type { Commit } from "#src/protocol/names/ops.js";
import { createOpsHost } from "#src/renderer/ops-host.js";

// A tree in a surface, styled by the real styler: the host reports a container's size as its `resize` event, and
// the descendants' `@container` rules follow it.

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function setup() {
  const commits: Commit[] = [];
  const queue: (() => void)[] = [];
  const host = createOpsHost({
    send: commit => commits.push(commit),
    schedule: flush => queue.push(flush)
  });
  const { renderer } = host;
  const fragment = renderer.createFragment();
  host.bindSurface({
    fragment,
    surface: "tool"
  });
  const box = renderer.createElement("panel");
  box.setAttribute("class", "box");
  const item = renderer.createElement("label");
  item.setAttribute("class", "item");
  renderer.insert(box, item, null);
  renderer.insert(fragment, box, null);
  function settle() {
    while (queue.length > 0) {
      queue.shift()?.();
    }
  }

  // The `style` object last sent for an element, as a plain record so a test can read a key.
  function styleOf(id: number) {
    const sets = commits
      .flatMap(commit => commit.ops)
      .filter(operation => operation.op === OpKind.SET && operation.id === id && operation.name === "style");
    const last = sets.at(-1);
    const value = last && "value" in last ? last.value : undefined;
    return isRecord(value) ? value : {};
  }

  function listens(id: number) {
    return commits
      .flatMap(commit => commit.ops)
      .filter(operation => operation.op === OpKind.LISTEN && operation.id === id && operation.event === "resize")
      .length;
  }

  return {
    host,
    box,
    item,
    settle,
    styleOf,
    listens
  };
}

test("a container is listened to for its size, and its descendants are styled again when it changes", () => {
  registerStylesheet({
    file: "live.css",
    css: `
      .box { container-type: inline-size; container-name: card; gap: 1px }
      .item { padding: 1px }
      @container card (width >= 400px) { .item { padding: 9px } }
    `
  });
  const { host, box, item, settle, styleOf, listens } = setup();
  settle();
  assert.ok(listens(box.native) >= 1, "the host is asked to report the container's size");
  assert.equal(styleOf(box.native)[WireKey.ROW_GAP], 1);
  assert.equal(styleOf(box.native)[EngineKey.CONTAINER_TYPE], undefined, "engine keys stay home");
  assert.equal(styleOf(item.native)[WireKey.PADDING_TOP], 1, "no size yet: the rule is off");

  host.dispatch({
    id: box.native,
    name: "resize",
    payload: {
      width: 500,
      height: 80
    }
  });
  settle();
  assert.equal(styleOf(item.native)[WireKey.PADDING_TOP], 9);

  host.dispatch({
    id: box.native,
    name: "resize",
    payload: {
      width: 300,
      height: 80
    }
  });
  settle();
  assert.equal(styleOf(item.native)[WireKey.PADDING_TOP], 1);
});

test(":has() restyles an ancestor when a descendant arrives", () => {
  registerStylesheet({
    file: "live.css",
    css: ".box { gap: 1px } .box:has(.late) { gap: 7px }"
  });
  const { host, box, item, settle, styleOf } = setup();
  settle();
  assert.equal(styleOf(box.native)[WireKey.ROW_GAP], 1);
  item.setAttribute("class", "late");
  settle();
  assert.equal(styleOf(box.native)[WireKey.ROW_GAP], 7);
  const extra = host.renderer.createElement("label");
  extra.setAttribute("class", "late");
  item.setAttribute("class", "item");
  settle();
  assert.equal(styleOf(box.native)[WireKey.ROW_GAP], 1);
  host.renderer.insert(box, extra, null);
  settle();
  assert.equal(styleOf(box.native)[WireKey.ROW_GAP], 7);
});
