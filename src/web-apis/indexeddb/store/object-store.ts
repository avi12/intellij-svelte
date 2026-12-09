// `IDBObjectStore` and `IDBIndex`.

import { encodeKey } from "#src/web-apis/indexeddb/sqlite/keys.js";
import {
  addEntries,
  decodeValue,
  deleteRecords,
  encodeValue,
  readKeyPath,
  selectRecords,
  valueAtPath
} from "#src/web-apis/indexeddb/sqlite/storage.js";
import type { Source } from "#src/web-apis/indexeddb/sqlite/storage.js";

import { IDBReadable } from "./readable.ts";
import type { IDBTransaction } from "./transaction.ts";

/** What `createIndex` takes beside the name and the key path. */
export interface IDBIndexParameters {
  unique?: boolean;
  multiEntry?: boolean;
}

function injectKey({ value, keyPath, key }: { value: unknown; keyPath: string; key: number }) {
  const members = keyPath.split(".");
  const last = members.pop() ?? "";
  let holder = value;
  for (const member of members) {
    const next: unknown = Object.getOwnPropertyDescriptor(Object(holder), member)?.value ?? {};
    Object.assign(Object(holder), { [member]: next });
    holder = next;
  }

  const isHolder = typeof holder === "object" && holder !== null;
  if (!isHolder) {
    throw new DOMException(`The key path "${keyPath}" cannot hold a key in this value`, "DataError");
  }

  Object.assign(Object(holder), { [last]: key });
}

/**
 * The web's `IDBObjectStore`.
 *
 * @example
 *   const store = database.transaction("notes", "readwrite").objectStore("notes");
 *   store.put({ id: 1, text: "hi" });
 */
export class IDBObjectStore extends IDBReadable {
  readonly transaction: IDBTransaction;
  readonly name: string;

  constructor({ transaction, name }: { transaction: IDBTransaction; name: string }) {
    super();
    this.transaction = transaction;
    this.name = name;
  }

  get keyPath() {
    return this.description.keyPath;
  }

  get autoIncrement() {
    return this.description.isAutoIncrement;
  }

  get indexNames() {
    return this.indexes.map(({ name }) => name).toSorted();
  }

  // Positional, as the web's put is.
  put(value: unknown, key?: unknown) {
    return this.write({
      value,
      key,
      isOverwriting: true
    });
  }

  add(value: unknown, key?: unknown) {
    return this.write({
      value,
      key,
      isOverwriting: false
    });
  }

  delete(query: unknown) {
    this.transaction.assertWritable();

    if (query === undefined || query === null) {
      throw new DOMException("A key or a key range is needed", "DataError");
    }

    return this.transaction.request(() => {
      deleteRecords(this.sqlite, {
        store: this.name,
        query
      });
    });
  }

  clear() {
    this.transaction.assertWritable();
    return this.transaction.request(() => {
      deleteRecords(this.sqlite, {
        store: this.name,
        query: undefined
      });
    });
  }

  index(name: string) {
    if (!this.indexNames.includes(name)) {
      throw new DOMException(`The store "${this.name}" has no index "${name}"`, "NotFoundError");
    }

    return new IDBIndex({
      objectStore: this,
      name
    });
  }

  createIndex(
    name: string,
    keyPath: string | string[],
    { unique = false, multiEntry = false }: IDBIndexParameters = {}
  ) {
    this.assertUpgrading();

    if (this.indexNames.includes(name)) {
      throw new DOMException(`The index "${name}" is already there`, "ConstraintError");
    }

    this.sqlite
      .prepare("INSERT INTO indexes VALUES (?, ?, ?, ?, ?)")
      .run(this.name, name, JSON.stringify(keyPath), Number(unique), Number(multiEntry));
    const rows = selectRecords(this.sqlite, {
      source: this.source,
      query: undefined
    });
    for (const { primaryKey, value } of rows) {
      addEntries(this.sqlite, {
        store: this.name,
        index: {
          name,
          keyPath,
          isUnique: unique,
          isMultiEntry: multiEntry
        },
        key: primaryKey,
        value: decodeValue(value)
      });
    }

    return this.index(name);
  }

  deleteIndex(name: string) {
    this.assertUpgrading();
    this.sqlite.prepare("DELETE FROM indexes WHERE store = ? AND name = ?").run(this.name, name);
    this.sqlite.prepare("DELETE FROM entries WHERE store = ? AND name = ?").run(this.name, name);
  }

  protected get source() {
    const source: Source = {
      store: this.name,
      index: null
    };
    return source;
  }

