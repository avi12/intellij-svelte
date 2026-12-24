// Which built-ins the Node that runs this lacks: `node probe-keys.mjs < keys.json` reads keys of MDN's compatibility
// data and prints those it has nothing for. Plain JavaScript of its own, so any version of Node can run it.
import { text } from "node:stream/consumers";

const BUILT_INS = "javascript.builtins.";
const NAMESPACES = new Set(["Intl", "Temporal"]);
/** The classes the language has under no global name. */
const HIDDEN = new Map([
  ["TypedArray", () => Object.getPrototypeOf(Int8Array)],
  ["AsyncFunction", () => (async () => {}).constructor],
  ["GeneratorFunction", () => function* sample() {}.constructor],
  ["AsyncGeneratorFunction", () => async function* sample() {}.constructor],
  ["Generator", () => Object.getPrototypeOf(function* sample() {})],
  ["AsyncGenerator", () => Object.getPrototypeOf(async function* sample() {})],
  ["AsyncIterator", () => Object.getPrototypeOf(Object.getPrototypeOf(async function* sample() {}.prototype))],
  ["Segments", () => new Intl.Segmenter().segment("a")]
]);
/** The data's names for what the language spells otherwise. */
const RENAMED = new Map([
  ["defineGetter", "__defineGetter__"],
  ["defineSetter", "__defineSetter__"],
  ["lookupGetter", "__lookupGetter__"],
  ["lookupSetter", "__lookupSetter__"],
  ["proto", "__proto__"],
  ["n", "$1"]
]);
/** What only an instance has, so neither the class nor its prototype says so. */
const INSTANCES = new Map([
  ["TypedArray", () => new Int8Array()],
  ["RegExp", () => /a/u],
  ["Function", () => function sample() {}],
  ["Array", () => []],
  ["String", () => "a"],
  ["Error", () => new Error("sample", { cause: 1 })],
  ["AggregateError", () => new AggregateError([])],
  ["SuppressedError", () => new SuppressedError(1, 2)]
]);
/** A key that says how something behaves (`Array.sort.stable_sorting`), rather than what it is called. */
const BEHAVIOR = /[a-z\d]_[a-z\d]/u;

function isIn({ owner, name }) {
  return owner !== null && (typeof owner === "object" || typeof owner === "function") && name in owner;
}

/** `true` or `false` for what has a name, `undefined` for what has none to look up. */
function isThere(key) {
  const parts = key.slice(BUILT_INS.length).split(".");
  const isNamespaced = NAMESPACES.has(parts[0]) && parts.length > 1;
  const holder = isNamespaced ? globalThis[parts.shift()] : globalThis;
  if (holder === undefined) {
    return false;
  }

  const [name, member, ...others] = parts;
  const hidden = HIDDEN.get(name);
  const isKnown =
    hidden !== undefined ||
    isIn({
      owner: holder,
      name
    });
  if (!isKnown) {
    return BEHAVIOR.test(name) ? undefined : false;
  }

  const isWhole = member === undefined || member === name;
  if (isWhole && others.length === 0) {
    return true;
  }

  const isUnnamed = others.length > 0 || BEHAVIOR.test(member);
  if (isUnnamed) {
    return undefined;
  }

  const owner = hidden?.() ?? holder[name];
  const property = member.startsWith("@@") ? Symbol[member.slice(2)] : (RENAMED.get(member) ?? member);
  const instance = Object(INSTANCES.get(name)?.() ?? {});
  return (
    property !== undefined &&
    [owner, owner.prototype, instance].some(place =>
      isIn({
        owner: place,
        name: property
      })
    )
  );
}

const keys = JSON.parse(await text(process.stdin));
const missing = keys.filter(key => key.startsWith(BUILT_INS) && isThere(key) === false);
console.log(
  JSON.stringify({
    version: process.versions.node,
    missing
  })
);
