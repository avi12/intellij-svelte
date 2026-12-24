import { defineMissing, describeValue } from "#src/polyfills/define.js";

import { close, directIterator, guarded, receiverOf, step, unread } from "./record.ts";

// `Iterator.prototype.includes` and `join`: https://tc39.es/proposal-iterator-includes/ and
// https://tc39.es/proposal-iterator-join/

const DEFAULT_SEPARATOR = ",";

/** ToString, which refuses a symbol where `String` describes it, and `join` leaves out `null`. */
function textOf(value: unknown) {
  return value === null ? String(value) : [value].join("");
}

function checkedSkip(skipped: unknown) {
  if (skipped === undefined) {
    return 0;
  }

  const isWhole = typeof skipped === "number" && (Number.isInteger(skipped) || Math.abs(skipped) === Infinity);
  if (!isWhole) {
    throw new TypeError(`${describeValue(skipped)} is not a whole number`);
  }

  const isInRange = skipped >= 0 && (skipped <= Number.MAX_SAFE_INTEGER || skipped === Infinity);
  if (!isInRange) {
    throw new RangeError(`${skipped} is not a count of values`);
  }

  return skipped;
}

/** SameValueZero: `NaN` is itself, and the two zeros are one. */
function isSame({ value, wanted }: { value: unknown; wanted: unknown }) {
  return value === wanted || (Number.isNaN(value) && Number.isNaN(wanted));
}

const methods = {
  includes(this: unknown, wanted: unknown, ...[skippedElements]: [skippedElements?: unknown]) {
    const iterator = receiverOf(this);
    let left = guarded({
      open: () => unread(iterator),
      run: () => checkedSkip(skippedElements)
    });
    const record = directIterator(iterator);
    while (true) {
      const { isDone, value } = step(record);
      if (isDone) {
        return false;
      }

      if (left > 0) {
        left -= 1;
        continue;
      }

      const isFound = isSame({
        value,
        wanted
      });
      if (isFound) {
        close({ iterator });
        return true;
      }
    }
  },
  join(this: unknown, separator: unknown) {
    const iterator = receiverOf(this);
    const between = guarded({
      open: () => unread(iterator),
      run: () => (separator === undefined ? DEFAULT_SEPARATOR : textOf(separator))
    });
    const record = directIterator(iterator);
    const texts: string[] = [];
    while (true) {
      const { isDone, value } = step(record);
      if (isDone) {
        return texts.join(between);
      }

      const text = guarded({
        open: () => [record],
        run: () => (value === undefined || value === null ? "" : textOf(value))
      });
      texts.push(text);
    }
  }
};

/** Adds `Iterator.prototype.includes` and `join` where Node has none. */
export function installIteratorSearch() {
  defineMissing({
    owner: Iterator.prototype,
    methods
  });
}
