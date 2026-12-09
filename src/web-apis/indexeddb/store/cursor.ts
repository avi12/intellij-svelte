// `IDBCursor`: each step reads the first record past the last one seen.

import { IDBCursorDirection } from "#src/web-apis/indexeddb/enums.js";
import { decodeKey, encodeKey } from "#src/web-apis/indexeddb/sqlite/keys.js";
import type { IDBValidKey } from "#src/web-apis/indexeddb/sqlite/keys.js";
import { decodeValue, selectRecords } from "#src/web-apis/indexeddb/sqlite/storage.js";
import type { Position, Source } from "#src/web-apis/indexeddb/sqlite/storage.js";

import type { IDBRequest } from "./request.ts";
import type { IDBTransaction } from "./transaction.ts";

/** What a cursor writes through: its object store. */
export interface CursorStore {
  put(value: unknown): IDBRequest;
  delete(query: unknown): IDBRequest;
}

/** What a cursor walks. */
export interface CursorWalk {
  readonly transaction: IDBTransaction;
  readonly store: CursorStore;
  readonly source: Source;
  readonly query: unknown;
  readonly direction: IDBCursorDirection;
  readonly hasValue: boolean;
  readonly request: IDBRequest<IDBCursor | null>;
}

/**
 * The web's `IDBCursor` (with `value` when opened by `openCursor`).
 *
 * @example
 *   store.openCursor().onsuccess = event => event.target.result?.continue();
 */
export class IDBCursor {
  key: IDBValidKey | undefined;
  primaryKey: IDBValidKey | undefined;
  value: unknown = undefined;
  private readonly walk: CursorWalk;
  private position: Position | null = null;

  constructor(walk: CursorWalk) {
    this.walk = walk;
  }

  get direction() {
    return this.walk.direction;
  }

  /** Moves to the next record, or to the first at or past `key`. */
  continue(key?: IDBValidKey) {
    this.walk.transaction.enqueue({
      request: this.walk.request,
      task: () => this.move({ target: key })
    });
  }

  advance(count: number) {
    const isStep = Number.isInteger(count) && count >= 1;
    if (!isStep) {
      throw new TypeError("IDBCursor.advance takes a positive integer");
    }

    this.walk.transaction.enqueue({
      request: this.walk.request,
      task: () => this.move({ count })
    });
  }

  update(value: unknown) {
    this.walk.transaction.assertWritable();
    return this.walk.store.put(value);
  }

  delete() {
    this.walk.transaction.assertWritable();
    return this.walk.store.delete(this.primaryKey);
  }

  /** Steps ahead; returns the cursor, or `null` past the end. */
  move({ target, count = 1 }: { target?: IDBValidKey | undefined; count?: number }) {
    const { transaction, source, query, direction, hasValue } = this.walk;
    const isReverse = direction === IDBCursorDirection.PREV || direction === IDBCursorDirection.PREV_UNIQUE;
    const isUnique = direction === IDBCursorDirection.NEXT_UNIQUE || direction === IDBCursorDirection.PREV_UNIQUE;
    const rows = selectRecords(transaction.db.sqlite, {
      source,
      query,
      isReverse,
      isUnique,
      after: this.position,
      limit: target === undefined ? count : undefined
    });
    const sought = target === undefined ? null : encodeKey(target);
    const order = isReverse ? -1 : 1;
    const ahead = sought ? rows.filter(row => Buffer.compare(row.key, sought) * order >= 0) : rows;
    const row = ahead[count - 1];
    if (!row) {
      return null;
    }

    this.position = {
      key: row.key,
      primaryKey: row.primaryKey
    };
    this.key = decodeKey(row.key);
    this.primaryKey = decodeKey(row.primaryKey);
    this.value = hasValue ? decodeValue(row.value) : undefined;
    return this;
  }
}
