// The closed sets of IndexedDB, which `intellij-svelte/enums` hands plugins.

/** What a transaction may do. */
export const IDBTransactionMode = {
  READONLY: "readonly",
  READWRITE: "readwrite",
  VERSIONCHANGE: "versionchange"
} as const;

/** One of `IDBTransactionMode`'s values. */
export type IDBTransactionMode = (typeof IDBTransactionMode)[keyof typeof IDBTransactionMode];

/** The order a cursor walks in. */
export const IDBCursorDirection = {
  NEXT: "next",
  NEXT_UNIQUE: "nextunique",
  PREV: "prev",
  PREV_UNIQUE: "prevunique"
} as const;

/** One of `IDBCursorDirection`'s values. */
export type IDBCursorDirection = (typeof IDBCursorDirection)[keyof typeof IDBCursorDirection];
