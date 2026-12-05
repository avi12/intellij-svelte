import { serialPortsSchema, serialSignalsSchema } from "#src/web-apis/devices/addon/exports.js";
import type { DeviceData, NativeSerialHandle } from "#src/web-apis/devices/addon/exports.js";
import { devicesAddon, trackDevice } from "#src/web-apis/devices/addon/load.js";
import { matchesFilters } from "#src/web-apis/devices/core/chooser.js";
import { callAddon, deviceError, DeviceErrorName, settleAddon } from "#src/web-apis/devices/core/errors.js";
import { DeviceEventTarget } from "#src/web-apis/devices/core/events.js";
import { DeviceRegistry } from "#src/web-apis/devices/core/registry.js";
import { FlowControlType, ParityType } from "#src/web-apis/devices/enums.js";

const DEFAULT_DATA_BITS = 8;

/** The web's `SerialOptions`; the buffer is the platform's. */
export interface SerialOptions {
  readonly baudRate: number;
  readonly dataBits?: 7 | 8;
  readonly stopBits?: 1 | 2;
  readonly parity?: ParityType;
  readonly flowControl?: FlowControlType;
}

/** The web's `SerialOutputSignals`. */
export interface SerialOutputSignals {
  readonly dataTerminalReady?: boolean;
  readonly requestToSend?: boolean;
  readonly break?: boolean;
}

/** The web's `SerialPortFilter`. */
export interface SerialPortFilter {
  readonly usbVendorId?: number;
  readonly usbProductId?: number;
}

type PortEntry = ReturnType<typeof serialPortsSchema.parse>[number];

interface OpenPort {
  readonly handle: NativeSerialHandle;
  readonly dispose: () => void;
}

/**
 * The web's `SerialPort`.
 *
 * @example
 *   await port.open({ baudRate: 115_200 });
 *   for await (const chunk of port.readable ?? []) console.log(chunk);
 */
export class SerialPort extends DeviceEventTarget {
  readonly #entry: PortEntry;
  readonly #forget: () => void;
  #open: OpenPort | undefined;
  #input: ReadableStreamDefaultController<Uint8Array> | undefined;
  #readable: ReadableStream<Uint8Array> | null = null;
  #writable: WritableStream<Uint8Array> | null = null;

  constructor({ entry, forget }: { entry: PortEntry; forget: () => void }) {
    super();
    this.#entry = entry;
    this.#forget = forget;
  }

  /** What the port sends, while it is open. */
  get readable() {
    return this.#readable;
  }

  /** What is written to the port, while it is open. */
  get writable() {
    return this.#writable;
  }

  getInfo() {
    return {
      usbVendorId: this.#entry.usbVendorId,
      usbProductId: this.#entry.usbProductId
    };
  }

  async open({
    baudRate,
    dataBits = DEFAULT_DATA_BITS,
    stopBits = 1,
    parity = ParityType.NONE,
    flowControl = FlowControlType.NONE
  }: SerialOptions) {
    if (this.#open) {
      throw deviceError({
        name: DeviceErrorName.INVALID_STATE,
        message: "The port is already open."
      });
    }

    const options = {
      baudRate,
      dataBits,
      stopBits,
      parity,
      flowControl
    };
    const handle = callAddon(() => devicesAddon().openSerial(this.#entry.path, options, event => this.#hear(event)));
    this.#open = {
      handle,
      dispose: trackDevice(() => this.#release(handle))
    };
    this.#readable = this.#createReadable();
    this.#writable = new WritableStream<Uint8Array>({
      write: chunk => settleAddon(() => handle.write(chunk))
    });
  }

  async setSignals({ dataTerminalReady, requestToSend, break: isBreak }: SerialOutputSignals) {
    const { handle } = this.#opened();
    callAddon(() => handle.setSignals(dataTerminalReady, requestToSend, isBreak));
  }

  async getSignals() {
    const { handle } = this.#opened();
    return serialSignalsSchema.parse(callAddon(() => handle.getSignals()));
  }

  async close() {
    this.#opened().dispose();
  }

  async forget() {
    this.#open?.dispose();
    this.#forget();
  }

  #opened() {
    if (!this.#open) {
      throw deviceError({
        name: DeviceErrorName.INVALID_STATE,
        message: "The port is not open."
      });
    }

    return this.#open;
  }

  // The annotation breaks the cycle of a stream that makes the next one
  #createReadable() {
    const created: ReadableStream<Uint8Array> = new ReadableStream<Uint8Array>({
      start: controller => {
        this.#input = controller;
      },
      // As on the web, an open port has a new stream after one was cancelled
      cancel: () => {
        this.#readable = this.#open ? this.#createReadable() : null;
      }
    });
    return created;
  }

  #hear({ data, error }: DeviceData) {
    if (data) {
      this.#input?.enqueue(data);
      return;
    }

    this.#input?.error(
      deviceError({
        name: DeviceErrorName.NETWORK,
        message: error ?? "The device was lost."
      })
    );
    this.#input = undefined;
    this.#open?.dispose();
  }

  #release(handle: NativeSerialHandle) {
    this.#open = undefined;
    handle.close();
    this.#input?.close();
    this.#input = undefined;
    this.#readable = null;
    this.#writable = null;
  }
}

function listEntries() {
  return serialPortsSchema.parse(callAddon(() => devicesAddon().listSerialPorts()));
}

/** The web's `Serial`: the serial ports of the machine the IDE runs on. */
class Serial extends DeviceRegistry<PortEntry, SerialPort> {
  constructor() {
    super({
      list: listEntries,
      keyOf: entry => entry.path,
      grantOf: entry => entry.path,
      create: made => new SerialPort(made),
      eventOf({ type, device }) {
        const event = new Event(type);
        // The web's event is the port's own, bubbling here: its target is the port
        Object.defineProperty(event, "target", { value: device });
        return event;
      }
    });
  }

  /** The ports the user chose in this run that are connected. */
  async getPorts() {
    return this.chosen();
  }

  /** Asks the user for a port. */
  requestPort({ filters }: { readonly filters?: readonly SerialPortFilter[] } = {}) {
    return this.request({
      title: "Choose a serial port",
      isWanted: device =>
        matchesFilters({
          filters,
          device
        }),
      labelOf: ({ path, name }) => (name === undefined ? path : `${name} (${path})`)
    });
  }
}

/**
 * The web's `navigator.serial`.
 *
 * @example
 *   const port = await serial.requestPort({ filters: [{ usbVendorId: 0x2341 }] });
 *   await port.open({ baudRate: 9600 });
 */
export const serial = new Serial();
