// A replaced module's timers would keep running its old code beside the new one. Node has no hook that says which
// module started a timer, so the two globals are wrapped and ask the call stack for the script that called them.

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

/**
 * Makes a one-shot timer's callback say that it fired, so its owner lets go of it. A fired timer still holds its
 * callback, and so everything the callback closed over: kept, every instance that ever started one would live on.
 */
function lettingGo({ parameters, forget }: { parameters: unknown[]; forget: () => NodeJS.Timeout | undefined }) {
  const [callback] = parameters;
  if (!isCallback(callback)) {
    return;
  }

  const run = callback;
  parameters.splice(0, 1, (...given: unknown[]) => {
    // Node calls a timer's callback on the timer
    run.call(forget(), ...given);
  });
}

/**
 * Hands every timer a script starts from now on to its owner, which clears it when the script is replaced. A timeout
 * leaves its owner again once it has fired.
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
      const owned = url === undefined ? undefined : ownerOf(url);
      let started: NodeJS.Timeout | undefined;
      if (owned && isOnce) {
        lettingGo({
          parameters,
          forget() {
            if (started) {
              owned.delete(started);
            }

            return started;
          }
        });
      }

      const timer = original(...parameters);
      // Node answers its own Timeout object, which `clearTimeout` and `clearInterval` both take
      if (isTimeout(timer)) {
        started = timer;
        owned?.add(timer);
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
    setTimeout: globalThis.setTimeout
  };
  Object.assign(globalThis, {
    setInterval: wrap({
      original: originals.setInterval,
      isOnce: false
    }),
    setTimeout: wrap({
      original: originals.setTimeout,
      isOnce: true
    })
  });
  return () => {
    Object.assign(globalThis, originals);
  };
}
