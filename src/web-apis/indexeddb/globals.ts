import type { WebGlobals } from "#src/web-apis/web-globals.js";

import { IDBCursor } from "./cursor.ts";
import { IDBDatabase } from "./database.ts";
import { IDBOpenDBRequest, IDBVersionChangeEvent, indexedDB } from "./factory.ts";
import { IDBIndex, IDBObjectStore } from "./object-store.ts";
import { IDBRequest } from "./request.ts";
import { IDBKeyRange } from "./sqlite/keys.ts";
import { IDBTransaction } from "./transaction.ts";

/** What this group puts where a browser has it. */
export const INDEXED_DB_GLOBALS: WebGlobals = {
  global: {
    indexedDB,
    IDBCursor,
    IDBDatabase,
    IDBIndex,
    IDBKeyRange,
    IDBObjectStore,
    IDBOpenDBRequest,
    IDBRequest,
    IDBTransaction,
    IDBVersionChangeEvent
  },
  navigator: {}
};
