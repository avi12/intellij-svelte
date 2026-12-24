import { defineMissing, describeValue, type Fields, isObject } from "#src/polyfills/define.js";

import { createHelper, handOver } from "./helper.ts";
import { methodOf, openIterator, step } from "./record.ts";

// `Iterator.concat`: https://tc39.es/proposal-iterator-sequencing/

interface Opener {
  readonly method: unknown;
  readonly target: Fields;
}

function openerOf(item: unknown) {
  if (!isObject(item)) {
    throw new TypeError(`${describeValue(item)} is not an object`);
  }

  const method = methodOf({
    target: item,
    key: Symbol.iterator
  });
  if (method === undefined) {
    throw new TypeError("an item of Iterator.concat is not iterable");
  }

  const opener: Opener = {
    method,
    target: item
  };
  return opener;
}

function* valuesOf(openers: readonly Opener[]) {
  for (const opener of openers) {
    const record = openIterator(opener);
    while (true) {
      const { isDone, value } = step(record);
      if (isDone) {
        break;
      }

      yield* handOver({
        value,
        open: () => [record]
      });
    }
  }
}

const methods = {
  concat(...items: readonly unknown[]) {
    const openers = items.map(openerOf);
    return createHelper({
      steps: valuesOf(openers),
      // Each is opened only when it is its turn
      open: []
    });
  }
};

/** Adds `Iterator.concat` where Node has none. */
export function installIteratorConcat() {
  defineMissing({
    owner: Iterator,
    methods
  });
}
