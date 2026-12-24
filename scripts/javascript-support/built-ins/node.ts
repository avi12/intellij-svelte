import { type BuiltIn, Support } from "./built-in.ts";

const support = Support.NODE;

/** What the oldest Node the framework supports has, each a proposal of its own. */
export const NODE_BUILT_INS: readonly BuiltIn[] = [
  {
    title: "`DisposableStack`, `AsyncDisposableStack`, `SuppressedError`",
    proposals: ["Explicit Resource Management"],
    webFeatures: ["explicit-resource-management"],
    support,
    body: `const seen: string[] = [];
{
  using stack = new DisposableStack();
  stack.defer(() => seen.push("deferred"));
  stack.adopt("held", held => seen.push(held));
}
return [...seen, typeof AsyncDisposableStack, new SuppressedError(1, 2, "both").message];`,
    expected: ["held", "deferred", "function", "both"]
  },
  {
    title: "`JSON.parse` with the source text, `JSON.rawJSON`",
    proposals: ["JSON.parse source text access"],
    webFeatures: ["json-raw"],
    support,
    body: `const read: unknown = JSON.parse("12345678901234567890", (_key, _value, { source }) => source);
return [read, JSON.stringify({ big: JSON.rawJSON("12345678901234567890") })];`,
    expected: ["12345678901234567890", '{"big":12345678901234567890}']
  },
  {
    title: "`Error.isError`",
    proposals: ["Error.isError"],
    webFeatures: ["is-error"],
    support,
    body: 'return [Error.isError(new TypeError("a")), Error.isError({ message: "a" })];',
    expected: [true, false]
  },
  {
    title: "An error's `cause`",
    proposals: ["Error Cause"],
    webFeatures: ["error-cause"],
    support,
    body: 'return new Error("outer", { cause: "inner" }).cause;',
    expected: "inner"
  },
  {
    title: "`Array.fromAsync`",
    proposals: ["Array.fromAsync"],
    webFeatures: ["array-fromasync"],
    support,
    body: "return Array.fromAsync([Promise.resolve(1), 2], value => value * 2);",
    expected: [2, 4]
  },
  {
    title: "`RegExp.escape`",
    proposals: ["RegExp.escape"],
    webFeatures: ["regexp-escape"],
    support,
    body: 'return new RegExp(RegExp.escape("a.b*")).test("a.b*");',
    expected: true
  },
  {
    title: "`Float16Array`, `Math.f16round`, `DataView` with half floats",
    proposals: ["Float16 on TypedArrays, DataView, Math.f16round"],
    webFeatures: ["float16array"],
    support,
    body: "return [new Float16Array([1.0002])[0], Math.f16round(1.0002), new DataView(new ArrayBuffer(2)).getFloat16(0)];",
    expected: [1, 1, 0]
  },
  {
    title: "`Promise`: `try`, `withResolvers`, `any`, `allSettled`, `finally`",
    proposals: [
      "Promise.try",
      "Promise.withResolvers",
      "Promise.any",
      "Promise.allSettled",
      "Promise.prototype.finally"
    ],
    support,
    body: `const { promise, resolve } = Promise.withResolvers<number>();
resolve(1);
const settled = await Promise.allSettled([Promise.reject(new Error("no"))]);
return [await promise, await Promise.try(() => 2), await Promise.any([Promise.reject(new Error("no")), 3]), settled[0].status, await Promise.resolve(4).finally(() => 5)];`,
    expected: [1, 2, 3, "rejected", 4]
  },
  {
    title: "Iterator helpers",
    proposals: ["Sync Iterator helpers"],
    webFeatures: ["iterator-methods"],
    support,
    body: "return [1, 2, 3, 4].values().filter(value => value % 2 === 0).map(value => value * 2).take(1).toArray();",
    expected: [4]
  },
  {
    title: "`Set`: `union`, `intersection`, `difference`, `isSubsetOf` and the others",
    proposals: ["New Set methods"],
    support,
    body: "return [new Set([1]).union(new Set([2])).size, [...new Set([1, 2]).intersection(new Set([2]))], new Set([1]).isSubsetOf(new Set([1, 2]))];",
    expected: [2, [2], true]
  },
  {
    title: "`ArrayBuffer`: `transfer`, resizable buffers",
    proposals: ["ArrayBuffer transfer", "Resizable and growable ArrayBuffers"],
    support,
    body: `const buffer = new ArrayBuffer(2, { maxByteLength: 8 });
buffer.resize(4);
const moved = buffer.transfer();
return [moved.byteLength, buffer.detached];`,
    expected: [4, true]
  },
  {
    title: "Arrays: `Object.groupBy`, `toSorted`, `with`, `findLast`, `at`, `flatMap`, `includes`",
    proposals: [
      "Array Grouping",
      "Change Array by Copy",
      "Array find from last",
      ".at()",
      "Array.prototype.{flat,flatMap}",
      "Array.prototype.includes"
    ],
    support,
    body: `const list = [3, 1, 2];
return [Object.groupBy(list, value => (value > 1 ? "many" : "one")).many, Map.groupBy(list, value => value % 2).size, list.toSorted(), list.with(0, 9), list.findLast(value => value > 1), list.at(-1), list.flatMap(value => [value, value]).length, list.includes(2)];`,
    expected: [[3, 2], 2, [1, 2, 3], [9, 1, 2], 2, 2, 6, true]
  },
  {
    title: "Strings: `isWellFormed`, `replaceAll`, `matchAll`, `padStart`, `trimEnd`",
    proposals: [
      "Well-Formed Unicode Strings",
      "String.prototype.replaceAll",
      "String.prototype.matchAll",
      "String padding",
      "String.prototype.{trimStart,trimEnd}"
    ],
    support,
    body: 'return ["\\uD800".isWellFormed(), "a-a".replaceAll("a", "b"), [..."a1b2".matchAll(/\\d/g)].length, "7".padStart(2, "0"), "a ".trimEnd()];',
    expected: [false, "b-b", 2, "07", "a"]
  },
  {
    title: "Objects: `hasOwn`, `fromEntries`, `entries`, `getOwnPropertyDescriptors`",
    proposals: [
      "Accessible Object.prototype.hasOwnProperty",
      "Object.fromEntries",
      "Object.values/Object.entries",
      "Object.getOwnPropertyDescriptors"
    ],
    support,
    body: 'return [Object.hasOwn({ a: 1 }, "a"), Object.fromEntries(Object.entries({ a: 1 })), Object.keys(Object.getOwnPropertyDescriptors({ a: 1 }))];',
    expected: [
      true,
      {
        a: 1
      },
      ["a"]
    ]
  },
  {
    title: "Symbols: `description`, as keys of a `WeakMap`",
    proposals: ["Symbol.prototype.description", "Symbols as WeakMap keys"],
    support,
    body: `const key = Symbol("named");
return [key.description, new WeakMap<symbol, number>([[key, 1]]).get(key)];`,
    expected: ["named", 1]
  },
  {
    title: "`WeakRef`, `FinalizationRegistry`, `globalThis`",
    proposals: ["WeakRefs", "globalThis"],
    support,
    body: "const held = {};\nreturn [new WeakRef(held).deref() === held, typeof FinalizationRegistry, typeof globalThis];",
    expected: [true, "function", "object"]
  },
  {
    title: "`SharedArrayBuffer` and `Atomics`, with `waitAsync` and `pause`",
    proposals: ["Shared memory and atomics", "Atomics.waitAsync", "Atomics.pause"],
    support,
    body: `const cells = new Int32Array(new SharedArrayBuffer(4));
Atomics.pause();
Atomics.add(cells, 0, 2);
return [Atomics.load(cells, 0), Atomics.waitAsync(cells, 0, 0).async];`,
    expected: [2, false]
  },
  {
    title: "`JSON.stringify` of half a surrogate pair",
    proposals: ["Well-formed JSON.stringify"],
    support,
    body: 'return JSON.stringify("\\uD800").length;',
    expected: 8
  }
];
