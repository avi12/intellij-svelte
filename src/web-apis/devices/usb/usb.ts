import { usbDevicesSchema } from "#src/web-apis/devices/addon/exports.js";
import { devicesAddon } from "#src/web-apis/devices/addon/load.js";
import { matchesFilters } from "#src/web-apis/devices/core/chooser.js";
import { callAddon } from "#src/web-apis/devices/core/errors.js";
import { DeviceRegistry } from "#src/web-apis/devices/core/registry.js";

import { USBDevice } from "./device.ts";
import type { UsbEntry } from "./device.ts";

/** The web's `USBDeviceFilter`. */
export interface USBDeviceFilter {
  readonly vendorId?: number;
  readonly productId?: number;
  readonly classCode?: number;
  readonly subclassCode?: number;
  readonly protocolCode?: number;
  readonly serialNumber?: string;
}

/** The web's `USBConnectionEvent`. */
export class USBConnectionEvent extends Event {
  readonly device: USBDevice;

  constructor(type: string, { device }: { device: USBDevice }) {
    super(type);
    this.device = device;
  }
}

/** The web's `USB`: the USB devices of the machine the IDE runs on. */
class USB extends DeviceRegistry<UsbEntry, USBDevice> {
  constructor() {
    super({
      list: () => usbDevicesSchema.parse(callAddon(() => devicesAddon().listUsbDevices())),
      keyOf: entry => entry.key,
      grantOf: ({ vendorId, productId, serialNumber, key }) => `${vendorId}:${productId}:${serialNumber ?? key}`,
      create: made => new USBDevice(made),
      eventOf: ({ type, device }) => new USBConnectionEvent(type, { device })
    });
  }

  /** The devices the user chose in this run that are connected. */
  async getDevices() {
    return this.chosen();
  }

  /** Asks the user for a device. */
  requestDevice({ filters }: { readonly filters: readonly USBDeviceFilter[] }) {
    return this.request({
      title: "Choose a USB device",
      isWanted: ({ deviceClass, deviceSubclass, deviceProtocol, ...device }) =>
        matchesFilters({
          filters,
          device: {
            ...device,
            classCode: deviceClass,
            subclassCode: deviceSubclass,
            protocolCode: deviceProtocol
          }
        }),
      labelOf: ({ productName, vendorId, productId }) => productName ?? `Device ${vendorId}:${productId}`
    });
  }
}

/**
 * The web's `navigator.usb`.
 *
 * @example
 *   const device = await usb.requestDevice({ filters: [{ vendorId: 0x2341 }] });
 *   await device.open();
 */
export const usb = new USB();
