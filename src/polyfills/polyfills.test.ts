import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, it, test } from "node:test";
import { pathToFileURL } from "node:url";

import { polyfills } from "./table.ts";

// The cases of the specification that code can tell apart, run on the framework's own methods: Node's are taken away
// first, in a process of its own, so the tests mean the same on every Node.

const TABLE = pathToFileURL(path.join(import.meta.dirname, "table.ts")).href;
const OWN = `
const owners = [
  [Map.prototype, ["getOrInsert", "getOrInsertComputed"]],
  [WeakMap.prototype, ["getOrInsert", "getOrInsertComputed"]],
  [Iterator, ["concat", "zip", "zipKeyed"]],
  [Iterator.prototype, ["chunks", "windows", "includes", "join"]],
  [Uint8Array, ["fromBase64", "fromHex"]],
  [Uint8Array.prototype, ["toBase64", "toHex", "setFromBase64", "setFromHex"]],
  [Math, ["sumPrecise"]]
];
for (const [owner, names] of owners) for (const name of names) delete owner[name];
const { installPolyfills } = await import(${JSON.stringify(TABLE)});
installPolyfills();
for (const [owner, names] of owners) for (const name of names) {
  const { enumerable, writable, configurable, value } = Object.getOwnPropertyDescriptor(owner, name);
  if (enumerable || !writable || !configurable || value.name !== name) throw new Error("defined wrongly: " + name);
}
const log = [];
/** An iterator that says what is done with it. */
function traced(name, values, { fails = false, throwsOnReturn = false } = {}) {
  let index = 0;
  return {
    __proto__: Iterator.prototype,
    [Symbol.iterator]() { return this; },
    next() {
      if (fails && index === values.length) { log.push(name + " fails"); throw new Error(name + " failed"); }
      return index < values.length ? { done: false, value: values[index++] } : { done: true, value: undefined };
    },
    return() { log.push(name + " closed"); if (throwsOnReturn) throw new Error(name + " did not close"); return {}; }
  };
}
/** What a call gives, or the kind of error it throws with its message. */
function outcome(run) {
  log.length = 0;
  try { const value = run(); return log.length > 0 ? [value, ...log] : value; } catch (error) { return [error.name, ...log]; }
}
`;

const NAN_AND_ZERO = "[[NaN], [-0]]";

