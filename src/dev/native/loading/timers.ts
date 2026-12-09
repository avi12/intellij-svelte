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

/**
 * Hands every timer a script starts from now on to its owner, which clears it when the script is replaced.
 *
 * @param ownerOf - The timers of the script at a URL, or nothing for a script that is never replaced.
 * @returns What puts the globals back.
 * @example
 *   const restore = trackTimers(url => versions.get(url)?.timers);
 */
export function trackTimers(ownerOf: (url: string) => Set<NodeJS.Timeout> | undefined) {
  function wrap<Parameters extends unknown[], Timer>(original: (...parameters: Parameters) => Timer) {
    function tracked(...parameters: Parameters) {
      const url = callerOf(tracked);
      const timer = original(...parameters);
      // Node answers its own Timeout object, which `clearTimeout` and `clearInterval` both take
      const isOwnable = url !== undefined && isTimeout(timer);
      if (isOwnable) {
        ownerOf(url)?.add(timer);
      }

      if (isTimeout(timer)) {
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
    setInterval: wrap(originals.setInterval),
    setTimeout: wrap(originals.setTimeout)
  });
  return () => {
    Object.assign(globalThis, originals);
  };
}
