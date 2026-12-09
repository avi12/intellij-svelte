// `indexedDB`: opening, upgrading and deleting databases.

import { readdir, rm } from "node:fs/promises";
import { join } from "node:path";

import { encodeKey } from "./sqlite/keys.ts";
import { databaseFile, databasesFolder, openStorage, readMeta } from "./sqlite/storage.ts";
import { connectionsTo, IDBDatabase } from "./store/database.ts";
import { emit, IDBEvent, IDBRequest, toDOMException } from "./store/request.ts";
import type { IDBTransaction } from "./store/transaction.ts";

/** The request of `indexedDB.open`: `onupgradeneeded` is where object stores are made. */
export class IDBOpenDBRequest extends IDBRequest<IDBDatabase> {
  transaction: IDBTransaction | null = null;
  onupgradeneeded: ((event: IDBVersionChangeEvent) => void) | null = null;
}

/** The event of an upgrade: the version there was and the one asked for. */
export class IDBVersionChangeEvent extends IDBEvent {
  readonly oldVersion: number;
  readonly newVersion: number;

  constructor({ source, oldVersion, newVersion }: { source: EventTarget; oldVersion: number; newVersion: number }) {
    super("upgradeneeded", source);
    this.oldVersion = oldVersion;
    this.newVersion = newVersion;
  }
}

function upgrade({
  request,
  database,
  version
}: {
  request: IDBOpenDBRequest;
  database: IDBDatabase;
  version: number;
}) {
  const oldVersion = database.version;
  for (const other of connectionsTo(database.file)) {
    if (other !== database) {
      other.changeVersion();
    }
  }

  const transaction = database.beginUpgrade();
  request.transaction = transaction;
  transaction.request(() => {
    database.sqlite.exec("DELETE FROM meta");
    database.sqlite.prepare("INSERT INTO meta VALUES (?, ?)").run(database.name, version);
    database.version = version;
    request.result = database;
    request.readyState = "done";
    const event = new IDBVersionChangeEvent({
      source: request,
      oldVersion,
      newVersion: version
    });
    request.onupgradeneeded?.(event);
    request.dispatchEvent(event);
  });
  transaction.addEventListener("complete", () => {
    request.transaction = null;
    request.succeed(database);
  });
  transaction.addEventListener("abort", () => {
    database.version = oldVersion;
    database.close();
    request.transaction = null;
    request.result = undefined;
    request.fail(transaction.error ?? new DOMException("The upgrade was aborted", "AbortError"));
  });
}

/**
 * The web's `indexedDB`, kept in SQLite files under the plugin's data folder, shared by the IDE's projects. Values
 * are cloned as Node's `v8.serialize` does, so a `Blob` cannot be stored.
 *
 * @example
 *   const request = indexedDB.open("notes", 1);
 *   request.onupgradeneeded = () => request.result?.createObjectStore("notes", { keyPath: "id" });
 */
export const indexedDB = {
  // Positional, as the web's open is.
  open(name: string, version?: number) {
    const isValid = version === undefined || (Number.isSafeInteger(version) && version > 0);
    if (!isValid) {
      throw new TypeError("indexedDB.open: the version is a positive integer");
    }

    const request = new IDBOpenDBRequest();
    // Connects at once, so the module that asked owns the connection
    const database = new IDBDatabase({
      name,
      file: databaseFile(name)
    });
    setImmediate(() => {
      if (!database.isOpen) {
        request.fail(new DOMException("The connection closed", "AbortError"));
        return;
      }

      try {
        const wanted = version ?? Math.max(database.version, 1);
        if (wanted < database.version) {
          database.close();
          request.fail(
            new DOMException(`Version ${wanted} is older than the stored ${database.version}`, "VersionError")
          );
        } else if (wanted > database.version) {
          upgrade({
            request,
            database,
            version: wanted
          });
        } else {
          request.succeed(database);
        }
      } catch (cause) {
        database.forceClose();
        request.fail(toDOMException(cause));
      }
    });
    return request;
  },
  /** Closes this process's connections (after their `versionchange`) and removes the file. */
  deleteDatabase(name: string) {
    const request = new IDBRequest<undefined>();
    const file = databaseFile(name);
    setImmediate(() => {
      for (const connection of connectionsTo(file)) {
        connection.changeVersion();
        connection.forceClose();
      }

      void rm(file, {
        force: true,
        maxRetries: 3
      })
        .then(() => request.succeed(undefined))
        .catch((cause: unknown) => {
          emit({
            target: request,
            handler: request.onerror,
            event: request.fail(toDOMException(cause))
          });
        });
    });
    return request;
  },
  async databases() {
    const folder = databasesFolder();
    const files = await readdir(folder);
    return files
      .filter(file => file.endsWith(".sqlite"))
      .flatMap(file => {
        const sqlite = openStorage(join(folder, file));
        const meta = readMeta(sqlite);
        sqlite.close();
        return meta ? [meta] : [];
      });
  },
  /** Orders two keys as IndexedDB does. */
  cmp(first: unknown, second: unknown) {
    return Math.sign(Buffer.compare(encodeKey(first), encodeKey(second)));
  }
};