  protected get cursorStore() {
    return this;
  }

  private get sqlite() {
    return this.transaction.db.sqlite;
  }

  private get description() {
    const row = this.sqlite.prepare("SELECT keyPath, isGenerated, nextKey FROM stores WHERE name = ?").get(this.name);
    return {
      keyPath: readKeyPath(row?.["keyPath"] ?? "null"),
      isAutoIncrement: row?.["isGenerated"] === 1,
      nextKey: Number(row?.["nextKey"] ?? 1)
    };
  }

  private get indexes() {
    return this.sqlite
      .prepare("SELECT name, keyPath, isUnique, multiEntry FROM indexes WHERE store = ?")
      .all(this.name)
      .map(row => ({
        name: String(row["name"]),
        keyPath: readKeyPath(row["keyPath"]) ?? "",
        isUnique: row["isUnique"] === 1,
        isMultiEntry: row["multiEntry"] === 1
      }));
  }

  private assertUpgrading() {
    if (!this.transaction.isUpgrade) {
      throw new DOMException("Only an upgrade changes indexes", "InvalidStateError");
    }
  }

  // The key of a record being written: its own, the one given, or the next of the generator.
  private keyFor({ value, key }: { value: unknown; key: unknown }) {
    const { keyPath, isAutoIncrement, nextKey } = this.description;
    if (keyPath !== null && key !== undefined) {
      throw new DOMException("A store with a key path takes no key beside the value", "DataError");
    }

    const given =
      keyPath === null
        ? key
        : valueAtPath({
            value,
            keyPath
          });
    if (given === undefined && !isAutoIncrement) {
      throw new DOMException(`The store "${this.name}" needs a key`, "DataError");
    }

    const next = given ?? nextKey;
    if (isAutoIncrement && typeof next === "number" && next >= nextKey) {
      this.sqlite.prepare("UPDATE stores SET nextKey = ? WHERE name = ?").run(Math.floor(next) + 1, this.name);
    }

    const isGenerated = given === undefined && typeof keyPath === "string";
    if (isGenerated) {
      injectKey({
        value,
        keyPath,
        key: nextKey
      });
    }

    return next;
  }

  private write({ value, key, isOverwriting }: { value: unknown; key: unknown; isOverwriting: boolean }) {
    this.transaction.assertWritable();
    const clone = decodeValue(encodeValue(value));
    return this.transaction.request(() => {
      // A savepoint, so a handled error leaves no half-written record
      this.sqlite.exec("SAVEPOINT write");
      try {
        const written = this.keyFor({
          value: clone,
          key
        });
        this.insert({
          key: encodeKey(written),
          value: clone,
          isOverwriting
        });
        this.sqlite.exec("RELEASE write");
        return written;
      } catch (cause) {
        this.sqlite.exec("ROLLBACK TO write; RELEASE write");
        throw cause;
      }
    });
  }

  private insert({ key, value, isOverwriting }: { key: Uint8Array; value: unknown; isOverwriting: boolean }) {
    const isTaken = this.sqlite.prepare("SELECT 1 FROM records WHERE store = ? AND key = ?").get(this.name, key);
    if (isTaken && !isOverwriting) {
      throw new DOMException("The key is already in the store", "ConstraintError");
    }

    this.sqlite.prepare("DELETE FROM entries WHERE store = ? AND key = ?").run(this.name, key);
    this.sqlite.prepare("INSERT OR REPLACE INTO records VALUES (?, ?, ?)").run(this.name, key, encodeValue(value));
    for (const index of this.indexes) {
      addEntries(this.sqlite, {
        store: this.name,
        index,
        key,
        value
      });
    }
  }
}

/**
 * The web's `IDBIndex`.
 *
 * @example
 *   const request = store.index("byTag").getAll("work");
 */
export class IDBIndex extends IDBReadable {
  readonly objectStore: IDBObjectStore;
  readonly name: string;

  constructor({ objectStore, name }: { objectStore: IDBObjectStore; name: string }) {
    super();
    this.objectStore = objectStore;
    this.name = name;
  }

  get transaction() {
    return this.objectStore.transaction;
  }

  get keyPath() {
    const row = this.transaction.db.sqlite
      .prepare("SELECT keyPath FROM indexes WHERE store = ? AND name = ?")
      .get(this.objectStore.name, this.name);
    return readKeyPath(row?.["keyPath"] ?? "null");
  }

  protected get source() {
    return {
      store: this.objectStore.name,
      index: this.name
    };
  }

  protected get cursorStore() {
    return this.objectStore;
  }
}
