/** A class whose edit has to reach an object made before it. `read` gives "old" in the first version, "new" after. */
export interface LivingClass {
  readonly title: string;
  /** The module's code, which declares `Kept`; `word` is what the version answers with. */
  readonly text: (word: string) => string;
  /** Whether the edit changes a value the object already holds, which it keeps: that is its state, not its code. */
  readonly isStateKept?: boolean;
}

/** What the first version answers with, and the edited one. */
export const FIRST_WORD = "old";
export const EDITED_WORD = "new";

/** The parts of a class, each changed by the edit. */
export const LIVING_CLASSES: readonly LivingClass[] = [
  {
    title: "a method",
    text: word => `class Kept { read() { return "${word}"; } }`
  },
  {
    title: "a private method",
    text: word => `class Kept { #word() { return "${word}"; } read() { return this.#word(); } }`
  },
  {
    title: "a getter and a setter",
    text: word =>
      `class Kept { seen = ""; get word() { return this.seen + "${word}"; } set word(value) { this.seen = value.slice(3); } read() { this.word = "${word}"; return this.word; } }`
  },
  {
    title: "a private getter and setter",
    text: word =>
      `class Kept { #seen = ""; get #word() { return this.#seen; } set #word(value) { this.#seen = value + "${word}"; } read() { this.#word = ""; return this.#word; } }`
  },
  {
    title: "a static method, a private one too",
    text: word =>
      `class Kept { static #word() { return "${word}"; } static word() { return Kept.#word(); } read() { return Kept.word(); } }`
  },
  {
    title: "a static block and a static field",
    text: word =>
      `class Kept { static word = "${word}"; static other; static { this.other = Kept.word; } read() { return Kept.other; } }`
  },
  {
    title: "a method with a computed name, an iterator",
    text: word =>
      `const name = "word"; class Kept { [name]() { return "${word}"; } *[Symbol.iterator]() { yield this[name](); } read() { return [...this].join(""); } }`
  },
  {
    title: "async and generator methods",
    text: word =>
      `class Kept { async *#words() { yield "${word}"; } async read() { let all = ""; for await (const word of this.#words()) all += word; return all; } }`
  },
  {
    title: "a field that holds an arrow function",
    text: word => `class Kept { word = () => "${word}"; read() { return this.word(); } }`
  },
  {
    title: "a private field that holds an arrow function",
    text: word =>
      `class Kept { #own = "!"; #word = () => "${word}" + this.#own; read() { return this.#word().slice(0, 3); } }`
  },
  {
    title: "a new field and a new private one",
    text: word =>
      word === EDITED_WORD
        ? `const o = "n"; class Kept { first = o; #second = "ew"; read() { return this.first + this.#second; } }`
        : `class Kept { read() { return "${word}"; } }`
  },
  {
    title: "a new field with a computed, a quoted or a numeric name",
    text: word =>
      word === EDITED_WORD
        ? `const key = "third"; class Kept { "first part" = "n"; 2 = "e"; [key] = "w"; read() { return this["first part"] + this[2] + this[key]; } }`
        : `class Kept { read() { return "${word}"; } }`
  },
  {
    title: "a new private method, asked for with `in`",
    text: word =>
      word === EDITED_WORD
        ? `class Kept { #word() { return "new"; } read() { return #word in this ? this.#word() : "missing"; } }`
        : `class Kept { read() { return "${word}"; } }`
  },
  {
    title: "a class that freezes its instances",
    text: word =>
      `class Kept { #word; constructor() { Object.freeze(this); } read() { this.#word = "${word}"; return this.#word; } }`
  },
  {
    title: "a subclass of one that freezes its instances, with a new private field",
    text: word =>
      `class Value { constructor() { Object.freeze(this); } } class Kept extends Value { ${word === EDITED_WORD ? '#added = "new";' : ""} read() { return ${word === EDITED_WORD ? "this.#added" : '"old"'}; } }`
  },
  {
    title: "an instance a static field holds, with a new field",
    text: word =>
      `class Kept { static shared = new Kept(); ${word === EDITED_WORD ? 'added = "new";' : ""} read() { return ${word === EDITED_WORD ? "Kept.shared.added" : '"old"'}; } }`
  },
  {
    title: "a new field that reads a `const` below a top-level `await`",
    text: word =>
      word === EDITED_WORD
        ? `class Kept { added = later; read() { return this.added; } } await new Promise(resolve => setTimeout(resolve, 5)); const later = "new";`
        : `class Kept { read() { return "${word}"; } }`
  },
  {
    title: "a constructor's statement",
    text: word => `class Kept { constructor() { this.word = "${word}"; } read() { return this.word; } }`,
    isStateKept: true
  },
  {
    title: "a field's first value",
    text: word => `class Kept { word = "${word}"; read() { return this.word; } }`,
    isStateKept: true
  },
  {
    title: "`using` in a method",
    text: word =>
      `class Kept { #log = ""; #open() { return { [Symbol.dispose]: () => { this.#log = "${word}"; } }; } read() { { using held = this.#open(); } return this.#log; } }`
  },
  {
    title: "a method that calls `super`",
    text: word =>
      `class Base { word() { return "${word}"; } } class Kept extends Base { word() { return super.word(); } read() { return this.word(); } }`
  },
  {
    title: "a subclass of a mixin",
    text: word =>
      `const mix = base => class extends base { word() { return "${word}"; } }; class Kept extends mix(Object) { read() { return this.word(); } }`
  },
  {
    title: "a class expression",
    text: word => `const Kept = class Inner { #word = "${word}"; read() { return Inner.name && "${word}"; } };`
  },
  {
    title: "logical assignment to a private field",
    text: word =>
      `class Kept { #word; read() { this.#word = undefined; this.#word ??= "${word}"; return this.#word; } }`
  }
];
