import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { setTimeout } from "node:timers/promises";
import { pathToFileURL } from "node:url";

import { reachableClasses } from "#src/dev/native/fixtures/reachable-classes.js";
import { trackTimers } from "#src/dev/native/loading/timers.js";
import { runInOwnScope } from "#src/ide/session.js";

import { CLASSES_KEY, RELEASE_SCOPE_KEY } from "./contract.ts";
import { createClassRegistry } from "./registry.ts";

const folder = mkdtempSync(path.join(tmpdir(), "hot-classes-"));
const pending: (() => void)[] = [];
const failures: string[] = [];
Reflect.set(
  globalThis,
  Symbol.for(CLASSES_KEY),
  createClassRegistry({
    report: line => failures.push(line),
    later: task => pending.push(task)
  })
);
// As a development run has it: each part of a setup runs in a scope of the framework
Reflect.set(globalThis, Symbol.for(RELEASE_SCOPE_KEY), runInOwnScope);

after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);

let versionCount = 0;

/** Runs the next version of the module `id`, and brings the living instances up to date. */
async function version<Exports>({ id, code }: { id: string; code: string }) {
  versionCount += 1;
  const file = path.join(folder, `${id}-${versionCount}.mjs`);
  writeFileSync(
    file,
    reachableClasses({
      code,
      id
    })
  );
  const exports: Exports = await import(pathToFileURL(file).href);
  for (const task of pending.splice(0)) {
    task();
  }

  assert.deepEqual(failures, []);
  return exports;
}

interface Watcher {
  count: number;
  describe: () => string;
  extra?: string;
}

type WatcherClass = new (source: EventEmitter) => Watcher;

interface Counted {
  read?: () => number;
  ticks?: number;
}

interface Kept {
  count: number;
  stop: () => void;
}

interface Ticking {
  ticks: number;
  timer: NodeJS.Timeout;
}

interface Logging {
  log: string[];
}

/** A module's one export, whatever it is named. */
type Exported<Name extends string, Instance> = Record<Name, new () => Instance>;

type ChangesModule = Record<"Changes", WatcherClass>;

const BEFORE = `
export class Changes {
  #seen = [];
  count = 0
  constructor(source) {
    this.source = source;
    source.on("change", () => { this.count += 1; this.#seen.push("old") });
  }
  describe() { return "old " + this.#seen.join() }
  static made = 0;
}`;

const AFTER = `
export class Changes {
  #seen = [];
  count = 0
  constructor(source) {
    this.source = source;
    source.on("change", () => { this.count += 10; this.#seen.push("new") });
    this.extra = "added";
  }
  describe() { return "new " + this.#seen.join() }
  static made = 0;
}`;

