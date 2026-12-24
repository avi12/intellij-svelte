/** An object whose properties can be anything. */
export type Fields = Readonly<Record<PropertyKey, unknown>>;

/**
 * Gives an object the finished methods of the language it lacks, as the specification defines them: writable, and out
 * of a loop over the object's keys. What the running Node has stays its own.
 *
 * @param options - The object, the methods by their names, and how many parameters they say they have when the
 *   functions say another number.
 * @example
 *   defineMissing({ owner: Map.prototype, methods: { getOrInsert(key, value) {} } });
 */
export function defineMissing({
  owner,
  methods,
  parameters
}: {
  owner: object;
  methods: Readonly<Record<string, object>>;
  parameters?: number;
}) {
  const missing = Object.entries(methods).filter(([name]) => !(name in owner));
  if (parameters !== undefined) {
    for (const [, method] of missing) {
      Object.defineProperty(method, "length", { value: parameters });
    }
  }

  defineMethods({
    owner,
    methods: Object.fromEntries(missing)
  });
}

/**
 * Gives an object methods of its own, which a loop over its keys does not see.
 *
 * @param options - The object, and the methods by their names.
 * @example
 *   defineMethods({ owner: helper, methods: { next() {} } });
 */
export function defineMethods({ owner, methods }: { owner: object; methods: Readonly<Record<string, object>> }) {
  for (const [name, value] of Object.entries(methods)) {
    Object.defineProperty(owner, name, {
      value,
      writable: true,
      configurable: true
    });
  }
}

/**
 * Whether a value is what the specification calls an Object, a function included.
 *
 * @param value - Any value.
 * @returns `true` for what can have properties of its own.
 * @example
 *   isObject(null); // false
 */
export function isObject(value: unknown): value is Fields {
  return (typeof value === "object" && value !== null) || typeof value === "function";
}

/**
 * A value as an error message names it. Never through the value's own `toString`: no argument is asked to be anything.
 *
 * @param value - Any value.
 * @returns Its text, or what kind of object it is.
 * @example
 *   describeValue({}); // "an object"
 */
export function describeValue(value: unknown) {
  if (typeof value === "function") {
    return "a function";
  }

  return isObject(value) ? "an object" : String(value);
}
