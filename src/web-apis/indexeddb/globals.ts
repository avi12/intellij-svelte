import type { WebGlobals } from "#src/web-apis/web-globals.js";

import { IDBOpenDBRequest, IDBVersionChangeEvent, indexedDB } from "./factory.ts";
import { IDBKeyRange } from "./sqlite/keys.ts";
import { IDBCursor } from "./store/cursor.ts";
import { IDBDatabase } from "./store/database.ts";
import { IDBIndex, IDBObjectStore } from "./store/object-store.ts";
import { IDBRequest } from "./store/request.ts";
import { IDBTransaction } from "./store/transaction.ts";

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
