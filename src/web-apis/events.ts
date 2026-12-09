import { holdUntilStop } from "#src/ide/session.js";

/** An event in the shape of `chrome.events.Event`: listeners are removed by hand, or when the plugin stops. */
export interface ChromeEvent<Args extends unknown[]> {
  addListener(listener: (...args: Args) => void): void;
  removeListener(listener: (...args: Args) => void): void;
  hasListener(listener: (...args: Args) => void): boolean;
  hasListeners(): boolean;
}

/** What an event does as it gains its first listener and loses its last, like asking the host to watch. */
export interface EventSource {
  /** Starts what feeds the event; returns what stops it. */
  readonly start?: () => () => void;
}

/**
 * Makes one `chrome.*`-shaped event: plugins see `event`, the module that owns it calls `dispatch`.
 *
 * @example
 *   const created = createChromeEvent<[id: number]>();
 *   created.event.addListener(id => console.error(id));
 *   created.dispatch(1);
 *
 * @returns The `event` to hand out and `dispatch`, which calls every listener in the order it was added.
 */
export function createChromeEvent<Args extends unknown[]>({ start }: EventSource = {}) {
  type Listener = (...args: Args) => void;
  const listeners = new Map<Listener, () => void>();
  let stop: (() => void) | undefined;

  function removeListener(listener: Listener) {
    const letGo = listeners.get(listener);
    if (letGo === undefined) {
      return;
    }

    letGo();
    listeners.delete(listener);

    if (listeners.size === 0) {
      stop?.();
      stop = undefined;
    }
  }

  const event: ChromeEvent<Args> = {
    addListener(listener) {
      if (listeners.has(listener)) {
        return;
      }

      if (listeners.size === 0) {
        stop = start?.();
      }

      listeners.set(
        listener,
        holdUntilStop(() => removeListener(listener))
      );
    },
    removeListener,
    hasListener: listener => listeners.has(listener),
    hasListeners: () => listeners.size > 0
  };

  return {
    event,
    /** Calls every listener and resolves once those that returned a promise have finished. */
    async dispatchAndWait(...args: Args) {
      await Promise.all(Array.from(listeners.keys(), listener => Promise.resolve(listener(...args))));
    },
    dispatch(...args: Args) {
      for (const listener of listeners.keys()) {
        listener(...args);
      }
    }
  };
}
