// A replaced module's timers would keep running its old code beside the new one, and clearing them would drop work in
// flight. Node has no hook that says which module started a timer, so the two globals are wrapped and ask the call
// stack for the script that called them; the next version of that script takes its timers over.

let observer: ((timer: NodeJS.Timeout) => void) | undefined;

/**
 * Hands `heard` every timer started until the returned function is called, once timers are tracked.
 *
 * @example
 *   const stop = observeTimers(timer => started.add(timer));
 */
export function observeTimers(heard: (timer: NodeJS.Timeout) => void) {
  const previous = observer;
  observer = heard;
  return () => {
    observer = previous;
  };
}

/** The URL of the script that called `below`, as V8 knows it: no source map is applied. */
function callerOf(below: (...parameters: never[]) => unknown) {
  const { prepareStackTrace, stackTraceLimit } = Error;
  Error.prepareStackTrace = (_, sites) => sites[0]?.getFileName();
  Error.stackTraceLimit = 1;
  const holder: { stack?: unknown } = {};
  Error.captureStackTrace(holder, below);
  const { stack } = holder;
  Error.prepareStackTrace = prepareStackTrace;
  Error.stackTraceLimit = stackTraceLimit;
  return typeof stack === "string" ? stack : undefined;
}

function isTimeout(value: unknown): value is NodeJS.Timeout {
  return typeof value === "object" && value !== null && "refresh" in value;
}

function isCallback(value: unknown): value is (this: unknown, ...given: unknown[]) => unknown {
  return typeof value === "function";
}

/** What a tracked timer runs, which a swap may point at the new code, and the set that owns it. */
interface Slot {
  run: (this: unknown, ...given: unknown[]) => unknown;
  isOnce: boolean;
  delay: unknown;
  owner: Set<NodeJS.Timeout>;
}

const slots = new WeakMap<NodeJS.Timeout, Slot>();

/** The timers of replaced versions that the next version of the same script may take over, by script. */
const offered = new Map<string, NodeJS.Timeout[]>();

/** A script's URL without the version query, which every version of it shares. */
function scriptOf(url: string) {
  const query = url.indexOf("?");
  return query === -1 ? url : url.slice(0, query);
}

/**
 * Offers the timers of a version that is being replaced to its next version: one the new code starts of the same kind
 * and delay takes the old one over, which keeps its schedule and fires once, into the new callback.
 *
 * @example
 *   offerTimers({ url: version.url, timers: version.timers });
 */
export function offerTimers({ url, timers }: { url: string; timers: Set<NodeJS.Timeout> }) {
  offered.set(scriptOf(url), [...timers]);
}

/**
 * Ends the offer once the new version ran: a timer it did not take over goes on, owned by the new version, so a
 * pending timeout still fires once and an interval keeps its schedule. What either calls by a top-level name runs the
 * new code, through the module's forwarders.
 *
 * @example
 *   settleTimers({ url: old.url, owner: current.timers });
 */
export function settleTimers({ url, owner }: { url: string; owner: Set<NodeJS.Timeout> | undefined }) {
  const left = offered.get(scriptOf(url)) ?? [];
  offered.delete(scriptOf(url));
  for (const timer of left) {
    const slot = slots.get(timer);
    if (!slot || !owner) {
      continue;
    }

    slot.owner.delete(timer);
    slot.owner = owner;
    owner.add(timer);
  }
}

/** The new version did not run: the old one keeps its timers. */
export function withdrawTimers(url: string) {
  offered.delete(scriptOf(url));
}

function takeOver({ url, slot }: { url: string; slot: Slot }) {
  const candidates = offered.get(scriptOf(url)) ?? [];
  // A timer cleared since it was offered has no slot left
  const index = candidates.findIndex(timer => {
    const old = slots.get(timer);
    return old?.isOnce === slot.isOnce && old.delay === slot.delay;
  });
  const isFound = index !== -1;
  const [timer] = isFound ? candidates.splice(index, 1) : [];
  const old = timer && slots.get(timer);
  if (!timer || !old) {
    return undefined;
  }

  old.owner.delete(timer);
  slots.set(timer, slot);
  slot.owner.add(timer);
  return timer;
}

/**
 * Hands every timer a script starts from now on to its owner. A timeout leaves its owner again once it has fired, as
 * a fired timer still holds its callback and so everything the callback closed over. A timer the script's previous
 * version offered is taken over rather than started again.
 *
 * @param ownerOf - The timers of the script at a URL, or nothing for a script that is never replaced.
 * @returns What puts the globals back.
 * @example
 *   const restore = trackTimers(url => versions.get(url)?.timers);
 */
export function trackTimers(ownerOf: (url: string) => Set<NodeJS.Timeout> | undefined) {
  function wrap<Parameters extends unknown[], Timer>({
    original,
    isOnce
  }: {
    original: (...parameters: Parameters) => Timer;
    isOnce: boolean;
  }) {
    function tracked(...parameters: Parameters) {
      const url = callerOf(tracked);
      const owner = url === undefined ? undefined : ownerOf(url);
      const [callback, delay] = parameters;
      const isUntracked = !owner || url === undefined || !isCallback(callback);
      if (isUntracked) {
        const timer = original(...parameters);
        if (isTimeout(timer)) {
          observer?.(timer);
        }

        return timer;
      }

      const slot: Slot = {
        run: callback,
        isOnce,
        delay,
        owner
      };
      const taken = takeOver({
        url,
        slot
      });
      if (taken) {
        observer?.(taken);
        return taken;
      }

      let started: NodeJS.Timeout | undefined;
      parameters.splice(0, 1, (...given: unknown[]) => {
        const current = started === undefined ? slot : (slots.get(started) ?? slot);
        if (current.isOnce && started) {
          current.owner.delete(started);
        }

        // Node calls a timer's callback on the timer
        current.run.call(started, ...given);
      });
      const timer = original(...parameters);
      // Node answers its own Timeout object, which `clearTimeout` and `clearInterval` both take
      if (isTimeout(timer)) {
        started = timer;
        slots.set(timer, slot);
        owner.add(timer);
        observer?.(timer);
      }

      return timer;
    }

    // `util.promisify` reads a symbol of the original
    Object.defineProperties(tracked, Object.getOwnPropertyDescriptors(original));
    return tracked;
  }

  const originals = {
    setInterval: globalThis.setInterval,
    setTimeout: globalThis.setTimeout,
    clearInterval: globalThis.clearInterval,
    clearTimeout: globalThis.clearTimeout
  };

  // A cleared timer is no work in flight: its owner lets go of it, and no next version takes it over
  function clearing(original: (timer?: NodeJS.Timeout | string | number) => void) {
    return (timer?: NodeJS.Timeout | string | number) => {
      const slot = isTimeout(timer) ? slots.get(timer) : undefined;
      const isTracked = isTimeout(timer) && slot !== undefined;
      if (isTracked) {
        slot.owner.delete(timer);
        slots.delete(timer);
      }

      original(timer);
    };
  }

  Object.assign(globalThis, {
    setInterval: wrap({
      original: originals.setInterval,
      isOnce: false
    }),
    setTimeout: wrap({
      original: originals.setTimeout,
      isOnce: true
    }),
    clearInterval: clearing(originals.clearInterval),
    clearTimeout: clearing(originals.clearTimeout)
  });
  return () => {
    Object.assign(globalThis, originals);
  };
}
