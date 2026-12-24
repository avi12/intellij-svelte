import { defineMissing, describeValue } from "./define.ts";

// `getOrInsert` and `getOrInsertComputed` of `Map` and `WeakMap`: https://tc39.es/proposal-upsert/
// Reading goes through the collection's own methods, which refuse any other receiver as the specification asks.

const KEY_AND_VALUE = 2;

/** What both kinds of collection do, for a key that each checks as it does itself. */
interface Collection {
  has(key: unknown): boolean;
  get(key: unknown): unknown;
  set(key: unknown, value: unknown): unknown;
}

/** The part of a weak set that says whether it can hold a value. */
interface Holder {
  add(value: unknown): unknown;
}

function methodsOf({ prototype, canonical }: { prototype: Collection; canonical: (key: unknown) => unknown }) {
  const { has, get, set } = prototype;
  return {
    getOrInsert(this: Collection, key: unknown, ...[value]: [value: unknown]) {
      if (has.call(this, key)) {
        return get.call(this, key);
      }

      set.call(this, key, value);
      return value;
    },
    getOrInsertComputed(this: Collection, wanted: unknown, ...[callback]: [callback: unknown]) {
      const isHeld = has.call(this, wanted);
      const key = canonical(wanted);
      if (typeof callback !== "function") {
        throw new TypeError(`${describeValue(callback)} is not a function`);
      }

      if (isHeld) {
        return get.call(this, key);
      }

      const value: unknown = callback.call(undefined, key);
      set.call(this, key, value);
      return value;
    }
  };
}

/** The key as a map holds it: there is one zero, whichever was asked for. */
function mapKey(key: unknown) {
  return key === 0 ? 0 : key;
}

/** The key, refused before the callback runs when it cannot be held weakly. */
function weakKey(key: unknown) {
  const probe: Holder = new WeakSet();
  probe.add(key);
  return key;
}

/** Adds `getOrInsert` and `getOrInsertComputed` to `Map` and `WeakMap` where Node has none. */
export function installGetOrInsert() {
  defineMissing({
    owner: Map.prototype,
    parameters: KEY_AND_VALUE,
    methods: methodsOf({
      prototype: Map.prototype,
      canonical: mapKey
    })
  });
  defineMissing({
    owner: WeakMap.prototype,
    parameters: KEY_AND_VALUE,
    methods: methodsOf({
      prototype: WeakMap.prototype,
      canonical: weakKey
    })
  });
}
