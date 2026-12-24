import type { SyntaxFeature } from "./feature.ts";

const PROPOSAL = ["Explicit Resource Management"];
const FEATURE = ["explicit-resource-management"];

const TRACED = `const seen: string[] = [];
function open(name: string) {
  return {
    name,
    [Symbol.dispose]() {
      seen.push("closed " + name);
    }
  };
}`;

/** `using` and `await using`, wherever each may be. */
export const RESOURCE_SYNTAX: readonly SyntaxFeature[] = [
  {
    title: "`using` in a function, a block, a loop and a method",
    proposals: PROPOSAL,
    webFeatures: FEATURE,
    top: `const log: string[] = [];
class Reader {
  #name = "reader";
  read() {
    using held = { [Symbol.dispose]: () => log.push("closed " + this.#name) };
    log.push(typeof held + " " + this.#name);
  }
}`,
    body: `${TRACED}
log.length = 0;
{
  using first = open("a"), second = open("b");
  seen.push(first.name + second.name);
}
for (using each of [open("c"), open("d")]) {
  seen.push(each.name);
}
using nothing = null;
seen.push(String(nothing));
new Reader().read();
return [...seen, ...log];`,
    expected: [
      "ab",
      "closed b",
      "closed a",
      "c",
      "closed c",
      "d",
      "closed d",
      "null",
      "object reader",
      "closed reader"
    ],
    note: "at the top of a component's `<script>` it is an error: the value would be disposed as soon as the setup ends"
  },
  {
    title: "`using` in the head of a `for (;;)` loop",
    proposals: PROPOSAL,
    webFeatures: FEATURE,
    body: `${TRACED}
for (using once = open("a"); seen.length < 2; ) {
  seen.push(once.name);
}
return seen;`,
    expected: ["a", "a", "closed a"]
  },
  {
    title: "`await using`",
    proposals: PROPOSAL,
    webFeatures: FEATURE,
    body: `const seen: string[] = [];
function open(name: string) {
  return {
    name,
    async [Symbol.asyncDispose]() {
      await null;
      seen.push("closed " + name);
    }
  };
}
{
  await using first = open("a");
  seen.push(first.name);
}
for (await using each of [open("b")]) {
  seen.push(each.name);
}
for await (using each of [{ [Symbol.dispose]: () => seen.push("closed c") }]) {
  seen.push(typeof each);
}
return seen;`,
    expected: ["a", "closed a", "b", "closed b", "object", "closed c"]
  },
  {
    title: "`using` at the top of a module, disposed once the module has run",
    proposals: PROPOSAL,
    webFeatures: FEATURE,
    top: `const order: string[] = [];
using scoped = { name: "module", [Symbol.dispose]: () => order.push("closed") };
order.push(scoped.name);`,
    body: "return order;",
    expected: ["module", "closed"]
  }
];
