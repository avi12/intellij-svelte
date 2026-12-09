import assert from "node:assert/strict";
import { test } from "node:test";

import Interactions from "#src/components/fixtures/Interactions.svelte";
import { OpKind } from "#src/protocol/names/ops.js";
import { Tag } from "#src/protocol/names/tag.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

const SURFACE = "Interactions";

async function openInteractions() {
  const ide = await createFakeIde({
    toolWindows: {
      [SURFACE]: Interactions
    }
  });
  await ide.openSurface(SURFACE);
  function idsOf(tag: string) {
    const ids: number[] = [];
    for (const operation of ide.ops) {
      const isWanted = operation.op === OpKind.CREATE && operation.tag === tag;
      if (isWanted) {
        ids.push(operation.id);
      }
    }

    return ids;
  }

  /** The id of the first element of a tag. */
  function idOf(tag: string) {
    const [id] = idsOf(tag);
    assert.ok(id !== undefined, `no ${tag} was drawn`);
    return id;
  }

  function latest({ id, name }: { id: number; name: string }) {
    let value: unknown;
    for (const operation of ide.ops) {
      const isThat = operation.op === OpKind.SET && operation.id === id && operation.name === name;
      if (isThat) {
        value = operation.value;
      }
    }

    return value;
  }

  return {
    ide,
    idsOf,
    idOf,
    latest
  };
}

const target = {
  x: 1,
  y: 2,
  index: 1,
  id: null,
  selectedIndices: [1],
  selectedIds: []
};

test("radio buttons of one group follow the choice", async () => {
  const { ide, idsOf, latest } = await openInteractions();
  const [small, large] = idsOf(Tag.RADIO);
  assert.ok(small !== undefined && large !== undefined);
  await ide.fireEvent({
    id: large,
    name: "change",
    payload: {
      isSelected: true
    }
  });
  const selected = [small, large].map(id =>
    latest({
      id,
      name: "isSelected"
    })
  );
  assert.deepEqual(selected, [false, true]);
  await ide.stop();
});

test("a context menu is computed for the row it opens on, and its items run", async () => {
  const { ide, idOf, latest } = await openInteractions();
  const list = idOf(Tag.LIST);
  await ide.fireEvent({
    id: list,
    name: "contextmenu",
    payload: target
  });
  const menu = latest({
    id: list,
    name: "contextMenu"
  });
  assert.match(JSON.stringify(menu), /"serial":1.*"id":"0\.0","parentId":"0".*"title":"Remove 1"/u);
  await ide.fireEvent({
    id: list,
    name: "menuclick",
    payload: {
      id: "0.0"
    }
  });
  assert.deepEqual(
    latest({
      id: list,
      name: "items"
    }),
    ["one", "two", "1"]
  );
  await ide.stop();
});

test("a list keeps several selected rows, and says what it drags and takes", async () => {
  const { ide, idOf, latest } = await openInteractions();
  const list = idOf(Tag.LIST);
  function read(name: string) {
    return latest({
      id: list,
      name
    });
  }

  assert.equal(read("draggable"), true);
  assert.deepEqual(read("dropAccept"), ["Files"]);
  await ide.fireEvent({
    id: list,
    name: "select",
    payload: {
      selectedIndex: 0,
      selectedIndices: [0, 1]
    }
  });
  assert.deepEqual(read("selectedIndices"), [0, 1]);
  assert.deepEqual(read("dragData"), { "text/plain": "0,1" });
  await ide.fireEvent({
    id: list,
    name: "drop",
    payload: {
      x: 0,
      y: 0,
      index: null,
      id: null,
      position: "on",
      data: {},
      files: ["/a.txt"],
      source: null
    }
  });
  assert.deepEqual(read("items"), ["one", "two", "/a.txt"]);
  const tree = idOf(Tag.TREE);
  assert.deepEqual(
    latest({
      id: tree,
      name: "selectedIds"
    }),
    ["a", "b"]
  );
  await ide.stop();
});

test("a toolbar toggle flips through the app's state", async () => {
  const { ide, idOf, latest } = await openInteractions();
  const toolbar = idOf(Tag.TOOLBAR);
  await ide.fireEvent({
    id: toolbar,
    name: "menuclick",
    payload: {
      id: "0"
    }
  });
  assert.match(
    JSON.stringify(
      latest({
        id: toolbar,
        name: "actions"
      })
    ),
    /"isSelected":true/u
  );
  await ide.stop();
});
