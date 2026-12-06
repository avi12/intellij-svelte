import { bluetoothAdvertsSchema } from "#src/web-apis/devices/addon/exports.js";
import { devicesAddon } from "#src/web-apis/devices/addon/load.js";
import { chooseDevice } from "#src/web-apis/devices/core/chooser.js";
import { settleAddon } from "#src/web-apis/devices/core/errors.js";

import { BluetoothDevice } from "./device.ts";
import { BluetoothUUID } from "./uuid.ts";
import type { BluetoothServiceUUID } from "./uuid.ts";

const SCAN_MS = 4000;

/** The web's `BluetoothLEScanFilter`. */
export interface BluetoothLEScanFilter {
  readonly services?: readonly BluetoothServiceUUID[];
  readonly name?: string;
  readonly namePrefix?: string;
}

/** The web's `RequestDeviceOptions`: filters, or `acceptAllDevices`. */
export type RequestDeviceOptions =
  | {
      readonly filters: readonly BluetoothLEScanFilter[];
      readonly optionalServices?: readonly BluetoothServiceUUID[];
      readonly acceptAllDevices?: false;
    }
  | {
      readonly acceptAllDevices: true;
      readonly optionalServices?: readonly BluetoothServiceUUID[];
      readonly filters?: undefined;
    };

type Advert = ReturnType<typeof bluetoothAdvertsSchema.parse>[number];

function matches({ filter, advert }: { filter: BluetoothLEScanFilter; advert: Advert }) {
  const wanted = (filter.services ?? []).map(service => BluetoothUUID.getService(service));
  const hasServices = wanted.every(service => advert.services.includes(service));
  const hasName = filter.name === undefined || advert.name === filter.name;
  const hasPrefix = filter.namePrefix === undefined || (advert.name?.startsWith(filter.namePrefix) ?? false);
  return hasServices && hasName && hasPrefix;
}

/**
 * The web's `navigator.bluetooth`: Bluetooth LE devices through the machine's radio (Windows only so far; elsewhere
 * `requestDevice` rejects with `NotSupportedError`). Nothing is scanned until `requestDevice`, which lists the devices
 * in range for the user to choose from.
 *
 * @example
 *   const device = await bluetooth.requestDevice({ filters: [{ services: ["heart_rate"] }] });
 *   const server = await device.gatt?.connect();
 */
class Bluetooth {
  /** Whether the plugin can ask for devices; the radio itself may still be off. */
  async getAvailability() {
    try {
      devicesAddon();
      return true;
    } catch {
      return false;
    }
  }

  async requestDevice(options: RequestDeviceOptions) {
    const { filters, optionalServices = [] } = options;
    const hasFilters = filters !== undefined && filters.length > 0;
    if (hasFilters === (options.acceptAllDevices === true)) {
      throw new TypeError("requestDevice needs filters, or acceptAllDevices: true, and not both");
    }

    const adverts = bluetoothAdvertsSchema.parse(await settleAddon(() => devicesAddon().scanBluetooth(SCAN_MS)));
    const candidates = hasFilters
      ? adverts.filter(advert =>
          filters.some(filter =>
            matches({
              filter,
              advert
            })
          )
        )
      : adverts;
    const chosen = await chooseDevice({
      title: "Choose a Bluetooth device",
      devices: candidates,
      labelOf: advert => advert.name ?? advert.id
    });
    const named = [...(filters ?? []).flatMap(filter => filter.services ?? []), ...optionalServices];
    return new BluetoothDevice({
      advertisement: {
        id: chosen.id,
        name: chosen.name
      },
      allowed: new Set(named.map(service => BluetoothUUID.getService(service)))
    });
  }
}

/** The web's `navigator.bluetooth`. */
export const bluetooth = new Bluetooth();
