// An instance that was disposed is only waiting to be collected. Running a newer setup in it would subscribe and start
// its timers again, which keeps it, and everything its module holds, alive for the rest of the run, running code
// beside the instance that took its place. So the registry hears of a disposal and leaves such an instance alone.

/** The names a disposal goes by: the common method, and the ones `using` and `await using` call. */
const DISPOSERS = ["dispose", Symbol.dispose, Symbol.asyncDispose] as const;

function holderOf({ instance, name }: { instance: object; name: PropertyKey }) {
  let holder: object | null = instance;
  while (holder && !Object.hasOwn(holder, name)) {
    holder = Reflect.getPrototypeOf(holder);
  }

  return holder;
}

/**
 * Keeps track of which instances were disposed.
 *
 * @returns `watch`, which hears an instance's later calls of its disposal methods, and `has`, which says whether one
 *   was called.
 * @example
 *   const disposals = createDisposals();
 *   disposals.watch(instance);
 *   instance.dispose();
 *   disposals.has(instance); // true
 */
export function createDisposals() {
  const disposed = new WeakSet<object>();
  const heard = new WeakSet<object>();

  function watchMethod({ instance, name }: { instance: object; name: PropertyKey }) {
    const holder = holderOf({
      instance,
      name
    });
    // A getter is left alone: reading it here could do anything
    const method: unknown = holder && Reflect.getOwnPropertyDescriptor(holder, name)?.value;
    if (typeof method !== "function" || heard.has(method)) {
      return;
    }

    const isOwn = holder === instance;

    function listened(this: object, ...parameters: unknown[]) {
      disposed.add(instance);
      // Looked up at each call: a later version of the class hands its prototype a new method
      const prototype = Reflect.getPrototypeOf(instance);
      const latest: unknown = isOwn || !prototype ? method : Reflect.get(prototype, name);
      return typeof latest === "function" ? Reflect.apply(latest, this, parameters) : undefined;
    }

    heard.add(listened);
    Reflect.defineProperty(instance, name, {
      configurable: true,
      writable: true,
      enumerable: false,
      value: listened
    });
  }

  return {
    watch(instance: object) {
      for (const name of DISPOSERS) {
        watchMethod({
          instance,
          name
        });
      }
    },
    has: (instance: object) => disposed.has(instance)
  };
}
