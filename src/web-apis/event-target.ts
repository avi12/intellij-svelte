import { getEventListeners } from "node:events";

import { holdUntilStop } from "#src/ide/session.js";

type Listener = NonNullable<Parameters<EventTarget["addEventListener"]>[1]>;
type Handler = (event: Event) => void;

/**
 * An `EventTarget` whose listeners end with the part of the plugin that added them, as its timers do, and which feeds
 * itself only while something listens. What feeds it keeps it alive, so an object nothing but its listeners knows goes
 * on telling them, as in a browser, and is garbage once the last one is gone.
 */
export class HeldEventTarget extends EventTarget {
  readonly #held = new Map<string, Map<Listener, () => void>>();
  readonly #handlers = new Map<
    string,
    {
      handler: Handler;
      listener: Handler;
    }
  >();
  readonly #watch: (() => () => void) | undefined;
  #stop: (() => void) | undefined;

  constructor(watch?: () => () => void) {
    super();
    this.#watch = watch;
  }

  override addEventListener(...args: Parameters<EventTarget["addEventListener"]>) {
    super.addEventListener(...args);
    const [type, listener] = args;
    const listeners = this.#held.get(type) ?? new Map<Listener, () => void>();
    if (listener === null || listeners.has(listener)) {
      return;
    }

    listeners.set(
      listener,
      holdUntilStop(() => {
        this.removeEventListener(type, listener);
        this.removeEventListener(type, listener, true);
      })
    );
    this.#held.set(type, listeners);
    this.#settle(type);
  }

  override removeEventListener(...args: Parameters<EventTarget["removeEventListener"]>) {
    const [type, listener, options] = args;
    // Node 24 reads `capture` of an object alone here, and keeps the listener when it is given `true`
    super.removeEventListener(type, listener, typeof options === "boolean" ? { capture: options } : options);
    this.#settle(type);
  }

  override dispatchEvent(event: Event) {
    const isAccepted = super.dispatchEvent(event);
    this.#settle(event.type);
    return isAccepted;
  }

  /** The `on…` handler of an event, or `null`. */
  protected handler(type: string) {
    return this.#handlers.get(type)?.handler ?? null;
  }

  /** Sets the `on…` handler of an event, which is told apart from the same function added as a listener. */
  protected setHandler({ type, handler }: { type: string; handler: Handler | null }) {
    const previous = this.#handlers.get(type);
    if (previous) {
      this.#handlers.delete(type);
      this.removeEventListener(type, previous.listener);
    }

    if (handler) {
      const listener = (event: Event) => handler.call(this, event);
      this.#handlers.set(type, {
        handler,
        listener
      });
      this.addEventListener(type, listener);
    }
  }

  // The platform is asked who listens, as it ends a listener by itself too (`once`, or a `signal` that aborted already)
  #settle(type: string) {
    const listening = new Set<unknown>(getEventListeners(this, type));
    const listeners = this.#held.get(type) ?? [];
    for (const [listener, letGo] of listeners) {
      if (!listening.has(listener)) {
        letGo();
        this.#held.get(type)?.delete(listener);
      }
    }

    const isHeard = [...this.#held.values()].some(({ size }) => size > 0);
    if (isHeard) {
      this.#stop ??= this.#watch?.();
      return;
    }

    this.#stop?.();
    this.#stop = undefined;
  }
}
