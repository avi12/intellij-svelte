import type { DeviceData, NativeMidiOutput } from "#src/web-apis/devices/addon/exports.js";
import { devicesAddon, trackDevice } from "#src/web-apis/devices/addon/load.js";
import { callAddon, deviceError, DeviceErrorName } from "#src/web-apis/devices/core/errors.js";
import { DeviceEventTarget } from "#src/web-apis/devices/core/events.js";
import { MIDIPortConnectionState, MIDIPortDeviceState, MIDIPortType } from "#src/web-apis/devices/enums.js";

const MESSAGE_EVENT = "midimessage";
const SYSTEM_EXCLUSIVE = 0xf0;

/** The web's `MIDIMessageEvent`. */
export class MIDIMessageEvent extends Event {
  readonly data: Uint8Array;

  constructor(data: Uint8Array) {
    super(MESSAGE_EVENT);
    this.data = data;
  }
}

/** What every port has. */
interface PortDescription {
  readonly id: string;
  readonly name: string;
  readonly hasSysex: boolean;
}

abstract class MIDIPort extends DeviceEventTarget {
  readonly id: string;
  readonly name: string;
  abstract readonly type: MIDIPortType;
  state: MIDIPortDeviceState = MIDIPortDeviceState.CONNECTED;
  protected readonly hasSysex: boolean;
  #dispose: (() => void) | undefined;

  constructor({ id, name, hasSysex }: PortDescription) {
    super();
    this.id = id;
    this.name = name;
    this.hasSysex = hasSysex;
  }

  get connection() {
    return this.#dispose ? MIDIPortConnectionState.OPEN : MIDIPortConnectionState.CLOSED;
  }

  async open() {
    this.connect();
    return this;
  }

  async close() {
    this.#dispose?.();
    return this;
  }

  /** Opens the native port; returns what closes it. */
  protected abstract openNative(): () => void;

  protected connect() {
    if (this.#dispose) {
      return;
    }

    const close = callAddon(() => this.openNative());
    this.#dispose = trackDevice(() => {
      this.#dispose = undefined;
      close();
    });
  }
}

/**
 * The web's `MIDIInput`; a listener of `midimessage` opens it.
 *
 * @example
 *   input.onmidimessage = event => console.log(event);
 */
export class MIDIInput extends MIDIPort {
  readonly type = MIDIPortType.INPUT;

  get onmidimessage() {
    return this.handler(MESSAGE_EVENT);
  }

  set onmidimessage(handler: ((event: Event) => void) | null) {
    this.setHandler({
      type: MESSAGE_EVENT,
      handler
    });
  }

  override addEventListener(...args: Parameters<EventTarget["addEventListener"]>) {
    super.addEventListener(...args);
    const [type] = args;
    if (type === MESSAGE_EVENT) {
      this.connect();
    }
  }

  protected openNative() {
    const handle = devicesAddon().openMidiInput(this.id, event => this.#hear(event));
    return () => handle.close();
  }

  #hear({ data }: DeviceData) {
    const isHidden = !data || (!this.hasSysex && data[0] === SYSTEM_EXCLUSIVE);
    if (isHidden) {
      return;
    }

    this.dispatchEvent(new MIDIMessageEvent(data));
  }
}

/**
 * The web's `MIDIOutput`.
 *
 * @example
 *   output.send([0x90, 60, 127]);
 */
export class MIDIOutput extends MIDIPort {
  readonly type = MIDIPortType.OUTPUT;
  readonly #scheduled = new Set<ReturnType<typeof setTimeout>>();
  #handle: NativeMidiOutput | undefined;

  /** Sends one message, now or at a `performance.now()` time. */
  send(data: Iterable<number>, timestamp = 0) {
    const message = Uint8Array.from(data);
    const isForbidden = !this.hasSysex && message[0] === SYSTEM_EXCLUSIVE;
    if (isForbidden) {
      throw deviceError({
        name: DeviceErrorName.NOT_ALLOWED,
        message: "System exclusive needs requestMIDIAccess({ sysex: true })."
      });
    }

    this.connect();
    const wait = timestamp - performance.now();
    if (wait <= 0) {
      callAddon(() => this.#handle?.send(message));
      return;
    }

    const timer = setTimeout(() => {
      this.#scheduled.delete(timer);
      callAddon(() => this.#handle?.send(message));
    }, wait);
    this.#scheduled.add(timer);
  }

  /** Forgets what is scheduled. */
  clear() {
    for (const timer of this.#scheduled) {
      clearTimeout(timer);
    }

    this.#scheduled.clear();
  }

  protected openNative() {
    const handle = devicesAddon().openMidiOutput(this.id);
    this.#handle = handle;
    return () => {
      this.clear();
      this.#handle = undefined;
      handle.close();
    };
  }
}
