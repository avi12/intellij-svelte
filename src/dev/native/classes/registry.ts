import { z } from "zod";

import { errorText } from "#src/lib/errors.js";

import { HELD_KEY } from "./contract.ts";
import { createDisposals } from "./disposal.ts";
import { register, type Registrations } from "./registrations.ts";

// What the rewritten classes of a module (`tooling/crates/svelte-hot/src/classes.rs`) report to. A later version of a
// class hands its members to every version before it, so instances that live on run the new methods, and then runs in
// each of them the parts of the setup that are new: nothing that already ran, and nothing that would overwrite what an
// instance holds. A disposed instance stays as it was made: new methods would read fields it was never given.

/** A class: what every version of one is. */
type Constructor = (abstract new (...parameters: never[]) => object) & { readonly prototype: object };

/** What a class is made of: the parts of its setup and the text hashes of its static fields. */
interface Shape {
  units: readonly (readonly [hash: string, name: string | null])[];
  statics: readonly (readonly [name: string, hash: string])[];
}

interface Ran extends Registrations {
  name: string | null;
  /** The function this part made and the instance holds, which is code as a method is, not a value to keep. */
  made?: unknown;
}

/** What one instance ran of one class's setup. */
interface Setup {
  parameters: ArrayLike<unknown>;
  ran: Map<string, Ran>;
}

interface Known {
  versions: Constructor[];
  shape: Shape;
  instances: Set<WeakRef<object>>;
  /** What each instance ran of the class's setup. */
  setups: WeakMap<object, Setup>;
}

const KEPT_STATICS: ReadonlySet<PropertyKey> = new Set(["length", "name", "prototype", Symbol.hasInstance]);

/** A name as the rewrite spells it: `#` marks the symbol a private name became. */
function propertyOf(name: string) {
  const symbol = /^#Symbol\.for\((".*")\)$/u.exec(name)?.[1];
  return symbol === undefined ? name : Symbol.for(z.string().parse(JSON.parse(symbol)));
}

function takeMembers({ target, source, kept }: { target: object; source: object; kept: ReadonlySet<PropertyKey> }) {
  for (const key of Reflect.ownKeys(target)) {
    const isGone = !kept.has(key) && !Object.hasOwn(source, key);
    if (isGone) {
      Reflect.deleteProperty(target, key);
    }
  }

  for (const key of Reflect.ownKeys(source)) {
    const descriptor = Reflect.getOwnPropertyDescriptor(source, key);
    const isTaken = !kept.has(key) && descriptor !== undefined;
    if (isTaken) {
      Reflect.defineProperty(target, key, descriptor);
    }
  }
}

/** Static methods become the new ones; a static field keeps its value unless the text that gives it changed. */
function takeStatics({
  before,
  after,
  known,
  shape
}: {
  before: Constructor;
  after: Constructor;
  known: Known;
  shape: Shape;
}) {
  const earlier = new Map(known.shape.statics);
  for (const [name, hash] of shape.statics) {
    const property = propertyOf(name);
    const isUnchanged = earlier.get(name) === hash && Reflect.has(before, property);
    if (isUnchanged) {
      Reflect.set(after, property, Reflect.get(before, property));
    }
  }

  takeMembers({
    target: before,
    source: after,
    kept: KEPT_STATICS
  });
}

/** Gives an instance a copy of the members it has now, those of its subclass too, before its class takes new ones. */
function keepAsMade({ instance, versions }: { instance: object; versions: readonly Constructor[] }) {
  const chain: object[] = [];
  let prototype = Reflect.getPrototypeOf(instance);
  while (prototype) {
    chain.push(prototype);
    const parent = Reflect.getPrototypeOf(prototype);
    if (versions.some(each => each.prototype === prototype)) {
      let kept = parent;
      for (const each of chain.toReversed()) {
        kept = Object.create(kept, Object.getOwnPropertyDescriptors(each));
      }

      Reflect.setPrototypeOf(instance, kept);
      return;
    }

    prototype = parent;
  }
}

const recordSchema = z.custom<(owner: object) => object>(value => typeof value === "function").optional();

