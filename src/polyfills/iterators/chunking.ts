import { defineMissing, describeValue } from "#src/polyfills/define.js";

import { createHelper, handOver } from "./helper.ts";
import { directIterator, guarded, type IteratorRecord, receiverOf, step, unread } from "./record.ts";

// `Iterator.prototype.chunks` and `windows`: https://tc39.es/proposal-iterator-chunking/

const SMALLEST = 1;
const LARGEST = 2 ** 32 - 1;
/** What `windows` does with fewer values than a window takes. */
const Undersized = {
  ONLY_FULL: "only-full",
  ALLOW_PARTIAL: "allow-partial"
} as const;

function checkedSize(size: unknown) {
  const isWhole = typeof size === "number" && Number.isInteger(size);
  if (!isWhole) {
    throw new TypeError(`${describeValue(size)} is not a whole number`);
  }

  const isInRange = size >= SMALLEST && size <= LARGEST;
  if (!isInRange) {
    throw new RangeError(`${size} is not between ${SMALLEST} and ${LARGEST}`);
  }

  return size;
}

/** Whether a last window that is not full is given too. */
function checkedPartial(undersized: unknown) {
  const isKnown = undersized === Undersized.ONLY_FULL || undersized === Undersized.ALLOW_PARTIAL;
  if (!isKnown) {
    throw new TypeError(
      `${describeValue(undersized)} is neither "${Undersized.ONLY_FULL}" nor "${Undersized.ALLOW_PARTIAL}"`
    );
  }

  return undersized === Undersized.ALLOW_PARTIAL;
}

function* chunksOf({ record, size }: { record: IteratorRecord; size: number }) {
  let chunk: unknown[] = [];
  while (true) {
    const { isDone, value } = step(record);
    if (isDone) {
      break;
    }

    chunk.push(value);

    if (chunk.length === size) {
      yield* handOver({
        value: chunk,
        open: () => [record]
      });
      chunk = [];
    }
  }

  if (chunk.length > 0) {
    yield chunk;
  }
}

function* windowsOf({ record, size, isPartial }: { record: IteratorRecord; size: number; isPartial: boolean }) {
  const held: unknown[] = [];
  while (true) {
    const { isDone, value } = step(record);
    if (isDone) {
      break;
    }

    if (held.length === size) {
      held.shift();
    }

    held.push(value);

    if (held.length === size) {
      yield* handOver({
        value: [...held],
        open: () => [record]
      });
    }
  }

  const isShort = isPartial && held.length > 0 && held.length < size;
  if (isShort) {
    yield held;
  }
}

const methods = {
  chunks(this: unknown, chunkSize: unknown) {
    const iterator = receiverOf(this);
    const size = guarded({
      open: () => unread(iterator),
      run: () => checkedSize(chunkSize)
    });
    const record = directIterator(iterator);
    return createHelper({
      steps: chunksOf({
        record,
        size
      }),
      open: [record]
    });
  },
  windows(this: unknown, windowSize: unknown, ...[undersized = Undersized.ONLY_FULL]: [undersized?: unknown]) {
    const iterator = receiverOf(this);
    const { size, isPartial } = guarded({
      open: () => unread(iterator),
      run: () => ({
        size: checkedSize(windowSize),
        isPartial: checkedPartial(undersized)
      })
    });
    const record = directIterator(iterator);
    return createHelper({
      steps: windowsOf({
        record,
        size,
        isPartial
      }),
      open: [record]
    });
  }
};

/** Adds `Iterator.prototype.chunks` and `windows` where Node has none. */
export function installIteratorChunking() {
  defineMissing({
    owner: Iterator.prototype,
    methods
  });
}