describe("an edited class", () => {
  it("reaches a living instance: methods, new setup, one listener, state kept", async () => {
    const source = new EventEmitter();
    const first = await version<ChangesModule>({
      id: "changes",
      code: BEFORE
    });
    const instance = new first.Changes(source);
    source.emit("change");
    assert.equal(instance.describe(), "old old");

    const second = await version<ChangesModule>({
      id: "changes",
      code: AFTER
    });
    assert.equal(source.listenerCount("change"), 1);
    source.emit("change");

    assert.equal(instance.count, 11);
    assert.equal(instance.describe(), "new old,new");
    assert.equal(instance.extra, "added");
    assert.ok(instance instanceof second.Changes);
  });

  it("keeps the value a living instance holds when only its first value was edited, and makes a held one again", async () => {
    function code(count: number) {
      return `import { holdUntilStop } from ${JSON.stringify(import.meta.resolve("#src/ide/session.js"))};
export const released = globalThis.keptReleased ??= [];
export class Kept {
  count = ${count};
  stop = holdUntilStop(() => released.push(${count}));
}`;
    }

    const first = await version<Exported<"Kept", Kept> & { released: number[] }>({
      id: "kept",
      code: code(0)
    });
    const instance = new first.Kept();
    instance.count = 7;
    const { stop } = instance;
    await version({
      id: "kept",
      code: code(1)
    });
    assert.equal(instance.count, 7);
    assert.deepEqual(first.released, [0]);
    assert.notEqual(instance.stop, stop);
  });

  it("adds fields and private methods to a class that had neither", async () => {
    const first = await version<Exported<"Counter", Counted>>({
      id: "counter",
      code: "export class Counter {}"
    });
    const instance = new first.Counter();
    await version({
      id: "counter",
      code: `export class Counter {
        #start = 5
        ticks = 0
        #twice() { return this.#start * 2 }
        read() { return this.#twice() }
      }`
    });
    assert.equal(instance.read?.(), 10);
    assert.equal(instance.ticks, 0);
  });

  it("leaves a disposed instance able to run, and a living one with the new fields", async () => {
    interface Host {
      read: () => string;
      dispose: () => void;
    }

    interface Module {
      make: () => Host;
    }

    const first = await version<Module>({
      id: "host",
      code: `export class Host {
        constructor() { this.voice = "old"; }
        read() { return this.voice; }
        dispose() {}
      }
      export const make = () => new Host();`
    });
    const spent = first.make();
    const living = first.make();
    spent.dispose();

    await version<Module>({
      id: "host",
      code: `export class Host {
        #parts;
        constructor() { this.#parts = { voice: "new" }; }
        read() { return this.#parts.voice; }
        dispose() {}
      }
      export const make = () => new Host();`
    });

    assert.equal(living.read(), "new");
    assert.equal(spent.read(), "old");
  });

  it("hears of a disposal wherever the method is, and runs the newest one", async () => {
    interface Host {
      dispose: () => string;
      starts: number;
    }

    function code({ word, step }: { word: string; step: number }) {
      const held = `starts = 0; begin() { this.starts += ${step}; }`;
      return `
      class Parent { release() { return "${word}"; } dispose() { return this.release(); } }
      export class Child extends Parent { ${held} constructor() { super(); this.begin(${step}); } }
      export class Field { ${held} dispose = () => "${word}"; constructor() { this.begin(${step}); } }
      export class Assigned {
        ${held}
        constructor() { this.begin(${step}); this.dispose = () => "${word}"; }
      }
      export class Frozen extends Parent { constructor() { super(); Object.freeze(this); } get starts() { return 1; } }`;
    }

    type Hosts = Exported<"Child" | "Field" | "Assigned" | "Frozen", Host>;
    const first = await version<Hosts>({
      id: "disposed",
      code: code({
        word: "old",
        step: 1
      })
    });
    const classes = [first.Child, first.Field, first.Assigned, first.Frozen];
    const spent = classes.map(each => new each());
    const living = classes.map(each => new each());
    for (const each of spent) {
      assert.equal(each.dispose(), "old");
    }

    await version<Hosts>({
      id: "disposed",
      code: code({
        word: "new",
        step: 10
      })
    });

    assert.deepEqual(
      spent.map(({ starts }) => starts),
      [1, 1, 1, 1]
    );
    assert.deepEqual(
      living.map(({ starts }) => starts),
      [11, 11, 11, 1]
    );
    assert.deepEqual(
      living.map(each => each.dispose()),
      ["new", "new", "new", "new"]
    );
    assert.deepEqual(
      living.map(each => Object.hasOwn(each, "dispose")),
      [false, true, true, false]
    );
  });

  it("starts a setup's timer again, once", async () => {
    const restore = trackTimers(() => undefined);
    function code(step: number) {
      return `
      export class Ticker {
        ticks = 0
        constructor() { this.timer = setInterval(() => { this.ticks += ${step} }, 5) }
      }`;
    }

    const first = await version<Exported<"Ticker", Ticking>>({
      id: "ticker",
      code: code(1)
    });
    const instance = new first.Ticker();
    await version({
      id: "ticker",
      code: code(100)
    });
    await setTimeout(40);
    clearInterval(instance.timer);
    restore();
    assert.ok(instance.ticks > 0);
    assert.equal(instance.ticks % 100, 0);
  });

  it("runs a new constructor statement of a subclass once", async () => {
    function code(added: string) {
      return `
      class Base { log = [] }
      export class Child extends Base {
        constructor() {
          super();
          this.log.push("first");
          ${added}
        }
      }`;
    }

    const first = await version<Exported<"Child", Logging>>({
      id: "child",
      code: code("")
    });
    const instance = new first.Child();
    await version({
      id: "child",
      code: code('this.log.push("second");')
    });
    await version({
      id: "child",
      code: code('this.log.push("second");')
    });
    assert.deepEqual(instance.log, ["first", "second"]);
  });

  it("keeps a closure over what the constructor declares later, in every version", async () => {
    function code(word: string) {
      return `export const create = () => new Host()
class Host {
  constructor() {
    this.read = () => [conversation, hoisted(), late, new Kind().word].join()
    this.early = hoisted()
    const { conversation } = { conversation: "${word}" }
    function hoisted() { return "up" }
    if (this.early) { var late = "var" }
    class Kind { word = "kind" }
  }
}`;
    }

    interface Exports {
      create: () => { read: () => string };
    }

    const first = await version<Exports>({
      id: "closure",
      code: code("one")
    });
    const instance = first.create();
    assert.equal(instance.read(), "one,up,var,kind");

    const next = await version<Exports>({
      id: "closure",
      code: code("two")
    });
    assert.equal(instance.read(), "two,up,var,kind");
    assert.equal(next.create().read(), "two,up,var,kind");
  });
});
