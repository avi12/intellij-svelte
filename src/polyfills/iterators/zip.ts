import { defineMissing, describeValue, type Fields, isObject } from "#src/polyfills/define.js";

import { createHelper, handOver } from "./helper.ts";
import { close, closeAll, flattenable, guarded, type IteratorRecord, methodOf, openIterator, step } from "./record.ts";

// `Iterator.zip` and `Iterator.zipKeyed`: https://tc39.es/proposal-joint-iteration/

/** When a zip ends: with the shortest iterable, with the longest, or only with all of them at once. */
const Mode = {
  SHORTEST: "shortest",
  LONGEST: "longest",
  STRICT: "strict"
} as const;
const modes: ReadonlySet<unknown> = new Set(Object.values(Mode));

interface Zip {
  readonly iterators: readonly IteratorRecord[];
  readonly mode: unknown;
  readonly padding: readonly unknown[];
  readonly finish: (results: readonly unknown[]) => unknown;
}

function readOptions({ iterables, options = {} }: { iterables: unknown; options: unknown }) {
  if (!isObject(iterables)) {
    throw new TypeError(`${describeValue(iterables)} is not an object`);
  }

  if (!isObject(options)) {
    throw new TypeError(`${describeValue(options)} is not an object`);
  }

  const { mode: asked } = options;
  const wanted = asked === undefined ? Mode.SHORTEST : asked;
  if (!modes.has(wanted)) {
    throw new TypeError(`${describeValue(wanted)} is no mode: use ${[...modes].join(", ")}`);
  }

  const padding = wanted === Mode.LONGEST ? options["padding"] : undefined;
  if (padding !== undefined && !isObject(padding)) {
    throw new TypeError("padding is not an object");
  }

  return {
    source: iterables,
    mode: wanted,
    padding
  };
}

function iteratorOf(iterable: Fields) {
  const method = methodOf({
    target: iterable,
    key: Symbol.iterator
  });
  return openIterator({
    method,
    target: iterable
  });
}

/** What fills in for each iterator that ended, read from an iterable of as many values. */
function readPadding({ padding, iterators }: { padding: Fields; iterators: readonly IteratorRecord[] }) {
  function open() {
    return iterators;
  }

  const record = guarded({
    open,
    run: () => iteratorOf(padding)
  });
  const values: unknown[] = [];
  let isEnded = false;
  while (values.length < iterators.length && !isEnded) {
    const next = guarded({
      open,
      run: () => step(record)
    });
    isEnded = next.isDone;
    values.push(next.value);
  }

  if (!isEnded) {
    guarded({
      open,
      run: () => close(record)
    });
  }

  // Where it ran out, `undefined` fills in
  return values;
}

/** The iterators of a zip that have not ended, read one value at a time. */
function openIterators(iterators: readonly IteratorRecord[]) {
  const ended = new Set<IteratorRecord>();
  function open() {
    return iterators.filter(record => !ended.has(record));
  }

  return {
    open,
    isOver: () => ended.size === iterators.length,
    /** The next value of one, or that it ended, now or before. */
    read(record: IteratorRecord) {
      if (ended.has(record)) {
        return {
          isDone: true,
          isEnding: false,
          value: undefined
        };
      }

      // One that fails is over: it is not among what is closed
      ended.add(record);
      const next = guarded({
        open,
        run: () => step(record)
      });
      if (!next.isDone) {
        ended.delete(record);
      }

      return {
        ...next,
        isEnding: next.isDone
      };
    }
  };
}

/** Ends a zip where one of its iterators did, as its mode says; answers whether it ends. */
function endAt({
  index,
  iterators,
  mode,
  reading
}: {
  index: number;
  iterators: readonly IteratorRecord[];
  mode: unknown;
  reading: ReturnType<typeof openIterators>;
}) {
  if (mode === Mode.LONGEST) {
    return reading.isOver();
  }

  // In a strict zip the first one ends first, and each of the others right after it
  const isUneven =
    mode === Mode.STRICT && (index > 0 || iterators.slice(1).some(record => !reading.read(record).isDone));
  closeAll({
    open: reading.open(),
    failure: isUneven ? { error: new TypeError("the iterables of a strict zip are not equally long") } : undefined
  });
  return true;
}

function* zipped({ iterators, mode, padding, finish }: Zip) {
  const reading = openIterators(iterators);
  while (iterators.length > 0) {
    const results: unknown[] = [];
    for (const [index, record] of iterators.entries()) {
      const { isDone, isEnding, value } = reading.read(record);
      const isOver =
        isEnding &&
        endAt({
          index,
          iterators,
          mode,
          reading
        });
      if (isOver) {
        return;
      }

      results.push(isDone ? padding[index] : value);
    }

    yield* handOver({
      value: finish(results),
      open: reading.open
    });
  }
}

const methods = {
  zip(iterables: unknown, ...[options]: [options?: unknown]) {
    const { source, mode, padding } = readOptions({
      iterables,
      options
    });
    const iterators: IteratorRecord[] = [];
    const inputs = iteratorOf(source);
    while (true) {
      const { isDone, value } = guarded({
        open: () => iterators,
        run: () => step(inputs)
      });
      if (isDone) {
        break;
      }

      iterators.push(
        guarded({
          open: () => [inputs, ...iterators],
          run: () => flattenable(value)
        })
      );
    }

    return createHelper({
      steps: zipped({
        iterators,
        mode,
        padding: padding
          ? readPadding({
              padding,
              iterators
            })
          : [],
        finish: results => [...results]
      }),
      open: iterators
    });
  },
  zipKeyed(iterables: unknown, ...[options]: [options?: unknown]) {
    const { source, mode, padding } = readOptions({
      iterables,
      options
    });
    const iterators: IteratorRecord[] = [];
    const keys: PropertyKey[] = [];
    for (const key of [...Object.getOwnPropertyNames(source), ...Object.getOwnPropertySymbols(source)]) {
      guarded({
        open: () => iterators,
        run() {
          const isShown = Object.getOwnPropertyDescriptor(source, key)?.enumerable === true;
          const value = isShown ? source[key] : undefined;
          if (value !== undefined) {
            iterators.push(flattenable(value));
            keys.push(key);
          }
        }
      });
    }

    return createHelper({
      steps: zipped({
        iterators,
        mode,
        padding: padding
          ? keys.map(key =>
              guarded({
                open: () => iterators,
                run: () => padding[key]
              })
            )
          : [],
        finish(results) {
          const record: Record<PropertyKey, unknown> = Object.create(null);
          for (const [index, key] of keys.entries()) {
            record[key] = results[index];
          }
          return record;
        }
      }),
      open: iterators
    });
  }
};

/** Adds `Iterator.zip` and `Iterator.zipKeyed` where Node has none. */
export function installIteratorZip() {
  defineMissing({
    owner: Iterator,
    methods
  });
}
