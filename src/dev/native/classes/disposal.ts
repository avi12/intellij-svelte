// An instance that was disposed is only waiting to be collected. Running a newer setup in it would subscribe and start
// its timers again, which keeps it, and everything its module holds, alive for the rest of the run, running code
// beside the instance that took its place. So the registry hears of a disposal and leaves such an instance alone.

/** The names a disposal goes by: the common method, and the ones `using` and `await using` call. */
const DISPOSERS = ["dispose", Symbol.dispose, Symbol.asyncDispose] as const;

type Method = (...parameters: unknown[]) => unknown;

function isMethod(value: unknown): value is Method {
  return typeof value === "function";
}

/** The method a chain of prototypes has under a name, and what holds it. A getter is left alone: reading it runs it. */
function methodOf({ object, name }: { object: object; name: PropertyKey }) {
  let holder: object | null = object;
  while (holder) {
    const descriptor = Reflect.getOwnPropertyDescriptor(holder, name);
    if (descriptor) {
      const method: unknown = descriptor.value;
      return isMethod(method)
        ? {
            holder,
            method,
            descriptor
          }
        : undefined;
    }

    holder = Reflect.getPrototypeOf(holder);
  }

  return undefined;
}

/**
 * Keeps track of which instances were disposed.
 *
 * @returns `hear`, which has a class note what its disposal methods are called on, `watch`, which does so for an
 *   instance whose disposal no class it knows holds, `written`, the function a method was before that, and `has`, which
 *   says whether an instance was disposed.
 * @example
 *   const disposals = createDisposals();
 *   disposals.hear(Panel.prototype);
 *   instance.dispose();
 *   disposals.has(instance); // true
 */
export function createDisposals() {
  const disposed = new WeakSet<object>();
  /** The function each one that notes a disposal stands for. */
  const written = new WeakMap<object, Method>();

  /** Has `object` note what its method is called on, `instance` when it is called on nothing. */
  function note({ object, name, instance }: { object: object; name: PropertyKey; instance?: object }) {
    const found = methodOf({
      object,
      name
    });
    if (!found || written.has(found.method)) {
      return;
    }

    const { holder, method, descriptor } = found;
    const isOwn = holder === object;

    function noted(this: unknown, ...parameters: unknown[]) {
      const target = instance ?? this;
      if (typeof target === "object" && target !== null) {
        disposed.add(target);
      }

      // An inherited one is looked up at each call: a later version of its class hands the prototype a new method
      const inherited: unknown = isOwn ? method : Reflect.get(Reflect.getPrototypeOf(object) ?? holder, name);
      return isMethod(inherited) ? Reflect.apply(inherited, this, parameters) : undefined;
    }

    Object.defineProperty(noted, "name", {
      configurable: true,
      value: method.name
    });
    written.set(noted, method);
    // A frozen instance refuses it, which is no error of the code that made it
    Reflect.defineProperty(object, name, {
      configurable: true,
      writable: true,
      enumerable: isOwn && descriptor.enumerable === true,
      value: noted
    });
  }

  return {
    hear(prototype: object) {
      for (const name of DISPOSERS) {
        note({
          object: prototype,
          name
        });
      }
    },
    watch(instance: object) {
      for (const name of DISPOSERS) {
        note({
          object: instance,
          name,
          instance
        });
      }
    },
    written: (value: unknown) => (isMethod(value) ? (written.get(value) ?? value) : undefined),
    has: (instance: object) => disposed.has(instance)
  };
}
