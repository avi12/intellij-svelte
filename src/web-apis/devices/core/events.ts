import { holdUntilStop } from "#src/ide/session.js";

type Listener = NonNullable<Parameters<EventTarget["addEventListener"]>[1]>;

/**
 * An `EventTarget` whose listeners end with the part of the plugin that added them, as its timers do, and which feeds
 * itself only while something listens.
 */
export class DeviceEventTarget extends EventTarget {
  readonly #held = new Map<string, Map<Listener, () => void>>();
  readonly #handlers = new Map<string, (event: Event) => void>();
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
      holdUntilStop(() => this.removeEventListener(type, listener))
    );
    this.#held.set(type, listeners);
    this.#stop ??= this.#watch?.();
  }

  override removeEventListener(...args: Parameters<EventTarget["removeEventListener"]>) {
    super.removeEventListener(...args);
    const [type, listener] = args;
    const listeners = this.#held.get(type);
    if (listener === null || !listeners?.has(listener)) {
      return;
    }

    listeners.get(listener)?.();
    listeners.delete(listener);
    const isIdle = [...this.#held.values()].every(held => held.size === 0);
    if (isIdle) {
      this.#stop?.();
      this.#stop = undefined;
    }
  }

  /** The `on…` handler of an event, or `null`. */
  protected handler(type: string) {
    return this.#handlers.get(type) ?? null;
  }

  /** Sets the `on…` handler of an event. */
  protected setHandler({ type, handler }: { type: string; handler: ((event: Event) => void) | null }) {
    const previous = this.#handlers.get(type);
    if (previous) {
      this.removeEventListener(type, previous);
      this.#handlers.delete(type);
    }

    if (handler) {
      this.#handlers.set(type, handler);
      this.addEventListener(type, handler);
    }
  }
}
