import { defineMethods } from "#src/polyfills/define.js";

import { closeAll, type IteratorRecord } from "./record.ts";

// CreateIteratorFromClosure for the helpers of `Iterator`: an object with `next` and `return` over a generator. It is
// no generator itself, since one that never started runs none of its code when it is ended, and the iterators under a
// helper are closed then too.

/** The one prototype every helper of Node's own has, whose methods work on those alone. */
function helperPrototype() {
  const prototype: object | null = Object.getPrototypeOf([].values().map(String));
  return prototype;
}

/**
 * An iterator helper.
 *
 * @param options - The generator that makes its values, and the iterators it reads, which end with it.
 * @returns The helper.
 */
export function createHelper({ steps, open }: { steps: Generator<unknown, void>; open: readonly IteratorRecord[] }) {
  let isStarted = false;
  const helper: object = Object.create(helperPrototype());
  defineMethods({
    owner: helper,
    methods: {
      next() {
        isStarted = true;
        return steps.next();
      },
      return() {
        const wasStarted = isStarted;
        isStarted = true;
        // Ended before anything is closed, so what closing calls finds nothing to run
        const ended = steps.return();
        if (!wasStarted) {
          closeAll({ open });
        }

        return ended;
      }
    }
  });
  return helper;
}

/**
 * Gives a value out of a helper, and closes what it reads when the helper is ended there.
 *
 * @yields {unknown} The value.
 * @example
 *   yield* handOver({ value, open });
 */
export function* handOver({ value, open }: { value: unknown; open: () => readonly IteratorRecord[] }) {
  let isAskedOn = false;
  try {
    yield value;
    isAskedOn = true;
  } finally {
    if (!isAskedOn) {
      closeAll({ open: open() });
    }
  }
}
