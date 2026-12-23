import { HeldEventTarget } from "#src/web-apis/event-target.js";

import { chooseDevice } from "./chooser.ts";
import { watchHotplug } from "./hotplug.ts";

const CONNECT_EVENT = "connect";
const DISCONNECT_EVENT = "disconnect";

/** How one kind of device is listed, told apart and made. */
export interface DeviceKind<Entry, Device> {
  readonly list: () => readonly Entry[];
  /** One connection of a device: what opens it. */
  readonly keyOf: (entry: Entry) => string;
  /** What stays the same when it is plugged in again, so the user's choice does too. */
  readonly grantOf: (entry: Entry) => string;
  readonly create: (made: { entry: Entry; forget: () => void }) => Device;
  /** The `connect` or `disconnect` event of a device. */
  readonly eventOf: (change: { type: string; device: Device }) => Event;
}

/**
 * What `navigator.serial`, `usb` and `hid` share: the devices the user chose in this run, and the `connect` and
 * `disconnect` events of those.
 */
export class DeviceRegistry<Entry, Device> extends HeldEventTarget {
  readonly #kind: DeviceKind<Entry, Device>;
  readonly #granted: Set<string>;
  readonly #devices = new Map<string, Device>();

  constructor(kind: DeviceKind<Entry, Device>) {
    const granted = new Set<string>();
    // Nothing is listed, so the addon is not loaded, until the user chose a device
    function listGranted() {
      return granted.size === 0 ? [] : kind.list().filter(entry => granted.has(kind.grantOf(entry)));
    }

    super(
      watchHotplug({
        list: listGranted,
        keyOf: kind.keyOf,
        onChange: ({ device: entry, isConnected }) => {
          const type = isConnected ? CONNECT_EVENT : DISCONNECT_EVENT;
          const device = this.#device(entry);
          if (!isConnected) {
            this.#devices.delete(kind.keyOf(entry));
          }

          this.dispatchEvent(
            kind.eventOf({
              type,
              device
            })
          );
        }
      })
    );
    this.#kind = kind;
    this.#granted = granted;
  }

  get onconnect() {
    return this.handler(CONNECT_EVENT);
  }

  set onconnect(handler: ((event: Event) => void) | null) {
    this.setHandler({
      type: CONNECT_EVENT,
      handler
    });
  }

  get ondisconnect() {
    return this.handler(DISCONNECT_EVENT);
  }

  set ondisconnect(handler: ((event: Event) => void) | null) {
    this.setHandler({
      type: DISCONNECT_EVENT,
      handler
    });
  }

  /** The chosen devices that are connected. */
  protected chosen() {
    if (this.#granted.size === 0) {
      return [];
    }

    return this.#kind
      .list()
      .filter(entry => this.#granted.has(this.#kind.grantOf(entry)))
      .map(entry => this.#device(entry));
  }

  /** Asks the user for one of the devices that pass. */
  protected async request({
    title,
    isWanted,
    labelOf
  }: {
    title: string;
    isWanted: (entry: Entry) => boolean;
    labelOf: (entry: Entry) => string;
  }) {
    const entry = await chooseDevice({
      title,
      devices: this.#kind.list().filter(isWanted),
      labelOf
    });
    this.#granted.add(this.#kind.grantOf(entry));
    return this.#device(entry);
  }

  #device(entry: Entry) {
    const key = this.#kind.keyOf(entry);
    const known = this.#devices.get(key);
    if (known !== undefined) {
      return known;
    }

    const device = this.#kind.create({
      entry,
      forget: () => {
        this.#granted.delete(this.#kind.grantOf(entry));
        this.#devices.delete(key);
      }
    });
    this.#devices.set(key, device);
    return device;
  }
}
