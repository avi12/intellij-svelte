import { describeValue, type Fields, isObject } from "#src/polyfills/define.js";

// The specification's own steps for working through an iterator, by the names it gives them. A failed step of the
// iterator itself never closes it; whatever else goes wrong does.

/** An iterator that is being read, with the `next` it had when reading started. */
export interface IteratorRecord {
  readonly iterator: Fields;
  readonly next: unknown;
}

/** What went wrong before an iterator is closed: it wins over what closing it throws. */
interface Failure {
  readonly error: unknown;
}

function call({ method, target }: { method: unknown; target: unknown }) {
  if (typeof method !== "function") {
    throw new TypeError(`${describeValue(method)} is not a function`);
  }

  const result: unknown = method.call(target);
  return result;
}

/** GetMethod: the property when it can be called, nothing when there is none. */
export function methodOf({ target, key }: { target: Fields; key: PropertyKey }) {
  const method: unknown = target[key];
  if (method === undefined || method === null) {
    return undefined;
  }

  if (typeof method !== "function") {
    throw new TypeError(`${String(key)} is not a function`);
  }

  return method;
}

/** GetIteratorDirect. */
export function directIterator(iterator: Fields) {
  const record: IteratorRecord = {
    iterator,
    next: iterator["next"]
  };
  return record;
}

/** The iterator that a method of an iterable opens. */
export function openIterator({ method, target }: { method: unknown; target: unknown }) {
  const iterator = call({
    method,
    target
  });
  if (!isObject(iterator)) {
    throw new TypeError("[Symbol.iterator]() did not answer an object");
  }

  return directIterator(iterator);
}

/** GetIteratorFlattenable, which takes no primitive: an iterable's iterator, or the object itself as one. */
export function flattenable(value: unknown) {
  if (!isObject(value)) {
    throw new TypeError(`${describeValue(value)} is not an object`);
  }

  const method = methodOf({
    target: value,
    key: Symbol.iterator
  });
  return method === undefined
    ? directIterator(value)
    : openIterator({
        method,
        target: value
      });
}

/** IteratorStepValue: the next value, or that there is none. */
export function step({ iterator, next }: IteratorRecord) {
  const result = call({
    method: next,
    target: iterator
  });
  if (!isObject(result)) {
    throw new TypeError("next() did not answer an object");
  }

  const isDone = Boolean(result["done"]);
  const value: unknown = isDone ? undefined : result["value"];
  return {
    isDone,
    value
  };
}

/** IteratorClose: throws `failure`, or else what closing throws. */
export function close({ iterator, failure }: { iterator: Fields; failure?: Failure | undefined }) {
  let answer: unknown;
  let isAsked = false;
  try {
    const method = methodOf({
      target: iterator,
      key: "return"
    });
    isAsked = method !== undefined;
    answer = method?.call(iterator);
  } catch (error) {
    throw failure ? failure.error : error;
  }

  if (failure) {
    throw failure.error;
  }

  const isWrongAnswer = isAsked && !isObject(answer);
  if (isWrongAnswer) {
    throw new TypeError("return() did not answer an object");
  }
}

/** IteratorCloseAll: from the last opened to the first, whatever each throws; the first failure wins. */
export function closeAll({ open, failure }: { open: readonly IteratorRecord[]; failure?: Failure | undefined }) {
  let first = failure;
  for (const { iterator } of open.toReversed()) {
    try {
      close({
        iterator,
        failure: first
      });
    } catch (error) {
      first ??= { error };
    }
  }

  if (first) {
    throw first.error;
  }
}

/**
 * Runs a step that is not the iterators' own, and closes them all when it fails.
 *
 * @param options - The step, and the iterators that are open, asked for only when it fails.
 * @returns What the step gave.
 */
export function guarded<Value>({ open, run }: { open: () => readonly IteratorRecord[]; run: () => Value }) {
  try {
    return run();
  } catch (error) {
    closeAll({
      open: open(),
      failure: {
        error
      }
    });
    throw error;
  }
}

/** The receiver of a method of `Iterator.prototype`, which works on any object that has a `next`. */
export function receiverOf(target: unknown) {
  if (!isObject(target)) {
    throw new TypeError(`${describeValue(target)} is not an iterator`);
  }

  return target;
}

/** The receiver before its `next` is read, as it is closed when an argument is refused. */
export function unread(iterator: Fields) {
  const record: IteratorRecord = {
    iterator,
    next: undefined
  };
  return [record];
}
