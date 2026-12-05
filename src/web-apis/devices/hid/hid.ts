import { hidDevicesSchema } from "#src/web-apis/devices/addon/exports.js";
import { devicesAddon } from "#src/web-apis/devices/addon/load.js";
import { matchesFilters } from "#src/web-apis/devices/core/chooser.js";
import { callAddon } from "#src/web-apis/devices/core/errors.js";
import { DeviceRegistry } from "#src/web-apis/devices/core/registry.js";

import { HIDDevice } from "./device.ts";
import type { HidEntry } from "./device.ts";

/** The web's `HIDDeviceFilter`. */
export interface HIDDeviceFilter {
  readonly vendorId?: number;
  readonly productId?: number;
  readonly usagePage?: number;
  readonly usage?: number;
}

/** The web's `HIDConnectionEvent`. */
export class HIDConnectionEvent extends Event {
  readonly device: HIDDevice;

  constructor(type: string, { device }: { device: HIDDevice }) {
    super(type);
    this.device = device;
  }
}

/** The web's `HID`: the human interface devices of the machine the IDE runs on. */
class HID extends DeviceRegistry<HidEntry, HIDDevice> {
  constructor() {
    super({
      list: () => hidDevicesSchema.parse(callAddon(() => devicesAddon().listHidDevices())),
      keyOf: ({ path, usagePage, usage }) => `${path}:${usagePage}:${usage}`,
      grantOf: ({ vendorId, productId, usagePage, usage }) => `${vendorId}:${productId}:${usagePage}:${usage}`,
      create: made => new HIDDevice(made),
      eventOf: ({ type, device }) => new HIDConnectionEvent(type, { device })
    });
  }

  /** The devices the user chose in this run that are connected. */
  async getDevices() {
    return this.chosen();
  }

  /** Asks the user for a device; the array is empty when they cancel, as on the web. */
  async requestDevice({ filters }: { readonly filters: readonly HIDDeviceFilter[] }) {
    try {
      const device = await this.request({
        title: "Choose a HID device",
        isWanted: entry =>
          matchesFilters({
            filters,
            device: entry
          }),
        labelOf: ({ productName, vendorId, productId, usagePage }) =>
          `${productName ?? `Device ${vendorId}:${productId}`} (usage page ${usagePage})`
      });
      return [device];
    } catch (error) {
      if (error instanceof DOMException) {
        return [];
      }

      throw error;
    }
  }
}

/**
 * The web's `navigator.hid`.
 *
 * @example
 *   const [device] = await hid.requestDevice({ filters: [{ usagePage: 0xff00 }] });
 *   await device?.open();
 */
export const hid = new HID();
