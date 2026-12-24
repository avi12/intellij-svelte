import type { SyntaxFeature } from "./feature.ts";

/** Statements and functions. */
export const STATEMENT_SYNTAX: readonly SyntaxFeature[] = [
  {
    title: "The first language: literals, operators, `switch`, `do`, labels, `throw`",
    webFeatures: ["javascript", "array", "number", "object-object", "strings"],
    body: `const seen: unknown[] = [];
let count = 0;
do {
  count += 1;
} while (count < 3);
outer: for (let row = 0; row < 3; row++) {
  switch (row) {
    case 0:
      continue outer;
    case 1:
      seen.push(row);
      break;
    default:
      break outer;
  }
}
const key = "made";
const held = {
  key,
  [key]: 1,
  "quoted-name": 2,
  3: 3,
  get size() {
    return Object.keys(this).length;
  },
  method() {
    return super.toString === Object.prototype.toString;
  }
};
try {
  throw new RangeError("far");
} catch (error) {
  seen.push(error instanceof RangeError && !("missing" in held));
}
const text = "a\\tb\\x41\\u0042\\
c";
debugger;
seen.push(count, held.size, held.method(), text, (count++, 2), ~5 >>> 28, 5 % 3 ^ 7, void 0 === undefined, .5e1, typeof null, [, 1].length);
return seen;`,
    expected: [1, true, 3, 6, true, "a\tbABc", 2, 15, 5, true, 5, "object", 2]
  },
  {
    title: "Async functions, arrows and methods",
    proposals: ["Async functions"],
    webFeatures: ["async-await"],
    body: `const arrow = async (value: number) => (await Promise.resolve(value)) + 1;
const held = {
  async method() {
    return await arrow(1);
  }
};
return [await arrow(0), await held.method()];`,
    expected: [1, 2]
  },
  {
    title: "`for await` and async generators",
    proposals: ["Asynchronous Iteration"],
    webFeatures: ["async-iterators", "async-generators"],
    body: `async function* count() {
  yield 1;
  yield* [2, 3];
}
const seen: number[] = [];
for await (const each of count()) {
  seen.push(each);
}
return seen;`,
    expected: [1, 2, 3]
  },
  {
    title: "Generators and `for … of`",
    webFeatures: ["generators", "iterators"],
    body: `function* walk(): Generator<number, string, number> {
  const given = yield 1;
  return "given " + given;
}
const walking = walk();
const seen: number[] = [];
outer: for (const [index, value] of ["a", "b"].entries()) {
  if (value === "b") continue outer;
  seen.push(index);
}
return [walking.next().value, walking.next(4).value, ...seen];`,
    expected: [1, "given 4", 0]
  },
  {
    title: "`catch` with no binding",
    proposals: ["Optional catch binding"],
    webFeatures: ["optional-catch-binding"],
    body: `try {
  throw new Error("lost");
} catch {
  return "caught";
} finally {
  void 0;
}`,
    expected: "caught"
  },
  {
    title: "The order of `for … in`",
    proposals: ["for-in mechanics"],
    body: `const keys: string[] = [];
for (const key in { late: 1, 2: 1, 1: 1 }) {
  keys.push(key);
}
return keys;`,
    expected: ["1", "2", "late"]
  },
  {
    title: "Trailing commas in parameters and calls",
    proposals: ["Trailing commas in function parameter lists and calls"],
    webFeatures: ["functions"],
    body: `function add(
  one: number,
  two = 2,
) {
  return one + two;
}
return add(
  1,
);`,
    expected: 3
  },
  {
    title: "`let` and `const`, one binding per turn of a loop",
    webFeatures: ["let-const"],
    body: `const reads: (() => number)[] = [];
for (let index = 0; index < 2; index++) {
  reads.push(() => index);
}
return reads.map(read => read());`,
    expected: [0, 1]
  },
  {
    title: "A function's own text",
    proposals: ["Function.prototype.toString revision"],
    body: `function /* kept */ named(  ) { return 1 }
return typeof named.toString() + named();`,
    expected: "string1",
    note: "the text of a function is that of the code that runs, which a build prints anew"
  }
];
