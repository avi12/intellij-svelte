import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";

import { createReleaseScope } from "#src/ide/session.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { IDBTransactionMode } from "./enums.ts";
import { indexedDB } from "./factory.ts";
import { IDBKeyRange } from "./sqlite/keys.ts";

test("records, indexes and cursors work, and a replaced module's database is closed", async () => {
  const ide = await createFakeIde();
  ide.setPlugin();
  const scope = createReleaseScope();
  const opening = scope.run(() => indexedDB.open("notes", 1));
  opening.onupgradeneeded = () => {
    const store = opening.result?.createObjectStore("notes", {
      keyPath: "id",
      autoIncrement: true
    });
    store?.createIndex("tag", "tag");
  };

  await once(opening, "success");
  const database = opening.result;
  assert.ok(database);

  const writing = database.transaction("notes", IDBTransactionMode.READWRITE);
  const store = writing.objectStore("notes");
  store.add({ tag: "b" });
  store.add({ tag: "a" });
  store.put({
    id: 10,
    tag: "a"
  });
  await once(writing, "complete");

  const reading = database.transaction("notes").objectStore("notes");
  const tagged = reading.index("tag").getAllKeys("a");
  const ranged = reading.getAll(IDBKeyRange.bound(2, 10));
  const cursor = reading.openCursor(undefined, "prev");
  const seen: unknown[] = [];
  cursor.onsuccess = () => {
    if (cursor.result) {
      seen.push(cursor.result.key);
      cursor.result.continue();
    }
  };

  await once(reading.transaction, "complete");
  assert.deepEqual(tagged.result, [2, 10]);
  assert.equal(ranged.result?.length, 2);
  assert.deepEqual(seen, [10, 2, 1]);
  assert.deepEqual(await indexedDB.databases(), [
    {
      name: "notes",
      version: 1
    }
  ]);

  const unfinished = database.transaction("notes", IDBTransactionMode.READWRITE);
  unfinished.objectStore("notes").clear();
  scope.release();
  assert.ok(!database.isOpen);
  assert.ok(unfinished.isDone);

  const again = indexedDB.open("notes");
  await once(again, "success");
  const counting = again.result?.transaction("notes").objectStore("notes").count();
  assert.ok(counting);
  await once(counting, "success");
  assert.equal(counting.result, 3);
  const deleting = indexedDB.deleteDatabase("notes");
  await once(deleting, "success");
  await ide.stop();
});
