import type { SyntaxFeature } from "./feature.ts";

const CLASS_FIELDS = "Class fields, Private methods, and Static class features";

/** The parts of a class. Each class is at the top of its module, where an edit hands living instances the new code. */
export const CLASS_SYNTAX: readonly SyntaxFeature[] = [
  {
    title: "Classes: `extends`, `super`, `new.target`",
    webFeatures: ["class-syntax"],
    top: `class Shape {
  kind: string;
  constructor(kind: string) {
    this.kind = kind + (new.target === Square ? "!" : "?");
  }
  describe() {
    return "a " + this.kind;
  }
}
class Square extends Shape {
  constructor() {
    super("square");
  }
  override describe() {
    return super.describe() + " with sides";
  }
}`,
    body: 'return [new Square().describe(), new Shape("line").describe()];',
    expected: ["a square! with sides", "a line?"]
  },
  {
    title: "Class fields: public, private, computed, static and with no value",
    proposals: [CLASS_FIELDS],
    top: `const label = "computed";
const o = "outer";
class Fields {
  plain = 1;
  "quoted name" = 2;
  [label] = 3;
  4 = 4;
  empty: string | undefined;
  arrow = () => this.#secret;
  letter = o;
  #secret = 5;
  static shared = 6;
  static #hidden = 7;
  static read() {
    return Fields.#hidden + Fields.shared;
  }
}`,
    body: `const made = new Fields();
return [made.plain, made["quoted name"], made[label], made[4], "empty" in made, made.arrow(), made.letter, Fields.read()];`,
    expected: [1, 2, 3, 4, true, 5, "outer", 13]
  },
  {
    title: "Class fields that use an import, `import()` or `import.meta`",
    top: `import { one } from "./parts/values.ts";
class Loader {
  first = one;
  page = import.meta.url.slice(0, 5);
  load = async () => {
    const { one: loaded } = await import("./parts/values.ts");
    return loaded;
  };
}`,
    body: `const loader = new Loader();
return [loader.first, loader.page, await loader.load(), loader.load.name];`,
    expected: [1, "file:", 1, "load"]
  },
  {
    title: "Private fields of a frozen instance, and what lists an instance",
    top: `class Value {
  constructor() {
    Object.freeze(this);
  }
}
class Money extends Value {
  #cents = 2;
  #spend = () => --this.#cents;
  spend() {
    return this.#spend();
  }
}
class Purse {
  label = "purse";
  #cents = 5;
  total() {
    return this.#cents;
  }
}`,
    body: `const purse = new Purse();
return [new Money().spend(), purse.total(), Reflect.ownKeys(purse), { ...purse }];`,
    expected: [1, 5, ["label"], { label: "purse" }]
  },
  {
    title: "Private methods, getters and setters, their static forms too",
    proposals: [CLASS_FIELDS],
    top: `class Account {
  #cents = 100;
  get #total() {
    return this.#cents / 100;
  }
  set #total(value: number) {
    this.#cents = value * 100;
  }
  #add(value: number) {
    this.#total += value;
  }
  async #later() {
    return this.#total;
  }
  *#each() {
    yield this.#cents;
  }
  static #made = 0;
  static #count() {
    return ++Account.#made;
  }
  static open() {
    Account.#made = 0;
    Account.#count();
    return new Account();
  }
  async deposit(value: number) {
    this.#add(value);
    this.#cents++;
    this.#add(1);
    return [await this.#later(), ...this.#each(), Account.#count()];
  }
}`,
    body: "return Account.open().deposit(2);",
    expected: [4.01, 401, 2]
  },
  {
    title: "`?.#field`",
    proposals: ["Optional Chaining"],
    top: `class Linked {
  #next: Linked | undefined;
  #name: string;
  constructor(name: string, next?: Linked) {
    this.#name = name;
    this.#next = next;
  }
  names() {
    return [this.#next?.#name, this.#next?.#next?.#name ?? "none", this?.#text()];
  }
  #text() {
    return "text of " + this.#name;
  }
}`,
    body: 'return new Linked("one", new Linked("two")).names();',
    expected: ["two", "none", "text of one"],
    typeGap: "TypeScript refuses it (TS18030): test the object first"
  },
  {
    title: "`#field in object`",
    proposals: ["Ergonomic brand checks for Private Fields"],
    top: `class Branded {
  #brand = true;
  #method() {
    return this.#brand;
  }
  static is(value: object) {
    return #brand in value && #method in value && value.#method();
  }
}`,
    body: "return [Branded.is(new Branded()), Branded.is({})];",
    expected: [true, false]
  },
  {
    title: "Static initialization blocks",
    proposals: ["Class Static Block"],
    top: `let peek: (made: Boxed) => number;
class Boxed {
  #value = 9;
  static ready: string[] = [];
  static {
    peek = made => made.#value;
    this.ready.push("first");
  }
  static {
    Boxed.ready.push("second");
  }
}`,
    body: "return [peek(new Boxed()), ...Boxed.ready];",
    expected: [9, "first", "second"]
  },
  {
    title: "Accessors, computed, generator and async methods",
    webFeatures: ["generators", "async-generators"],
    top: `const method = "made";
const field = "madeHere";
class Members {
  #list = [1, 2];
  get size() {
    return this.#list.length;
  }
  set size(value: number) {
    this.#list.length = value;
  }
  [field] = "field";
  [method]() {
    return "method";
  }
  *[Symbol.iterator]() {
    yield* this.#list;
  }
  async *slowly() {
    for (const each of this) {
      yield each * 2;
    }
  }
  async first() {
    return this.#list[0];
  }
}`,
    body: `const members = new Members();
const slow: number[] = [];
for await (const each of members.slowly()) {
  slow.push(each);
}
members.size = 1;
return [...members, members.size, members.made(), members[field], await members.first(), ...slow];`,
    expected: [1, 1, "method", "field", 1, 2, 4]
  },
  {
    title: "Class expressions, anonymous default classes and mixins",
    top: `const Named = class Inner {
  who = Inner.name;
};
function loud<Base extends new (...given: any[]) => { who: string }>(base: Base) {
  return class extends base {
    shout = this.who.toUpperCase();
  };
}
class Loud extends loud(Named) {}`,
    body: "return [new Named().who, new Loud().shout];",
    expected: ["Inner", "INNER"]
  }
];
