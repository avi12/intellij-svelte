// What of a component's state survives its redraw: plain data. A function, a class instance or a node belongs to the
// version of the component that made it, so it is made again.

const PLAIN_PROTOTYPES: readonly unknown[] = [Object.prototype, null];

function kindOf(value: unknown) {
  if (value === null || value === undefined) {
    return "empty";
  }

  return typeof value === "object" ? Object.prototype.toString.call(value) : typeof value;
}

function entriesOf(value: object) {
  const entries: [unknown, unknown][] =
    value instanceof Map || value instanceof Set ? [...value.entries()] : Object.entries(value);
  return entries;
}

// A container of the source's kind holding the copied entries
function containerOf({ source, entries }: { source: object; entries: readonly [unknown, unknown][] }) {
  if (source instanceof Map) {
    return new Map(entries);
  }

  const items = entries.map(([, item]) => item);
  if (source instanceof Set) {
    return new Set(items);
  }

  return Array.isArray(source) ? items : Object.fromEntries(entries);
}

// The copy in a box, or `null` as soon as something in the value is not plain data
function copyWithin({ source, seen }: { source: unknown; seen: ReadonlySet<object> }) {
  if (typeof source === "function") {
    return null;
  }

  if (typeof source !== "object" || source === null) {
    return { value: source };
  }

  if (source instanceof Date) {
    return { value: new Date(source) };
  }

  const isPlain =
    Array.isArray(source) ||
    source instanceof Set ||
    source instanceof Map ||
    PLAIN_PROTOTYPES.includes(Object.getPrototypeOf(source));
  const isSkipped = !isPlain || seen.has(source);
  if (isSkipped) {
    return null;
  }

  const within = new Set([...seen, source]);
  const entries: [unknown, unknown][] = [];
  for (const [key, item] of entriesOf(source)) {
    const copy = copyWithin({
      source: item,
      seen: within
    });
    if (copy === null) {
      return null;
    }

    entries.push([key, copy.value]);
  }

  return {
    value: containerOf({
      source,
      entries
    })
  };
}

/**
 * Copies plain data: primitives, arrays, plain objects, maps, sets and dates.
 *
 * @param value - Any value.
 * @returns The copy in a box, which tells a copied `undefined` from `null`, a value that is not plain data.
 * @example
 *   const copy = copyOf([{ title: "a" }]);
 */
export function copyOf(value: unknown) {
  return copyWithin({
    source: value,
    seen: new Set()
  });
}

/**
 * Whether two plain values hold the same data.
 *
 * @param options - The two values.
 * @returns `true` when they are of one kind and equal all the way down.
 * @example
 *   isSameData({ left: [1], right: [1] });
 */
export function isSameData({ left, right }: { left: unknown; right: unknown }) {
  if (Object.is(left, right)) {
    return true;
  }

  const isBothObjects = typeof left === "object" && typeof right === "object" && left !== null && right !== null;
  const isOneKind = isBothObjects && kindOf(left) === kindOf(right);
  if (!isOneKind) {
    return false;
  }

  if (left instanceof Date) {
    return right instanceof Date && left.getTime() === right.getTime();
  }

  const first = entriesOf(left);
  const second = new Map(entriesOf(right));
  if (first.length !== second.size) {
    return false;
  }

  for (const [key, value] of first) {
    const isEntrySame =
      second.has(key) &&
      isSameData({
        left: value,
        right: second.get(key)
      });
    if (!isEntrySame) {
      return false;
    }
  }

  return true;
}

/**
 * Whether a kept value can stand where the new initial value is: the same kind, or either side empty.
 *
 * @param options - The value kept and the one the new code starts with.
 * @returns `true` when the kept value fits.
 * @example
 *   isCompatible({ kept: "a", initial: null });
 */
export function isCompatible({ kept, initial }: { kept: unknown; initial: unknown }) {
  const kinds = [kindOf(kept), kindOf(initial)];
  return kinds[0] === kinds[1] || kinds.includes("empty");
}
