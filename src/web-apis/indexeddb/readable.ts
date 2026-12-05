// What object stores and indexes read alike.

import { IDBCursor } from "./cursor.ts";
import type { CursorStore } from "./cursor.ts";
import { IDBCursorDirection } from "./enums.ts";
import type { IDBRequest } from "./request.ts";
import { decodeKey } from "./sqlite/keys.ts";
import { decodeValue, selectRecords } from "./sqlite/storage.ts";
import type { Source } from "./sqlite/storage.ts";
import type { IDBTransaction } from "./transaction.ts";

function required(query: unknown) {
  if (query === undefined || query === null) {
    throw new DOMException("A key or a key range is needed", "DataError");
  }

  return query;
}

/** The reads of an `IDBObjectStore` and an `IDBIndex`. */
export abstract class IDBReadable {
  abstract readonly transaction: IDBTransaction;
  protected abstract get source(): Source;
  protected abstract get cursorStore(): CursorStore;

  get(query: unknown) {
    const wanted = required(query);
    return this.transaction.request(() => decodeValue(this.select({ query: wanted })[0]?.value));
  }

  getKey(query: unknown) {
    const wanted = required(query);
    return this.transaction.request(() => {
      const found = this.select({ query: wanted })[0];
      return found && decodeKey(found.primaryKey);
    });
  }

  // Positional, as the web's getAll is.
  getAll(query?: unknown, count?: number) {
    return this.transaction.request(() =>
      this.select({
        query,
        limit: count
      }).map(({ value }) => decodeValue(value))
    );
  }

  getAllKeys(query?: unknown, count?: number) {
    return this.transaction.request(() =>
      this.select({
        query,
        limit: count
      }).map(({ primaryKey }) => decodeKey(primaryKey))
    );
  }

  count(query?: unknown) {
    return this.transaction.request(() => this.select({ query }).length);
  }

  openCursor(query?: unknown, direction: IDBCursorDirection = IDBCursorDirection.NEXT) {
    return this.open({
      query,
      direction,
      hasValue: true
    });
  }

  openKeyCursor(query?: unknown, direction: IDBCursorDirection = IDBCursorDirection.NEXT) {
    return this.open({
      query,
      direction,
      hasValue: false
    });
  }

  private select({ query, limit }: { query: unknown; limit?: number | undefined }) {
    return selectRecords(this.transaction.db.sqlite, {
      source: this.source,
      query,
      limit
    });
  }

  private open({ query, direction, hasValue }: { query: unknown; direction: IDBCursorDirection; hasValue: boolean }) {
    const request: IDBRequest<IDBCursor | null> = this.transaction.request(() => cursor.move({}));
    const cursor: IDBCursor = new IDBCursor({
      transaction: this.transaction,
      store: this.cursorStore,
      source: this.source,
      query,
      direction,
      hasValue,
      request
    });
    return request;
  }
}
