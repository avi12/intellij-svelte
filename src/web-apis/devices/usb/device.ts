import type { NativeUsbHandle, usbDevicesSchema } from "#src/web-apis/devices/addon/exports.js";
import { devicesAddon, trackDevice } from "#src/web-apis/devices/addon/load.js";
import { callAddon, deviceError, DeviceErrorName, settleAddon } from "#src/web-apis/devices/core/errors.js";
import { USBDirection, USBTransferStatus } from "#src/web-apis/devices/enums.js";
import type { USBRecipient, USBRequestType } from "#src/web-apis/devices/enums.js";

/** What the addon lists of a USB device. */
export type UsbEntry = ReturnType<typeof usbDevicesSchema.parse>[number];

/** The web's `USBControlTransferParameters`. */
export interface USBControlTransferParameters {
  readonly requestType: USBRequestType;
  readonly recipient: USBRecipient;
  readonly request: number;
  readonly value: number;
  readonly index: number;
}

interface OpenDevice {
  readonly handle: NativeUsbHandle;
  readonly dispose: () => void;
}

function inResult(bytes: Uint8Array) {
  return {
    data: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
    status: USBTransferStatus.OK
  };
}

/**
 * The web's `USBDevice`, without its descriptor tree. A stalled endpoint rejects with `NetworkError`.
 *
 * @example
 *   await device.open();
 *   await device.claimInterface(0);
 *   await device.transferOut(1, new Uint8Array([1]));
 */
export class USBDevice {
  readonly vendorId: number;
  readonly productId: number;
  readonly deviceClass: number;
  readonly deviceSubclass: number;
  readonly deviceProtocol: number;
  readonly manufacturerName: string | undefined;
  readonly productName: string | undefined;
  readonly serialNumber: string | undefined;
  readonly #key: string;
  readonly #forget: () => void;
  #open: OpenDevice | undefined;

  constructor({ entry, forget }: { entry: UsbEntry; forget: () => void }) {
    this.#key = entry.key;
    this.#forget = forget;
    this.vendorId = entry.vendorId;
    this.productId = entry.productId;
    this.deviceClass = entry.deviceClass;
    this.deviceSubclass = entry.deviceSubclass;
    this.deviceProtocol = entry.deviceProtocol;
    this.manufacturerName = entry.manufacturerName;
    this.productName = entry.productName;
    this.serialNumber = entry.serialNumber;
  }

  get opened() {
    return this.#open !== undefined;
  }

  async open() {
    if (this.#open) {
      return;
    }

    const handle = callAddon(() => devicesAddon().openUsb(this.#key));
    this.#open = {
      handle,
      dispose: trackDevice(() => {
        this.#open = undefined;
        handle.close();
      })
    };
  }

  async close() {
    this.#open?.dispose();
  }

  async forget() {
    await this.close();
    this.#forget();
  }

  async selectConfiguration(configurationValue: number) {
    this.#call(handle => handle.selectConfiguration(configurationValue));
  }

  async claimInterface(interfaceNumber: number) {
    this.#call(handle => handle.claimInterface(interfaceNumber));
  }

  async releaseInterface(interfaceNumber: number) {
    this.#call(handle => handle.releaseInterface(interfaceNumber));
  }

  // Positional, as the web's is
  async selectAlternateInterface(interfaceNumber: number, alternateSetting: number) {
    this.#call(handle => handle.selectAlternateInterface(interfaceNumber, alternateSetting));
  }

  async controlTransferIn(setup: USBControlTransferParameters, length: number) {
    const bytes = await this.#settle(handle => handle.controlTransferIn({ ...setup }, length));
    return inResult(bytes);
  }

  async controlTransferOut(setup: USBControlTransferParameters, data: Uint8Array = new Uint8Array()) {
    await this.#settle(handle => handle.controlTransferOut({ ...setup }, data));
    return {
      bytesWritten: data.byteLength,
      status: USBTransferStatus.OK
    };
  }

  async transferIn(endpointNumber: number, length: number) {
    return inResult(await this.#settle(handle => handle.transferIn(endpointNumber, length)));
  }

  async transferOut(endpointNumber: number, data: Uint8Array) {
    return {
      bytesWritten: await this.#settle(handle => handle.transferOut(endpointNumber, data)),
      status: USBTransferStatus.OK
    };
  }

  async clearHalt(direction: USBDirection, endpointNumber: number) {
    this.#call(handle => handle.clearHalt(endpointNumber, direction === USBDirection.IN));
  }

  async reset() {
    this.#call(handle => handle.reset());
  }

  #handle() {
    if (!this.#open) {
      throw deviceError({
        name: DeviceErrorName.INVALID_STATE,
        message: "The device is not open."
      });
    }

    return this.#open.handle;
  }

  #call(action: (handle: NativeUsbHandle) => void) {
    const handle = this.#handle();
    callAddon(() => action(handle));
  }

  #settle<Result>(action: (handle: NativeUsbHandle) => Promise<Result>) {
    const handle = this.#handle();
    return settleAddon(() => action(handle));
  }
}
