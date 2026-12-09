// `IDBRequest`, and the events that go from a request up to its transaction and database.

import { failed, ok, type Outcome } from "#src/outcome/outcome.js";

type IDBHandler = ((event: IDBEvent) => void) | null;

/** An event of IndexedDB: `target` is the request it started at, and `preventDefault` keeps a transaction alive. */
export class IDBEvent extends Event {
  readonly source: EventTarget;

  constructor(type: string, source: EventTarget) {
    super(type, { cancelable: true });
    this.source = source;
  }

  override get target() {
    return this.source;
  }
}

/** Calls `on<type>` and then the listeners. */
export function emit({ target, handler, event }: { target: EventTarget; handler: IDBHandler; event: IDBEvent }) {
  handler?.call(target, event);
  target.dispatchEvent(event);
}

/**
 * The web's `IDBRequest`: `onsuccess` reads `result`, `onerror` reads `error`.
 *
 * @example
 *   const request = store.get(1);
 *   request.onsuccess = () => console.error(request.result);
 */
export class IDBRequest<Result = unknown> extends EventTarget {
  readyState: "pending" | "done" = "pending";
  result: Result | undefined = undefined;
  error: DOMException | null = null;
  onsuccess: IDBHandler = null;
  onerror: IDBHandler = null;
  /** How the request ended, or `undefined` while it is pending: one place for what `result` and `error` split. */
  outcome: Outcome<Result, DOMException> | undefined = undefined;

  /** Ends the request with its result. */
  succeed(result: Result) {
    this.readyState = "done";
    this.result = result;
    this.error = null;
    this.outcome = ok(result);
    emit({
      target: this,
      handler: this.onsuccess,
      event: new IDBEvent("success", this)
    });
  }

  /** Ends the request with what went wrong; returns the event, which says whether that was handled. */
  fail(error: DOMException) {
    this.readyState = "done";
    this.error = error;
    this.outcome = failed(error);
    const event = new IDBEvent("error", this);
    emit({
      target: this,
      handler: this.onerror,
      event
    });
    return event;
  }
}

/** Anything thrown, as the `DOMException` an IndexedDB error is. */
export function toDOMException(cause: unknown) {
  return cause instanceof DOMException ? cause : new DOMException(String(cause), "UnknownError");
}
