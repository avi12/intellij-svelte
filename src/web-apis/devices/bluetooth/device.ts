import { characteristicInfosSchema } from "#src/web-apis/devices/addon/exports.js";
import type { NativeBluetoothHandle } from "#src/web-apis/devices/addon/exports.js";
import { devicesAddon, trackDevice } from "#src/web-apis/devices/addon/load.js";
import { deviceError, DeviceErrorName, settleAddon } from "#src/web-apis/devices/core/errors.js";

import { BluetoothUUID } from "./uuid.ts";
import type { BluetoothServiceUUID } from "./uuid.ts";

const CHANGED_EVENT = "characteristicvaluechanged";
const DISCONNECTED_EVENT = "gattserverdisconnected";

/** The Bluetooth property bits of a characteristic. */
const PropertyBit = {
  BROADCAST: 0x01,
  READ: 0x02,
  WRITE_WITHOUT_RESPONSE: 0x04,
  WRITE: 0x08,
  NOTIFY: 0x10,
  INDICATE: 0x20,
  AUTHENTICATED_SIGNED_WRITES: 0x40
} as const;

/** What a device told about itself while it advertised. */
export interface BluetoothAdvertisement {
  readonly id: string;
  readonly name: string | undefined;
}

/** What one open connection gives the objects below it. */
interface Connection {
  /** The native device, or a `NetworkError` while it is disconnected. */
  handle(): NativeBluetoothHandle;
}

function bytesOf(source: BufferSource) {
  return ArrayBuffer.isView(source)
    ? new Uint8Array(source.buffer, source.byteOffset, source.byteLength)
    : new Uint8Array(source);
}

function viewOf(bytes: Uint8Array) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** The web's `BluetoothCharacteristicProperties`. */
export class BluetoothCharacteristicProperties {
  readonly broadcast: boolean;
  readonly read: boolean;
  readonly writeWithoutResponse: boolean;
  readonly write: boolean;
  readonly notify: boolean;
  readonly indicate: boolean;
  readonly authenticatedSignedWrites: boolean;
  readonly reliableWrite = false;
  readonly writableAuxiliaries = false;

  constructor(bits: number) {
    this.broadcast = (bits & PropertyBit.BROADCAST) !== 0;
    this.read = (bits & PropertyBit.READ) !== 0;
    this.writeWithoutResponse = (bits & PropertyBit.WRITE_WITHOUT_RESPONSE) !== 0;
    this.write = (bits & PropertyBit.WRITE) !== 0;
    this.notify = (bits & PropertyBit.NOTIFY) !== 0;
    this.indicate = (bits & PropertyBit.INDICATE) !== 0;
    this.authenticatedSignedWrites = (bits & PropertyBit.AUTHENTICATED_SIGNED_WRITES) !== 0;
  }
}

/**
 * The web's `BluetoothRemoteGATTCharacteristic`: a value of a service to read, write and watch.
 *
 * @example
 *   const level = await characteristic.readValue();
 *   console.log(level.getUint8(0));
 */
export class BluetoothRemoteGATTCharacteristic extends EventTarget {
  readonly uuid: string;
  readonly service: BluetoothRemoteGATTService;
  readonly properties: BluetoothCharacteristicProperties;
  value: DataView | null = null;
  oncharacteristicvaluechanged: ((event: Event) => void) | null = null;
  readonly #connection: Connection;

  constructor({
    uuid,
    service,
    properties,
    connection
  }: {
    uuid: string;
    service: BluetoothRemoteGATTService;
    properties: number;
    connection: Connection;
  }) {
    super();
    this.uuid = uuid;
    this.service = service;
    this.properties = new BluetoothCharacteristicProperties(properties);
    this.#connection = connection;
  }

