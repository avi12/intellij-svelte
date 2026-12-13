import { z } from "zod";

/** What an open device tells: bytes it sent, or why it stopped. */
export interface DeviceData {
  data?: Uint8Array;
  error?: string;
}

/** Hears an open device. */
export type DeviceDataListener = (event: DeviceData) => void;

/** How the addon opens a serial port. */
export interface NativeSerialOptions {
  baudRate: number;
  dataBits: number;
  stopBits: number;
  parity: string;
  flowControl: string;
}

/** An open serial port of the addon. */
export interface NativeSerialHandle {
  write: (data: Uint8Array) => Promise<void>;
  setSignals: (isDataTerminalReady?: boolean, isRequestToSend?: boolean, isBreak?: boolean) => void;
  getSignals: () => unknown;
  close: () => void;
}

/** What `listSerialPorts` answers; checked on the way out of the addon, as every loose boundary is. */
export const serialPortsSchema = z.array(
  z.strictObject({
    path: z.string(),
    usbVendorId: z.number().optional(),
    usbProductId: z.number().optional(),
    name: z.string().optional()
  })
);

/** What `getSignals` of a port answers, under the web's names. */
export const serialSignalsSchema = z
  .strictObject({
    hasCarrier: z.boolean(),
    isClearToSend: z.boolean(),
    isRinging: z.boolean(),
    isDataSetReady: z.boolean()
  })
  .transform(signals => ({
    dataCarrierDetect: signals.hasCarrier,
    clearToSend: signals.isClearToSend,
    ringIndicator: signals.isRinging,
    dataSetReady: signals.isDataSetReady
  }));

/** What `listUsbDevices` answers. */
export const usbDevicesSchema = z.array(
  z.strictObject({
    key: z.string(),
    vendorId: z.number(),
    productId: z.number(),
    deviceClass: z.number(),
    deviceSubclass: z.number(),
    deviceProtocol: z.number(),
    manufacturerName: z.string().optional(),
    productName: z.string().optional(),
    serialNumber: z.string().optional()
  })
);

/** What `listHidDevices` answers. */
export const hidDevicesSchema = z.array(
  z.strictObject({
    path: z.string(),
    vendorId: z.number(),
    productId: z.number(),
    productName: z.string().optional(),
    usagePage: z.number(),
    usage: z.number()
  })
);

/** What `listMidiPorts` answers. */
export const midiPortsSchema = z.array(
  z.strictObject({
    id: z.string(),
    name: z.string(),
    isInput: z.boolean()
  })
);

/** What `listCameras` answers. */
export const camerasSchema = z.array(
  z.strictObject({
    id: z.string(),
    name: z.string()
  })
);

/** What `videoThumbnail` answers: the PNG of a frame, and what the decoder knows of the video. */
export const videoThumbnailSchema = z.strictObject({
  png: z.instanceof(Uint8Array),
  width: z.number(),
  height: z.number(),
  videoWidth: z.number(),
  videoHeight: z.number(),
  durationMillis: z.number().optional(),
  codec: z.string().optional(),
  expectedExtension: z.string().optional()
});

/** One picture of a camera: RGBA, top row first, and its place in the sequence. */
export interface NativeVideoFrame {
  width: number;
  height: number;
  sequence: number;
  data: Uint8Array<ArrayBuffer>;
}

/** An open camera of the addon. */
export interface NativeCameraHandle {
  readonly width: number;
  readonly height: number;
  /** The next picture newer than `after`; `null` once closed. */
  nextFrame: (after: number) => Promise<NativeVideoFrame | null>;
  close: () => void;
}

/** What `scanBluetooth` answers: each device that advertised once. */
export const bluetoothAdvertsSchema = z.array(
  z.strictObject({
    id: z.string(),
    name: z.string().optional(),
    services: z.array(z.string()),
    rssi: z.number()
  })
);

/** What `characteristics` of an open Bluetooth device answers. */
export const characteristicInfosSchema = z.array(
  z.strictObject({
    uuid: z.string(),
    properties: z.number()
  })
);

/** A characteristic of an open Bluetooth device, by the UUIDs of it and its service. */
export interface NativeCharacteristicAddress {
  service: string;
  characteristic: string;
}

/** An open Bluetooth LE device of the addon. */
export interface NativeBluetoothHandle {
  services: () => Promise<string[]>;
  characteristics: (service: string) => Promise<unknown>;
  read: (address: NativeCharacteristicAddress) => Promise<Uint8Array<ArrayBuffer>>;
  write: (address: NativeCharacteristicAddress, data: Uint8Array, isWithResponse: boolean) => Promise<void>;
  subscribe: (address: NativeCharacteristicAddress, onData: DeviceDataListener) => Promise<void>;
  unsubscribe: (address: NativeCharacteristicAddress) => Promise<void>;
  close: () => void;
}