/** Each case: what runs, and what it answers. An error answers as its name, then what was done with the iterators. */
const CASES: Readonly<Record<string, readonly (readonly [code: string, expected: unknown])[]>> = {
  "getOrInsert and getOrInsertComputed": [
    ["new Map([[1, undefined]]).getOrInsert(1, 2) === undefined", true],
    [
      `${NAN_AND_ZERO}.map(([key]) => { const map = new Map(); map.getOrInsert(key, "a"); return map.get(key === 0 ? 0 : NaN); })`,
      ["a", "a"]
    ],
    ["Object.is(new Map().getOrInsertComputed(-0, key => key), 0)", true],
    [
      "{ const map = new Map(); map.getOrInsertComputed(1, key => { map.set(key, 'inner'); return 'outer'; }); return map.get(1); }",
      "outer"
    ],
    ["new Map([[1, 'held']]).getOrInsertComputed(1, () => { throw new Error('called'); })", "held"],
    ["new Map([[1, 2]]).getOrInsertComputed(1, 3)", ["TypeError"]],
    ["Map.prototype.getOrInsert.call(new Set(), 1, 2)", ["TypeError"]],
    ["new WeakMap().getOrInsert(1, 2)", ["TypeError"]],
    ["new WeakMap().getOrInsertComputed('a', () => { log.push('called'); })", ["TypeError"]],
    ["new WeakMap().getOrInsertComputed(Symbol.for('a'), () => { log.push('called'); })", ["TypeError"]],
    ["[Map.prototype.getOrInsert.length, WeakMap.prototype.getOrInsertComputed.length]", [2, 2]]
  ],
  "Iterator.concat": [
    ["[...Iterator.concat()]", []],
    ["[...Iterator.concat([1], new Set([2]), 'a'.split(''))]", [1, 2, "a"]],
    ["[...Iterator.concat('ab')]", ["TypeError"]],
    ["[...Iterator.concat({})]", ["TypeError"]],
    [
      "{ const all = Iterator.concat(traced('one', [1, 2]), traced('two', [3])); all.next(); return all.return().done; }",
      [true, "one closed"]
    ],
    ["{ const all = Iterator.concat(traced('one', [1])); return all.return().done; }", true],
    ["Object.prototype.toString.call(Iterator.concat())", "[object Iterator Helper]"]
  ],
  "Iterator.zip": [
    ["[...Iterator.zip([])]", []],
    [
      "[...Iterator.zip([[1, 2, 3], [4, 5]])]",
      [
        [1, 4],
        [2, 5]
      ]
    ],
    ["[...Iterator.zip([[1], [2, 3]], { mode: 'longest' })].map(([one]) => one === undefined)", [false, true]],
    [
      "[...Iterator.zip([[1, 2, 3], [4]], { mode: 'longest', padding: ['a', 'b'] })]",
      [
        [1, 4],
        [2, "b"],
        [3, "b"]
      ]
    ],
    [
      "[...Iterator.zip([[1, 2], [3, 4]], { mode: 'strict' })]",
      [
        [1, 3],
        [2, 4]
      ]
    ],
    ["[...Iterator.zip([traced('one', [1, 2]), traced('two', [3])], { mode: 'strict' })]", ["TypeError", "one closed"]],
    [
      "[...Iterator.zip([traced('one', [1]), traced('two', [2, 3]), traced('three', [4])], { mode: 'strict' })]",
      ["TypeError", "three closed", "two closed"]
    ],
    [
      "[...Iterator.zip([traced('one', [1, 2]), traced('two', [3]), traced('three', [4, 5])])]",
      [[[1, 3, 4]], "three closed", "one closed"]
    ],
    [
      "[...Iterator.zip([traced('one', [1, 2]), traced('two', [], { fails: true }), traced('three', [3])])]",
      ["Error", "two fails", "three closed", "one closed"]
    ],
    [
      "{ const all = Iterator.zip([traced('one', [1]), traced('two', [2])]); return all.return().done; }",
      [true, "two closed", "one closed"]
    ],
    ["Iterator.zip([traced('one', [1]), 5])", ["TypeError", "one closed"]],
    ["Iterator.zip([[1]], { mode: 'sideways' })", ["TypeError"]],
    ["Iterator.zip([[1]], { mode: null })", ["TypeError"]],
    ["Iterator.zip(5)", ["TypeError"]],
    ["[...Iterator.zip([{ next: () => ({ done: true }) }])]", []]
  ],
  "Iterator.zipKeyed": [
    [
      "[...Iterator.zipKeyed({ one: [1, 2], two: ['a'] })]",
      [
        {
          one: 1,
          two: "a"
        }
      ]
    ],
    ["Object.getPrototypeOf(Iterator.zipKeyed({ one: [1] }).next().value) === null", true],
    ["[...Iterator.zipKeyed({ one: [1], gone: undefined })]", [{ one: 1 }]],
    [
      "[...Iterator.zipKeyed({ one: [1, 2], two: [3] }, { mode: 'longest', padding: { two: 'b' } })]",
      [
        {
          one: 1,
          two: 3
        },
        {
          one: 2,
          two: "b"
        }
      ]
    ],
    ["Iterator.zipKeyed(Object.defineProperty({}, 'hidden', { value: 5 })).next().done", true]
  ],
  "Iterator.prototype.chunks and windows": [
    ["[1, 2, 3].values().chunks(2).toArray()", [[1, 2], [3]]],
    ["[].values().chunks(2).toArray()", []],
    [
      "[1, 2, 3].values().windows(2).toArray()",
      [
        [1, 2],
        [2, 3]
      ]
    ],
    ["[1].values().windows(2).toArray()", []],
    ["[1].values().windows(2, 'allow-partial').toArray()", [[1]]],
    ["[1, 2].values().windows(2, 'allow-partial').toArray()", [[1, 2]]],
    ["traced('one', [1]).chunks(0)", ["RangeError", "one closed"]],
    ["traced('one', [1]).chunks(1.5)", ["TypeError", "one closed"]],
    ["traced('one', [1]).chunks('2')", ["TypeError", "one closed"]],
    ["traced('one', [1]).windows(2, 'some')", ["TypeError", "one closed"]],
    ["traced('one', [1, 2, 3]).chunks(2).take(1).toArray()", [[[1, 2]], "one closed"]],
    ["Iterator.prototype.chunks.call(5, 1)", ["TypeError"]]
  ],
  "Iterator.prototype.includes and join": [
    ["[1, NaN].values().includes(NaN)", true],
    ["[-0].values().includes(0)", true],
    ["traced('one', [1, 2]).includes(1)", [true, "one closed"]],
    ["traced('one', [1, 2]).includes(3)", false],
    ["[1, 2].values().includes(1, 1)", false],
    ["[1].values().includes(1, Infinity)", false],
    ["traced('one', [1]).includes(1, -1)", ["RangeError", "one closed"]],
    ["traced('one', [1]).includes(1, '1')", ["TypeError", "one closed"]],
    ["[1, null, undefined, 2].values().join('-')", "1---2"],
    ["[1, 2].values().join()", "1,2"],
    ["[1, 2].values().join(null)", "1null2"],
    ["[].values().join()", ""],
    ["traced('one', [Symbol('a')]).join()", ["TypeError", "one closed"]],
    ["traced('one', [1]).join(Symbol('a'))", ["TypeError", "one closed"]]
  ],
  "Math.sumPrecise": [
    ["Math.sumPrecise([1e20, 0.1, -1e20])", 0.1],
    ["Math.sumPrecise([0.1, 0.2, 0.3])", 0.6],
    ["Object.is(Math.sumPrecise([]), -0)", true],
    ["Object.is(Math.sumPrecise([-0, -0]), -0)", true],
    ["Object.is(Math.sumPrecise([-0, 0]), 0)", true],
    ["Object.is(Math.sumPrecise([1, -1]), 0)", true],
    ["Math.sumPrecise([1e308, 1e308, -1e308])", 1e308],
    ["[Math.sumPrecise([Infinity, 1]), Math.sumPrecise([1e308, 1e308])].every(sum => sum === Infinity)", true],
    ["[Math.sumPrecise([Infinity, -Infinity]), Math.sumPrecise([NaN, 1])].every(Number.isNaN)", true],
    ["Math.sumPrecise([5e-324, 5e-324]) === 1e-323", true],
    ["Math.sumPrecise([2 ** 53, 1]) === 2 ** 53", true],
    ["Math.sumPrecise([2 ** 53, 1, 5e-324]) === 2 ** 53 + 2", true],
    ["Math.sumPrecise([1.7976931348623157e308, 9.979201547673598e291]) === 1.7976931348623157e308", true],
    ["Math.sumPrecise([1.7976931348623157e308, 9.9792015476736e291]) === Infinity", true],
    ["Math.sumPrecise(traced('one', [1, '2']))", ["TypeError", "one closed"]],
    ["Math.sumPrecise([1n])", ["TypeError"]],
    ["Math.sumPrecise()", ["TypeError"]]
  ],
  "Uint8Array to and from base64": [
    ["[...Uint8Array.fromBase64('AQID')]", [1, 2, 3]],
    ["[...Uint8Array.fromBase64(' A Q\\nI = ')]", [1, 2]],
    ["[...Uint8Array.fromBase64('AQI')]", [1, 2]],
    ["Uint8Array.fromBase64('AQI', { lastChunkHandling: 'strict' })", ["SyntaxError"]],
    ["Uint8Array.fromBase64('AQJ=', { lastChunkHandling: 'strict' })", ["SyntaxError"]],
    ["[...Uint8Array.fromBase64('AQJ=')]", [1, 2]],
    ["[...Uint8Array.fromBase64('AQIDBA', { lastChunkHandling: 'stop-before-partial' })]", [1, 2, 3]],
    ["Uint8Array.fromBase64('A')", ["SyntaxError"]],
    ["Uint8Array.fromBase64('AQ=')", ["SyntaxError"]],
    ["Uint8Array.fromBase64('AQ==A')", ["SyntaxError"]],
    ["Uint8Array.fromBase64('_-8')", ["SyntaxError"]],
    ["[...Uint8Array.fromBase64('_-8', { alphabet: 'base64url' })]", [255, 239]],
    ["Uint8Array.fromBase64('/+8=', { alphabet: 'base64url' })", ["SyntaxError"]],
    ["Uint8Array.fromBase64(5)", ["TypeError"]],
    ["Uint8Array.fromBase64('', { alphabet: 'other' })", ["TypeError"]],
    ["new Uint8Array([255, 239]).toBase64()", "/+8="],
    ["new Uint8Array([255, 239]).toBase64({ alphabet: 'base64url', omitPadding: true })", "_-8"],
    [
      "{ const bytes = new Uint8Array(4); return [bytes.setFromBase64('AQIDBAU='), ...bytes]; }",
      [
        {
          read: 4,
          written: 3
        },
        1,
        2,
        3,
        0
      ]
    ],
    [
      "{ const bytes = new Uint8Array(5); return [bytes.setFromBase64('AQIDBAU='), ...bytes]; }",
      [
        {
          read: 8,
          written: 5
        },
        1,
        2,
        3,
        4,
        5
      ]
    ],
    [
      "{ const bytes = new Uint8Array(4); try { bytes.setFromBase64('AQID!'); } catch (error) { return [error.name, ...bytes]; } }",
      ["SyntaxError", 1, 2, 3, 0]
    ],
    ["Uint8Array.prototype.toBase64.call([1])", ["TypeError"]],
    [
      "{ const bytes = new Uint8Array(2); structuredClone(bytes.buffer, { transfer: [bytes.buffer] }); return bytes.toBase64(); }",
      ["TypeError"]
    ]
  ],
  "Uint8Array to and from hexadecimal": [
    ["[...Uint8Array.fromHex('0aFF')]", [10, 255]],
    ["Uint8Array.fromHex('0')", ["SyntaxError"]],
    ["Uint8Array.fromHex('0g')", ["SyntaxError"]],
    ["new Uint8Array([10, 255]).subarray(1).toHex()", "ff"],
    [
      "{ const bytes = new Uint8Array(1); return [bytes.setFromHex('0102'), ...bytes]; }",
      [
        {
          read: 2,
          written: 1
        },
        1
      ]
    ]
  ]
};