/** Whether an instance holds a value under a name: a private one's is in the record beside it, as the rewrite has it. */
function isHolding({ instance, name }: { instance: object; name: string }) {
  const property = propertyOf(name);
  if (typeof property === "string") {
    return Reflect.has(instance, property);
  }

  const recordOf = recordSchema.parse(Reflect.get(globalThis, Symbol.for(HELD_KEY)));
  return Object.hasOwn(instance, property) || (recordOf !== undefined && Object.hasOwn(recordOf(instance), property));
}

/** `instanceof` the newest version holds for an instance of any version. */
function shareInstances({ versions, latest }: { versions: readonly Constructor[]; latest: Constructor }) {
  Object.defineProperty(latest, Symbol.hasInstance, {
    configurable: true,
    value(this: Constructor, value: unknown) {
      // A subclass inherits this, and holds only for its own
      const candidates = this === latest ? versions : [this];
      return candidates.some(each => Function.prototype[Symbol.hasInstance].call(each, value));
    }
  });
}

function undo(ran: Ran) {
  for (const each of ran.undos.splice(0)) {
    each();
  }
}

/** Whether a part of a setup registered anything that undoing it takes away. */
function isRegistered(ran: Ran) {
  return ran.undos.some(each => each.isHolding?.() ?? true);
}

/**
 * The registry of a development run's classes.
 *
 * @param options - What hears of a part of a setup that threw in a living instance, and when the instances are
 *   brought up to date once the new module has run to its end: its setup may read what it declares below the class.
 * @returns What the rewritten modules call.
 * @example
 *   Reflect.set(globalThis, Symbol.for(CLASSES_KEY), createClassRegistry());
 */
