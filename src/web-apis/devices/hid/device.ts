import type { DeviceData, hidDevicesSchema, NativeHidHandle } from "#src/web-apis/devices/addon/exports.js";
import { devicesAddon, trackDevice } from "#src/web-apis/devices/addon/load.js";
import { callAddon, deviceError, DeviceErrorName, settleAddon } from "#src/web-apis/devices/core/errors.js";
import { DeviceEventTarget } from "#src/web-apis/devices/core/events.js";

const INPUT_REPORT_EVENT = "inputreport";

/** What the addon lists of a HID. */
export type HidEntry = ReturnType<typeof hidDevicesSchema.parse>[number];

/** A collection of a device, without its reports. */
export interface HIDCollection {
  readonly usagePage: number;
  readonly usage: number;
}

function view(bytes: Uint8Array) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** The web's `HIDInputReportEvent`. */
export class HIDInputReportEvent extends Event {
  readonly device: HIDDevice;
  readonly reportId: number;
  readonly data: DataView;

  constructor({ device, reportId, data }: { device: HIDDevice; reportId: number; data: DataView }) {
    super(INPUT_REPORT_EVENT);
    this.device = device;
    this.reportId = reportId;
    this.data = data;
  }
}

interface OpenDevice {
  readonly handle: NativeHidHandle;
  readonly dispose: () => void;
}

/**
 * The web's `HIDDevice`: one top-level collection, as the platforms list them, without its report descriptions.
 *
 * @example
 *   await device.open();
 *   device.addEventListener("inputreport", event => console.log(event));
 */
export class HIDDevice extends DeviceEventTarget {
  readonly vendorId: number;
  readonly productId: number;
  readonly productName: string;
  readonly collections: readonly HIDCollection[];
  readonly #path: string;
  readonly #forget: () => void;
  #open: OpenDevice | undefined;

  constructor({ entry, forget }: { entry: HidEntry; forget: () => void }) {
    super();
    this.#path = entry.path;
    this.#forget = forget;
    this.vendorId = entry.vendorId;
    this.productId = entry.productId;
    this.productName = entry.productName ?? "";
    this.collections = [
      {
        usagePage: entry.usagePage,
        usage: entry.usage
      }
    ];
  }

  get opened() {
    return this.#open !== undefined;
  }

  get oninputreport() {
    return this.handler(INPUT_REPORT_EVENT);
  }

  set oninputreport(handler: ((event: Event) => void) | null) {
    this.setHandler({
      type: INPUT_REPORT_EVENT,
      handler
    });
  }

  async open() {
    if (this.#open) {
      throw deviceError({
        name: DeviceErrorName.INVALID_STATE,
        message: "The device is already open."
      });
    }

    const handle = callAddon(() => devicesAddon().openHid(this.#path, event => this.#hear(event)));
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

  // Positional, as the web's are
  async sendReport(reportId: number, data: Uint8Array) {
    const handle = this.#handle();
    await settleAddon(() => handle.sendReport(reportId, data));
  }

  async sendFeatureReport(reportId: number, data: Uint8Array) {
    const handle = this.#handle();
    await settleAddon(() => handle.sendFeatureReport(reportId, data));
  }

  async receiveFeatureReport(reportId: number) {
    const handle = this.#handle();
    return view(await settleAddon(() => handle.receiveFeatureReport(reportId)));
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

  #hear({ data }: DeviceData) {
    if (!data) {
      // The device is gone; navigator.hid tells with `disconnect`
      this.#open?.dispose();
      return;
    }

    const [reportId = 0] = data;
    this.dispatchEvent(
      new HIDInputReportEvent({
        device: this,
        reportId,
        data: view(data.subarray(1))
      })
    );
  }
}