  get #address() {
    return {
      service: this.service.uuid,
      characteristic: this.uuid
    };
  }

  #changed(bytes: Uint8Array) {
    this.value = viewOf(bytes);
    const event = new Event(CHANGED_EVENT);
    this.oncharacteristicvaluechanged?.(event);
    this.dispatchEvent(event);
  }

  async readValue() {
    const bytes = await settleAddon(() => this.#connection.handle().read(this.#address));
    this.#changed(bytes);
    return viewOf(bytes);
  }

  async writeValueWithResponse(value: BufferSource) {
    await settleAddon(() => this.#connection.handle().write(this.#address, bytesOf(value), true));
  }

  async writeValueWithoutResponse(value: BufferSource) {
    await settleAddon(() => this.#connection.handle().write(this.#address, bytesOf(value), false));
  }

  /** The web's older name of `writeValueWithResponse`. */
  writeValue(value: BufferSource) {
    return this.writeValueWithResponse(value);
  }

  /** Starts `characteristicvaluechanged` events; resolves with the characteristic. */
  async startNotifications() {
    await settleAddon(() =>
      this.#connection.handle().subscribe(this.#address, ({ data }) => {
        if (data) {
          this.#changed(data);
        }
      })
    );
    return this;
  }

  async stopNotifications() {
    await settleAddon(() => this.#connection.handle().unsubscribe(this.#address));
    return this;
  }
}

/**
 * The web's `BluetoothRemoteGATTService`.
 *
 * @example
 *   const heart = await server.getPrimaryService("heart_rate");
 *   const measurement = await heart.getCharacteristic("heart_rate_measurement");
 */
export class BluetoothRemoteGATTService {
  readonly uuid: string;
  readonly isPrimary = true;
  readonly device: BluetoothDevice;
  readonly #connection: Connection;

  constructor({ uuid, device, connection }: { uuid: string; device: BluetoothDevice; connection: Connection }) {
    this.uuid = uuid;
    this.device = device;
    this.#connection = connection;
  }

  async getCharacteristics(uuid?: BluetoothServiceUUID) {
    const infos = characteristicInfosSchema.parse(
      await settleAddon(() => this.#connection.handle().characteristics(this.uuid))
    );
    const wanted = uuid === undefined ? undefined : BluetoothUUID.getCharacteristic(uuid);
    const found = infos
      .filter(info => wanted === undefined || info.uuid === wanted)
      .map(
        info =>
          new BluetoothRemoteGATTCharacteristic({
            uuid: info.uuid,
            service: this,
            properties: info.properties,
            connection: this.#connection
          })
      );
    if (found.length === 0) {
      throw deviceError({
        name: DeviceErrorName.NOT_FOUND,
        message: "No characteristic matches."
      });
    }

    return found;
  }

  async getCharacteristic(uuid: BluetoothServiceUUID) {
    const [first] = await this.getCharacteristics(uuid);
    if (!first) {
      throw deviceError({
        name: DeviceErrorName.NOT_FOUND,
        message: "No characteristic matches."
      });
    }

    return first;
  }
}

/**
 * The web's `BluetoothRemoteGATTServer`: the connection to a device. `disconnect()` releases it.
 *
 * @example
 *   const server = await device.gatt.connect();
 *   const services = await server.getPrimaryServices();
 */
export class BluetoothRemoteGATTServer {
  readonly device: BluetoothDevice;
  readonly #id: string;
  readonly #allowed: ReadonlySet<string>;
  #open:
    | {
        handle: NativeBluetoothHandle;
        dispose(): void;
      }
    | undefined;

  constructor({ device, id, allowed }: { device: BluetoothDevice; id: string; allowed: ReadonlySet<string> }) {
    this.device = device;
    this.#id = id;
    this.#allowed = allowed;
  }

  get connected() {
    return this.#open !== undefined;
  }

  async connect() {
    if (this.#open) {
      return this;
    }

    const handle = await settleAddon(() => devicesAddon().openBluetooth(this.#id));
    const dispose = trackDevice(() => this.#disconnected());
    this.#open = {
      handle,
      dispose
    };
    return this;
  }

  /** Releases the device; `gattserverdisconnected` fires on the device. */
  disconnect() {
    this.#open?.dispose();
    this.#disconnected();
  }

  #disconnected() {
    const open = this.#open;
    if (!open) {
      return;
    }

    this.#open = undefined;
    open.handle.close();
    this.device.dispatchEvent(new Event(DISCONNECTED_EVENT));
  }

  #connection() {
    return {
      handle: () => {
        if (!this.#open) {
          throw deviceError({
            name: DeviceErrorName.NETWORK,
            message: "GATT Server is disconnected."
          });
        }

        return this.#open.handle;
      }
    };
  }

  async getPrimaryServices(uuid?: BluetoothServiceUUID) {
    const connection = this.#connection();
    const uuids = await settleAddon(() => connection.handle().services());
    const wanted = uuid === undefined ? undefined : BluetoothUUID.getService(uuid);
    if (wanted !== undefined && !this.#allowed.has(wanted)) {
      throw deviceError({
        name: DeviceErrorName.SECURITY,
        message: `The service ${wanted} was not named in requestDevice's filters or optionalServices.`
      });
    }

    const found = uuids
      .filter(candidate => (wanted === undefined ? this.#allowed.has(candidate) : candidate === wanted))
      .map(
        candidate =>
          new BluetoothRemoteGATTService({
            uuid: candidate,
            device: this.device,
            connection
          })
      );
    if (found.length === 0) {
      throw deviceError({
        name: DeviceErrorName.NOT_FOUND,
        message: "No service matches."
      });
    }

    return found;
  }

  async getPrimaryService(uuid: BluetoothServiceUUID) {
    const [first] = await this.getPrimaryServices(uuid);
    if (!first) {
      throw deviceError({
        name: DeviceErrorName.NOT_FOUND,
        message: "No service matches."
      });
    }

    return first;
  }
}

/**
 * The web's `BluetoothDevice`: what `requestDevice` gives. It stays out of reach (its `gatt` cannot read any service)
 * until `gatt.connect()`, and only for the services `requestDevice` named.
 *
 * @example
 *   const device = await bluetooth.requestDevice({ filters: [{ services: ["heart_rate"] }] });
 *   device.addEventListener("gattserverdisconnected", () => console.log("gone"));
 */
export class BluetoothDevice extends EventTarget {
  readonly id: string;
  readonly name: string | undefined;
  readonly gatt: BluetoothRemoteGATTServer;
  ongattserverdisconnected: ((event: Event) => void) | null = null;

  constructor({ advertisement, allowed }: { advertisement: BluetoothAdvertisement; allowed: ReadonlySet<string> }) {
    super();
    this.id = advertisement.id;
    this.name = advertisement.name;
    this.gatt = new BluetoothRemoteGATTServer({
      device: this,
      id: advertisement.id,
      allowed
    });
  }

  override dispatchEvent(event: Event) {
    if (event.type === DISCONNECTED_EVENT) {
      this.ongattserverdisconnected?.(event);
    }

    return super.dispatchEvent(event);
  }
}
