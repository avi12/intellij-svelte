import { type BuiltIn, Support } from "./built-in.ts";

/** What a Node the framework supports may lack. */
export const ADDED_BUILT_INS: readonly BuiltIn[] = [
  {
    title: "`Map` and `WeakMap`: `getOrInsert`, `getOrInsertComputed`",
    proposals: ["Upsert"],
    webFeatures: ["getorinsert"],
    support: Support.POLYFILL,
    body: `const counts = new Map<string, number>([["a", 1]]);
const key = {};
return [counts.getOrInsert("a", 5), counts.getOrInsertComputed("bb", word => word.length), counts.size, new WeakMap<object, number>().getOrInsert(key, 3)];`,
    expected: [1, 2, 2, 3]
  },
  {
    title: "`Iterator.concat`",
    proposals: ["Iterator Sequencing"],
    webFeatures: ["iterator-concat"],
    support: Support.POLYFILL,
    body: "return Iterator.concat([1, 2], new Set([3])).map(value => value * 2).toArray();",
    expected: [2, 4, 6]
  },
  {
    title: "`Iterator.zip`, `Iterator.zipKeyed`",
    proposals: ["Joint Iteration"],
    webFeatures: ["iterator-zip-zipkeyed"],
    support: Support.POLYFILL,
    body: `const pairs = [...Iterator.zip([[1, 2, 3], ["a", "b"]])];
const padded = [...Iterator.zip([[1, 2], ["a"]], { mode: "longest", padding: [0, "-"] })];
const [first] = Iterator.zipKeyed({ count: [1], word: ["a"] });
return [pairs, padded, first?.count, first?.word];`,
    expected: [
      [
        [1, "a"],
        [2, "b"]
      ],
      [
        [1, "a"],
        [2, "-"]
      ],
      1,
      "a"
    ]
  },
  {
    title: "`Iterator.prototype`: `chunks`, `windows`",
    proposals: ["iterator chunking"],
    keys: ["javascript.builtins.Iterator.chunks", "javascript.builtins.Iterator.windows"],
    support: Support.POLYFILL,
    body: `const values = [1, 2, 3];
return [values.values().chunks(2).toArray(), values.values().windows(2).toArray(), values.values().windows(4, "allow-partial").toArray()];`,
    expected: [
      [[1, 2], [3]],
      [
        [1, 2],
        [2, 3]
      ],
      [[1, 2, 3]]
    ]
  },
  {
    title: "`Iterator.prototype.includes`",
    proposals: ["Iterator Includes"],
    webFeatures: ["iterator-includes"],
    support: Support.POLYFILL,
    body: "return [[1, NaN].values().includes(NaN), [1, 2].values().includes(1, 1)];",
    expected: [true, false]
  },
  {
    title: "`Iterator.prototype.join`",
    proposals: ["Iterator Join"],
    webFeatures: ["iterator-join"],
    support: Support.POLYFILL,
    body: 'return new Set(["a", "b"]).values().join(" + ");',
    expected: "a + b"
  },
  {
    title: "`Math.sumPrecise`",
    proposals: ["Math.sumPrecise"],
    webFeatures: ["math-sum-precise"],
    support: Support.POLYFILL,
    body: "return [Math.sumPrecise([1e20, 0.1, -1e20]), Math.sumPrecise([0.1, 0.2, 0.3])];",
    expected: [0.1, 0.6]
  },
  {
    title: "`Uint8Array` to and from base64 and hexadecimal text",
    proposals: ["Uint8Array to/from Base64"],
    webFeatures: ["uint8array-base64-hex"],
    support: Support.POLYFILL,
    body: `const bytes = Uint8Array.fromBase64("_-8", { alphabet: "base64url" });
const target = new Uint8Array(2);
return [bytes.toHex(), bytes.toBase64(), Uint8Array.fromHex("0aff").length, target.setFromBase64("AAEC").written, target.setFromHex("0102").read];`,
    expected: ["ffef", "/+8=", 2, 0, 4]
  },
  {
    title: "`Temporal`",
    proposals: ["Temporal"],
    webFeatures: ["temporal"],
    support: Support.GAP,
    body: "return typeof Temporal;",
    expected: "object",
    note: "Node 26 has it. It is far too large to bring along: with Node 24 use `Date` and `Intl.DateTimeFormat`, or install `temporal-polyfill`"
  }
];