/** What `readGamepads` answers. */
export const gamepadsSchema = z.array(
  z.strictObject({
    index: z.number(),
    id: z.string(),
    buttons: z.array(
      z.strictObject({
        isPressed: z.boolean(),
        value: z.number()
      })
    ),
    axes: z.array(z.number())
  })
);

/** What `locate` answers. */
export const positionSchema = z.strictObject({
  latitude: z.number(),
  longitude: z.number(),
  accuracy: z.number(),
  altitude: z.number().optional(),
  altitudeAccuracy: z.number().optional(),
  heading: z.number().optional(),
  speed: z.number().optional()
});

/** A control request, as the addon takes it. */
export interface NativeControlSetup {
  requestType: string;
  recipient: string;
  request: number;
  value: number;
  index: number;
}

/** An open USB device of the addon. */
export interface NativeUsbHandle {
  selectConfiguration: (configuration: number) => void;
  claimInterface: (interfaceNumber: number) => void;
  releaseInterface: (interfaceNumber: number) => void;
  selectAlternateInterface: (interfaceNumber: number, alternate: number) => void;
  controlTransferIn: (setup: NativeControlSetup, length: number) => Promise<Uint8Array>;
  controlTransferOut: (setup: NativeControlSetup, data: Uint8Array) => Promise<void>;
  transferIn: (endpoint: number, length: number) => Promise<Uint8Array>;
  transferOut: (endpoint: number, data: Uint8Array) => Promise<number>;
  clearHalt: (endpoint: number, isIn: boolean) => void;
  reset: () => void;
  close: () => void;
}

/** An open HID of the addon. Reports cross with their report id first. */
export interface NativeHidHandle {
  sendReport: (reportId: number, data: Uint8Array) => Promise<void>;
  sendFeatureReport: (reportId: number, data: Uint8Array) => Promise<void>;
  receiveFeatureReport: (reportId: number) => Promise<Uint8Array>;
  close: () => void;
}

/** An open MIDI output of the addon. */
export interface NativeMidiOutput {
  send: (message: Uint8Array) => void;
  close: () => void;
}

// A function the addon must export; the check names it when a library lacks it
function addonFunction<Signature>(name: string) {
  return z.custom<Signature>(value => typeof value === "function", `${name} is not a function`);
}

const devicesExportsSchema = z.looseObject({
  listSerialPorts: addonFunction<() => unknown>("listSerialPorts"),
  openSerial:
    addonFunction<(path: string, options: NativeSerialOptions, onData: DeviceDataListener) => NativeSerialHandle>(
      "openSerial"
    ),
  listUsbDevices: addonFunction<() => unknown>("listUsbDevices"),
  openUsb: addonFunction<(key: string) => NativeUsbHandle>("openUsb"),
  listHidDevices: addonFunction<() => unknown>("listHidDevices"),
  openHid: addonFunction<(path: string, onData: DeviceDataListener) => NativeHidHandle>("openHid"),
  listMidiPorts: addonFunction<() => unknown>("listMidiPorts"),
  openMidiInput:
    addonFunction<(id: string, onData: DeviceDataListener) => Pick<NativeMidiOutput, "close">>("openMidiInput"),
  openMidiOutput: addonFunction<(id: string) => NativeMidiOutput>("openMidiOutput"),
  listCameras: addonFunction<() => unknown>("listCameras"),
  openCamera: addonFunction<(id: string, width: number, height: number) => Promise<NativeCameraHandle>>("openCamera"),
  videoThumbnail:
    addonFunction<(path: string, atMillis: number, maxEdge: number) => Promise<unknown>>("videoThumbnail"),
  encodeJpeg:
    addonFunction<
      (rgba: Uint8Array, width: number, height: number, quality: number) => Promise<Uint8Array<ArrayBuffer>>
    >("encodeJpeg"),
  scanBluetooth: addonFunction<(durationMs: number) => Promise<unknown>>("scanBluetooth"),
  openBluetooth: addonFunction<(id: string) => Promise<NativeBluetoothHandle>>("openBluetooth"),
  readGamepads: addonFunction<() => unknown>("readGamepads"),
  locate: addonFunction<(isHighAccuracy: boolean) => Promise<unknown>>("locate")
});

/** The exports of the devices addon. */
export type DevicesExports = z.infer<typeof devicesExportsSchema>;

/**
 * Checks what a library exported.
 *
 * @returns The exports, typed.
 * @throws {Error} When an export is missing, naming the file and the export.
 * @example
 *   const addon = parseDevicesExports({ exports: module.exports, file });
 */
export function parseDevicesExports({ exports, file }: { exports: unknown; file: string }) {
  const parsed = devicesExportsSchema.safeParse(exports);
  if (!parsed.success) {
    const issues = parsed.error.issues.map(issue => issue.message).join("; ");
    throw new Error(`${file} is not the devices addon (${issues}): rebuild it with \`cargo build --release\``);
  }

  return parsed.data;
}
