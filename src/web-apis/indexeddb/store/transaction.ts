// A transaction: SQLite's own, run one at a time per database, committing once no request is left.

import type { DatabaseSync } from "node:sqlite";

import { IDBTransactionMode } from "#src/web-apis/indexeddb/enums.js";

import { IDBObjectStore } from "./object-store.ts";
import { emit, IDBEvent, IDBRequest, toDOMException } from "./request.ts";

type TransactionHandler = ((event: IDBEvent) => void) | null;

/** What a transaction needs of its database. */
export interface TransactionHost extends EventTarget {
  readonly sqlite: DatabaseSync;
  readonly file: string;
  readonly objectStoreNames: readonly string[];
  readonly onerror: TransactionHandler;
}

const queues = new Map<string, Promise<void>>();

/**
 * The web's `IDBTransaction`. Transactions of one database run one after another, readonly ones included.
 *
 * @example
 *   const transaction = database.transaction("notes", "readwrite");
 *   transaction.objectStore("notes").put({ id: 1 });
 */
export class IDBTransaction extends EventTarget {
  readonly mode: IDBTransactionMode;
  readonly db: TransactionHost;
  readonly objectStoreNames: string[];
  error: DOMException | null = null;
  oncomplete: TransactionHandler = null;
  onerror: TransactionHandler = null;
  onabort: TransactionHandler = null;
  private readonly pending: (() => void)[] = [];
  private isFinished = false;
  private isStarted = false;
  private release: () => void = () => undefined;

  constructor({ db, stores, mode }: { db: TransactionHost; stores: string[]; mode: IDBTransactionMode }) {
    super();
    this.db = db;
    this.objectStoreNames = stores;
    this.mode = mode;
    const previous = queues.get(db.file) ?? Promise.resolve();
    const turn = Promise.withResolvers<void>();
    this.release = turn.resolve;
    queues.set(
      db.file,
      previous.then(() => turn.promise)
    );
    void previous.then(() => this.start());
  }

  objectStore(name: string) {
    if (!this.objectStoreNames.includes(name)) {
      throw new DOMException(`The transaction has no object store "${name}"`, "NotFoundError");
    }

    return new IDBObjectStore({
      transaction: this,
      name
    });
  }

  /** Queues work as a request: it runs in its turn, and the request tells how it went. */
  request<Result>(task: () => Result) {
    this.assertActive();
    const request = new IDBRequest<Result>();
    this.enqueue({
      request,
      task
    });
    return request;
  }

  /** Runs `task` in its turn and ends `request` with it. */
  enqueue<Result>({ request, task }: { request: IDBRequest<Result>; task: () => Result }) {
    this.assertActive();
    request.readyState = "pending";
    this.pending.push(() => {
      let result: Result;
      try {
        result = task();
      } catch (cause) {
        this.failRequest({
          request,
          error: toDOMException(cause)
        });
        return;
      }

      request.succeed(result);
    });
  }

  assertWritable() {
    if (this.mode === IDBTransactionMode.READONLY) {
      throw new DOMException("The transaction is readonly", "ReadOnlyError");
    }
  }

  abort() {
    this.assertActive();
    this.rollBack(null);
  }

  /** Ends the transaction without keeping what it did. */
  rollBack(error: DOMException | null) {
    if (this.isFinished) {
      return;
    }

    this.isFinished = true;
    this.error = error;
    this.pending.length = 0;

    if (this.isStarted) {
      this.db.sqlite.exec("ROLLBACK");
    }

    this.release();
    emit({
      target: this,
      handler: this.onabort,
      event: new IDBEvent("abort", this)
    });
  }

  /** Whether this is the transaction of an upgrade. */
  get isUpgrade() {
    return this.mode === IDBTransactionMode.VERSIONCHANGE;
  }

  /** Whether it has committed or aborted. */
  get isDone() {
    return this.isFinished;
  }

  private assertActive() {
    if (this.isFinished) {
      throw new DOMException("The transaction has finished", "TransactionInactiveError");
    }
  }

  private failRequest<Result>({ request, error }: { request: IDBRequest<Result>; error: DOMException }) {
    const event = request.fail(error);
    emit({
      target: this,
      handler: this.onerror,
      event
    });
    emit({
      target: this.db,
      handler: this.db.onerror,
      event
    });

    if (!event.defaultPrevented) {
      this.rollBack(error);
    }
  }

  private start() {
    if (this.isFinished) {
      return;
    }

    try {
      this.db.sqlite.exec(this.mode === IDBTransactionMode.READONLY ? "BEGIN" : "BEGIN IMMEDIATE");
    } catch (cause) {
      this.rollBack(toDOMException(cause));
      return;
    }

    this.isStarted = true;
    setImmediate(() => this.step());
  }

  // One request per turn of the event loop, so what its handlers await may still add requests.
  private step() {
    if (this.isFinished) {
      return;
    }

    const next = this.pending.shift();
    if (next) {
      try {
        next();
      } catch (cause) {
        this.rollBack(toDOMException(cause));
        throw cause;
      }

      setImmediate(() => this.step());
      return;
    }

    this.isFinished = true;
    this.db.sqlite.exec("COMMIT");
    this.release();
    emit({
      target: this,
      handler: this.oncomplete,
      event: new IDBEvent("complete", this)
    });
  }
}