/** The answers of every case, from one process. */
function answers() {
  const all = Object.values(CASES)
    .flat()
    .map(([code]) => (code.startsWith("{") ? `() => ${code}` : `() => (${code})`));
  const program = `${OWN}\nconsole.log(JSON.stringify([${all.map(code => `outcome(${code})`).join(",\n")}]));`;
  const { stdout, stderr } = spawnSync(process.execPath, ["--input-type=module", "--eval", program], {
    encoding: "utf8"
  });
  assert.ok(stdout.startsWith("["), stderr);
  const parsed: unknown[] = JSON.parse(stdout);
  return parsed;
}

describe("the framework's own methods answer as the specification says", () => {
  const all = answers();
  let from = 0;
  for (const [title, cases] of Object.entries(CASES)) {
    const own = all.slice(from, from + cases.length);
    from += cases.length;
    it(title, () => {
      for (const [index, [code, expected]] of cases.entries()) {
        assert.deepEqual(own[index], expected, code);
      }
    });
  }
});

test("each part is a module of its own, whose installer its file exports, and is asked for by its name", async () => {
  for (const { file, name, use } of polyfills()) {
    const module: unknown = await import(pathToFileURL(file).href);
    assert.ok(typeof module === "object" && module !== null && name in module, `${file} exports no ${name}`);
    assert.ok(!use.test("const list = [1].map(String);"), `${use} matches code that needs nothing`);
  }
});
