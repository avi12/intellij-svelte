// What this folder gives plugins: IndexedDB over node:sqlite.

export { IDBCursor } from "./cursor.ts";
export { IDBDatabase } from "./database.ts";
export type { IDBObjectStoreParameters } from "./database.ts";
export * from "./enums.ts";
export { IDBOpenDBRequest, IDBVersionChangeEvent, indexedDB } from "./factory.ts";
export { IDBIndex, IDBObjectStore } from "./object-store.ts";
export type { IDBIndexParameters } from "./object-store.ts";
export { IDBRequest } from "./request.ts";
export { IDBKeyRange } from "./sqlite/keys.ts";
export type { IDBValidKey } from "./sqlite/keys.ts";
export { IDBTransaction } from "./transaction.ts";
