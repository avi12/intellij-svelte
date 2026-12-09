import assert from "node:assert/strict";
import { test } from "node:test";

import Collections from "#src/components/fixtures/Collections.svelte";
import { itemCellKey, tableCellKey } from "#src/components/widget/cell-keys.js";
import { flattenTree } from "#src/components/widget/tree-nodes.js";
import { OpKind } from "#src/protocol/names/ops.js";
import { Tag } from "#src/protocol/names/tag.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

const SURFACE = "Collections";

async function openCollections() {
  const ide = await createFakeIde({
    toolWindows: {
      [SURFACE]: Collections
    }
  });
  await ide.openSurface(SURFACE);
  return ide;
}

type Ide = Awaited<ReturnType<typeof openCollections>>;

function attributesOf({ ide, id }: { ide: Ide; id: number }) {
  const entries: [string, unknown][] = [];
  for (const operation of ide.ops) {
    const isAttributeOfWidget = operation.op === OpKind.SET && operation.id === id;
    if (isAttributeOfWidget) {
      entries.push([operation.name, operation.value]);
    }
  }

  return new Map(entries);
}

function cellKeys(ide: Ide) {
  const keys: unknown[] = [];
  for (const operation of ide.ops) {
    const isCellKey = operation.op === OpKind.SET && operation.name === "key";
    if (isCellKey) {
      keys.push(operation.value);
    }
  }

  return keys;
}

function createdOf({ ide, tag }: { ide: Ide; tag: string }) {
  return ide.ops.filter(operation => operation.op === OpKind.CREATE && operation.tag === tag);
}

test("a list with a row snippet draws a cell per item, keyed by its index", async () => {
  const ide = await openCollections();
  const [list] = createdOf({
    ide,
    tag: Tag.LIST
  });
  assert.ok(list);
  assert.deepEqual(
    attributesOf({
      ide,
      id: list.id
    }).get("items"),
    ["one", "two"]
  );
  const keys = cellKeys(ide);
  assert.deepEqual(keys.slice(0, 2), [itemCellKey(0), itemCellKey(1)]);
  await ide.stop();
});

test("a tree sends its structure and a cell for every node, closed ones too", async () => {
  const ide = await openCollections();
  const [tree] = createdOf({
    ide,
    tag: Tag.TREE
  });
  assert.ok(tree);
  const nodes = attributesOf({
    ide,
    id: tree.id
  }).get("nodes");
  assert.equal(JSON.stringify(nodes).includes('"id":"src/a.ts"'), true);
  const keys = cellKeys(ide);
  for (const id of ["src", "src/a.ts", "docs"]) {
    assert.ok(keys.includes(id), `${id} has no cell: ${JSON.stringify(keys)}`);
  }
  await ide.fireEvent({
    id: tree.id,
    name: "select",
    payload: {
      id: "docs"
    }
  });
  assert.equal(
    attributesOf({
      ide,
      id: tree.id
    }).get("selectedId"),
    "docs"
  );
  await ide.stop();
});

test("a table sends columns, a row count and the text of cells it draws no cell for", async () => {
  const ide = await openCollections();
  const [plain, drawn] = createdOf({
    ide,
    tag: Tag.TABLE
  });
  assert.ok(plain && drawn);
  const shown = attributesOf({
    ide,
    id: plain.id
  });
  assert.equal(shown.get("rowCount"), 2);
  assert.deepEqual(shown.get("values"), [
    ["Ada", "36"],
    ["Alan", "41"]
  ]);
  assert.equal(JSON.stringify(shown.get("columns")).includes('"width":120'), true);
  assert.equal(
    attributesOf({
      ide,
      id: drawn.id
    }).get("values"),
    undefined
  );
  const keys = cellKeys(ide);
  assert.ok(
    keys.includes(
      tableCellKey({
        row: 1,
        column: 0
      })
    )
  );
  await ide.stop();
});

test("a dialog shows its content while it is open, carries its error, and closes on ok", async () => {
  const ide = await openCollections();
  const [dialog] = createdOf({
    ide,
    tag: Tag.DIALOG
  });
  assert.ok(dialog);
  assert.equal(
    attributesOf({
      ide,
      id: dialog.id
    }).get("error"),
    "Type something"
  );
  assert.equal(
    attributesOf({
      ide,
      id: dialog.id
    }).get("isOpen"),
    true
  );
  await ide.fireEvent({
    id: dialog.id,
    name: "ok",
    payload: null
  });
  assert.equal(
    attributesOf({
      ide,
      id: dialog.id
    }).get("isOpen"),
    false
  );
  await ide.stop();
});

test("a search field reports what is typed and keeps its history", async () => {
  const ide = await openCollections();
  const [field] = createdOf({
    ide,
    tag: Tag.SEARCH_FIELD
  });
  assert.ok(field);
  assert.deepEqual(
    attributesOf({
      ide,
      id: field.id
    }).get("history"),
    ["a"]
  );
  await ide.fireEvent({
    id: field.id,
    name: "input",
    payload: {
      value: "abc"
    }
  });
  assert.equal(
    attributesOf({
      ide,
      id: field.id
    }).get("value"),
    "abc"
  );
  await ide.stop();
});

test("a tree flattens parents before their children", () => {
  const ids = flattenTree([
    {
      id: "a",
      children: [
        {
          id: "b",
          children: [{ id: "c" }]
        },
        { id: "d" }
      ]
    },
    { id: "e" }
  ]).map(({ id }) => id);
  assert.deepEqual(ids, ["a", "b", "c", "d", "e"]);
});
