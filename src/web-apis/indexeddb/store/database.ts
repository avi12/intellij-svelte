// `IDBDatabase`: one connection to a database's file.

import type { DatabaseSync } from "node:sqlite";

import { holdUntilStop } from "#src/ide/session.js";
import { IDBTransactionMode } from "#src/web-apis/indexeddb/enums.js";
import { openStorage, readMeta } from "#src/web-apis/indexeddb/sqlite/storage.js";
import type { KeyPath } from "#src/web-apis/indexeddb/sqlite/storage.js";

import { IDBObjectStore } from "./object-store.ts";
import { emit, IDBEvent } from "./request.ts";
import { IDBTransaction } from "./transaction.ts";

type DatabaseHandler = ((event: IDBEvent) => void) | null;

/** What `createObjectStore` takes beside the name. */
export interface IDBObjectStoreParameters {
  keyPath?: KeyPath;
  autoIncrement?: boolean;
}

const connections = new Set<IDBDatabase>();

/** The connections open to a file in this process. */
export function connectionsTo(file: string) {
  return [...connections].filter(connection => connection.file === file);
}

/**
 * The web's `IDBDatabase`. It closes when the plugin stops, aborting what had not committed.
 *
 * @example
 *   database.transaction(["notes"], "readwrite").objectStore("notes").clear();
 *   database.close();
 */
export class IDBDatabase extends EventTarget {
  readonly name: string;
  readonly file: string;
  readonly sqlite: DatabaseSync;
  version = 0;
  onversionchange: DatabaseHandler = null;
  onerror: DatabaseHandler = null;
  onclose: DatabaseHandler = null;
  private upgrade: IDBTransaction | null = null;
  private readonly transactions = new Set<IDBTransaction>();
  private readonly letGo: () => void;
  private isClosing = false;

  constructor({ name, file }: { name: string; file: string }) {
    super();
    this.name = name;
    this.file = file;
    this.sqlite = openStorage(file);
    this.version = readMeta(this.sqlite)?.version ?? 0;
    connections.add(this);
    this.letGo = holdUntilStop(() => this.forceClose());
  }

  get objectStoreNames() {
    return this.sqlite
      .prepare("SELECT name FROM stores ORDER BY name")
      .all()
      .map(row => String(row["name"]));
  }

  // Positional, as the web's transaction is.
  transaction(storeNames: string | string[], mode: IDBTransactionMode = IDBTransactionMode.READONLY) {
    if (this.isClosing || this.upgrade) {
      throw new DOMException("The database is closing or upgrading", "InvalidStateError");
    }

    const stores = [storeNames].flat();
    const known = this.objectStoreNames;
    const missing = stores.find(store => !known.includes(store));
    if (missing !== undefined) {
      throw new DOMException(`The database has no object store "${missing}"`, "NotFoundError");
    }

    return this.begin({
      stores,
      mode
    });
  }

  /** The transaction an upgrade runs in. */
  beginUpgrade() {
    const transaction = this.begin({
      stores: this.objectStoreNames,
      mode: IDBTransactionMode.VERSIONCHANGE
    });
    this.upgrade = transaction;
    const end = () => (this.upgrade = null);
    transaction.addEventListener("complete", end);
    transaction.addEventListener("abort", end);
    return transaction;
  }

  createObjectStore(name: string, { keyPath = null, autoIncrement = false }: IDBObjectStoreParameters = {}) {
    const upgrade = this.upgrading();
    if (this.objectStoreNames.includes(name)) {
      throw new DOMException(`The object store "${name}" is already there`, "ConstraintError");
    }

    this.sqlite
      .prepare("INSERT INTO stores VALUES (?, ?, ?, 1)")
      .run(name, JSON.stringify(keyPath), Number(autoIncrement));
    upgrade.objectStoreNames.push(name);
    return new IDBObjectStore({
      transaction: upgrade,
      name
    });
  }

  deleteObjectStore(name: string) {
    this.upgrading();
    for (const table of ["records", "entries", "indexes"]) {
      this.sqlite.prepare(`DELETE FROM ${table} WHERE store = ?`).run(name);
    }

    this.sqlite.prepare("DELETE FROM stores WHERE name = ?").run(name);
  }

  /** Closes once the running transactions are done. */
  close() {
    this.isClosing = true;
    this.closeWhenIdle();
  }

  /** Closes now, aborting what had not committed: the plugin stops, or the database is deleted. */
  forceClose() {
    for (const transaction of this.transactions) {
      transaction.rollBack(new DOMException("The connection closed", "AbortError"));
    }

    this.close();
  }

  /** Whether the file is still open. */
  get isOpen() {
    return connections.has(this);
  }

  /** Tells the connection another wants a different version. */
  changeVersion() {
    emit({
      target: this,
      handler: this.onversionchange,
      event: new IDBEvent("versionchange", this)
    });
  }

  private upgrading() {
    if (!this.upgrade) {
      throw new DOMException("Only an upgrade changes object stores", "InvalidStateError");
    }

    return this.upgrade;
  }

  private begin({ stores, mode }: { stores: string[]; mode: IDBTransactionMode }) {
    const transaction = new IDBTransaction({
      db: this,
      stores,
      mode
    });
    this.transactions.add(transaction);
    const end = () => {
      this.transactions.delete(transaction);
      this.closeWhenIdle();
    };
    transaction.addEventListener("complete", end);
    transaction.addEventListener("abort", end);
    return transaction;
  }

  private closeWhenIdle() {
    const isBusy = this.transactions.size > 0;
    if (!this.isClosing || isBusy || !this.isOpen) {
      return;
    }

    connections.delete(this);
    this.letGo();
    this.sqlite.close();
  }
}