export function createClassRegistry({
  report = console.error,
  later = queueMicrotask
}: {
  report?: (line: string) => void;
  later?: (task: () => void) => void;
} = {}) {
  const classes = new Map<string, Known>();
  const disposals = createDisposals();
  /** By class, what brings its living instances up to date, until the module that declares it has run. */
  const updates = new Map<string, () => void>();
  // An instance nothing keeps is forgotten: a class may make thousands before it is edited, or never be
  const collected = new FinalizationRegistry<{
    instances: Known["instances"];
    reference: WeakRef<object>;
  }>(({ instances, reference }) => instances.delete(reference));

  /** A class as it is known, also before it is defined: a static field may hold an instance of it. */
  function knownOf(key: string) {
    const known = classes.get(key) ?? {
      versions: [],
      shape: {
        units: [],
        statics: []
      },
      instances: new Set(),
      setups: new WeakMap()
    };
    classes.set(key, known);
    return known;
  }

  /** The function an instance holds under a name, if it holds one. */
  function functionIn({ instance, name }: { instance: object; name: string | null }) {
    return name === null ? undefined : disposals.written(Reflect.get(instance, propertyOf(name)));
  }

  function setupOf({ instance, key }: { instance: object; key: string }) {
    const { setups } = knownOf(key);
    const known = setups.get(instance);
    if (known) {
      return known;
    }

    const setup: Setup = {
      parameters: [],
      ran: new Map()
    };
    setups.set(instance, setup);
    return setup;
  }

  function runUnit({
    instance,
    setup,
    hash,
    name,
    task
  }: {
    instance: object;
    setup: Setup;
    hash: string;
    name: string | null;
    task: () => void;
  }) {
    const ran: Ran = {
      name,
      undos: [],
      hasTimer: false
    };
    setup.ran.set(hash, ran);
    register({
      into: ran,
      task
    });
    ran.made = functionIn({
      instance,
      name
    });
    return ran;
  }

  function bringUp({
    instance,
    key,
    shape,
    latest
  }: {
    instance: object;
    key: string;
    shape: Shape;
    latest: Constructor;
  }) {
    const setup = setupOf({
      instance,
      key
    });
    const hashes = new Set(shape.units.map(([hash]) => hash));
    // What the old text registered goes first, so nothing is registered twice
    const undone = new Set<string>();
    for (const [hash, ran] of setup.ran) {
      if (hashes.has(hash)) {
        continue;
      }

      // A handler written as a field runs the new text, unless something else was put in its place since
      const isOwnFunction =
        ran.made !== undefined &&
        ran.made ===
          functionIn({
            instance,
            name: ran.name
          });
      const isMadeAgain = isOwnFunction || isRegistered(ran);
      if (ran.name !== null && isMadeAgain) {
        undone.add(ran.name);
      }

      undo(ran);
      setup.ran.delete(hash);
    }

    for (const [hash, name] of shape.units) {
      const earlier = setup.ran.get(hash);
      if (earlier && !earlier.hasTimer) {
        continue;
      }

      if (earlier) {
        undo(earlier);
      }

      // A value the instance holds stays, unless what made it was just taken away
      const isHeld =
        !earlier &&
        name !== null &&
        !undone.has(name) &&
        isHolding({
          instance,
          name
        });
      if (isHeld) {
        setup.ran.set(hash, {
          name,
          undos: [],
          hasTimer: false
        });
        continue;
      }

      const again: unknown = Reflect.get(latest.prototype, Symbol.for(`${key}#${hash}`));
      try {
        if (typeof again === "function") {
          runUnit({
            instance,
            setup,
            hash,
            name,
            task: () => Reflect.apply(again, instance, Array.from(setup.parameters))
          });
        }
      } catch (error) {
        report(`[hot] a living instance of ${key} kept its old setup: ${errorText(error)}`);
      }
    }
  }

  return {
    define(latest: Constructor, key: string, shape: Shape) {
      disposals.hear(latest.prototype);
      const known = knownOf(key);
      const isFirst = known.versions.length === 0;
      if (isFirst) {
        known.versions.push(latest);
        known.shape = shape;
        return;
      }

      for (const reference of known.instances) {
        const instance = reference.deref();
        if (instance && !disposals.has(instance)) {
          continue;
        }

        if (instance) {
          keepAsMade({
            instance,
            versions: known.versions
          });
        }

        known.instances.delete(reference);
      }

      for (const before of known.versions) {
        takeStatics({
          before,
          after: latest,
          known,
          shape
        });
        takeMembers({
          target: before.prototype,
          source: latest.prototype,
          kept: new Set(["constructor"])
        });
        Object.setPrototypeOf(before.prototype, Object.getPrototypeOf(latest.prototype));
      }

      known.versions.push(latest);
      known.shape = shape;
      shareInstances({
        versions: known.versions,
        latest
      });
      // Not the ones the new module makes from here on, which run its setup
      const living = [...known.instances];
      updates.set(key, () => {
        for (const reference of living) {
          const instance = reference.deref();
          if (!instance || disposals.has(instance)) {
            known.instances.delete(reference);
            continue;
          }

          bringUp({
            instance,
            key,
            shape,
            latest
          });
          // A method this version added, or a new setup assigned
          disposals.watch(instance);
        }
      });
    },
    /** A module ran to its end, so what the setup of its classes reads is there. */
    ran(keys: readonly string[]) {
      for (const key of keys) {
        const update = updates.get(key);
        updates.delete(key);

        if (update) {
          later(update);
        }
      }
    },
    made(instance: object, key: string, parameters: ArrayLike<unknown>) {
      setupOf({
        instance,
        key
      }).parameters = parameters;
      const { instances } = knownOf(key);
      const reference = new WeakRef(instance);
      instances.add(reference);
      collected.register(instance, {
        instances,
        reference
      });
      disposals.watch(instance);
    },
    run(...[instance, key, hash, name, task]: [object, string, string, string | null, () => void]) {
      runUnit({
        instance,
        setup: setupOf({
          instance,
          key
        }),
        hash,
        name,
        task
      });
      // A disposal method the constructor gives its instance
      disposals.watch(instance);
    },
    field(...[instance, key, hash, name, task]: [object, string, string, string | null, () => unknown]) {
      let value: unknown;
      const ran = runUnit({
        instance,
        setup: setupOf({
          instance,
          key
        }),
        hash,
        name,
        task() {
          value = task();
        }
      });
      // The class gives it to the instance once this answers
      ran.made = typeof value === "function" ? value : undefined;
      return value;
    }
  };
}
