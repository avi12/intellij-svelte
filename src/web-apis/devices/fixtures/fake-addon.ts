import type { DeviceDataListener, DevicesExports, NativeBluetoothHandle, NativeCameraHandle, NativeSerialOptions, NativeVideoFrame } from "#src/web-apis/devices/addon/exports.js";

interface FakeSerialPort {
  path: string;
  usbVendorId?: number;
  usbProductId?: number;
  name?: string;
}

/** A devices addon that touches no device: what a test lists, and what was opened, written and closed. */
export function createFakeDevices() {
  const serialPorts: FakeSerialPort[] = [];
  const usbDevices = [
    {
      key: "1:2",
      vendorId: 1,
      productId: 2,
      deviceClass: 255,
      deviceSubclass: 0,
      deviceProtocol: 0,
      productName: "Board"
    }
  ];
  const hidDevices = [
    {
      path: "hid-1",
      vendorId: 1,
      productId: 3,
      usagePage: 0xff00,
      usage: 1
    }
  ];
  const midiPorts = [
    {
      id: "in",
      name: "Keys",
      isInput: true
    },
    {
      id: "out",
      name: "Synth",
      isInput: false
    }
  ];
  const gamepads = [
    {
      index: 1,
      id: "Pad",
      buttons: [
        {
          isPressed: true,
          value: 1
        }
      ],
      axes: [0, -1, 0, 0]
    }
  ];
  const cameras = [
    {
      id: "cam-1",
      name: "Desk Camera"
    }
  ];
  /** The pictures a fake camera gives, newest last; each is one red pixel row of the size asked for. */
  const frames: NativeVideoFrame[] = [];
  const bluetoothAdverts = [
    {
      id: "aabbccddeeff",
      name: "Heart Strap",
      services: ["0000180d-0000-1000-8000-00805f9b34fb"],
      rssi: -50
    },
    {
      id: "112233445566",
      services: [],
      rssi: -80
    }
  ];
  /** What a fake Bluetooth device holds, by characteristic UUID. */
  const bluetoothValues = new Map<string, Uint8Array<ArrayBuffer>>([
    ["00002a37-0000-1000-8000-00805f9b34fb", new Uint8Array([0, 72])]
  ]);
  const log: string[] = [];
  const written: number[][] = [];
  const listeners = new Map<string, DeviceDataListener>();

  function closer(name: string) {
    return () => {
      log.push(`close ${name}`);
    };
  }

  function write(data: Uint8Array) {
    written.push([...data]);
  }

  const addon: DevicesExports = {
    listSerialPorts: () => [...serialPorts],
    openSerial(path: string, options: NativeSerialOptions, onData: DeviceDataListener) {
      log.push(`open ${path} ${options.baudRate}`);
      listeners.set(path, onData);
      return {
        write: async (data: Uint8Array) => write(data),
        setSignals: () => log.push(`signals ${path}`),
        getSignals: () => ({
          hasCarrier: false,
          isClearToSend: true,
          isRinging: false,
          isDataSetReady: true
        }),
        close: closer(path)
      };
    },
    listUsbDevices: () => [...usbDevices],
    openUsb(key: string) {
      log.push(`open ${key}`);
      return {
        selectConfiguration: () => log.push("configuration"),
        claimInterface: (number: number) => log.push(`claim ${number}`),
        releaseInterface: (number: number) => log.push(`release ${number}`),
        selectAlternateInterface: () => log.push("alternate"),
        controlTransferIn: async () => new Uint8Array([9]),
        controlTransferOut: async () => undefined,
        transferIn: async () => new Uint8Array([4, 5]),
        async transferOut(_endpoint: number, data: Uint8Array) {
          write(data);
          return data.byteLength;
        },
        clearHalt: () => log.push("clear"),
        reset: () => log.push("reset"),
        close: closer(key)
      };
    },
    listHidDevices: () => [...hidDevices],
    openHid(path: string, onData: DeviceDataListener) {
      log.push(`open ${path}`);
      listeners.set(path, onData);
      return {
        sendReport: async (_reportId: number, data: Uint8Array) => write(data),
        sendFeatureReport: async (_reportId: number, data: Uint8Array) => write(data),
        receiveFeatureReport: async (reportId: number) => new Uint8Array([reportId, 7]),
        close: closer(path)
      };
    },
    listMidiPorts: () => [...midiPorts],
    openMidiInput(id: string, onData: DeviceDataListener) {
      log.push(`open ${id}`);
      listeners.set(id, onData);
      return { close: closer(id) };
    },
    openMidiOutput(id: string) {
      log.push(`open ${id}`);
      return {
        send: write,
        close: closer(id)
      };
    },
    listCameras: () => [...cameras],
    async openCamera(id: string, width: number, height: number) {
      log.push(`open ${id} ${width}x${height}`);
      let isClosed = false;
      const handle: NativeCameraHandle = {
        width,
        height,
        async nextFrame(after: number) {
          const next = frames.find(frame => frame.sequence > after);
          if (next || isClosed) {
            return isClosed ? null : (next ?? null);
          }

          await new Promise(resolve => setImmediate(resolve));
          return handle.nextFrame(after);
        },
        close() {
          isClosed = true;
          log.push(`close ${id}`);
        }
      };
      return handle;
    },
    // A fake "JPEG": the marker bytes around the width and height, so a test sees what was encoded
    encodeJpeg: async (_rgba: Uint8Array, width: number, height: number) => new Uint8Array([0xff, 0xd8, width, height, 0xff, 0xd9]),
    async scanBluetooth(durationMs: number) {
      log.push(`scan ${durationMs}`);
      return [...bluetoothAdverts];
    },
    async openBluetooth(id: string) {
      log.push(`open ${id}`);
      const handle: NativeBluetoothHandle = {
        services: async () => ["0000180d-0000-1000-8000-00805f9b34fb"],
        characteristics: async () => [
          {
            uuid: "00002a37-0000-1000-8000-00805f9b34fb",
            properties: 0x12
          }
        ],
        read: async ({ characteristic }) => bluetoothValues.get(characteristic) ?? new Uint8Array(),
        async write({ characteristic }, data: Uint8Array) {
          bluetoothValues.set(characteristic, new Uint8Array(data));
          write(data);
        },
        async subscribe({ characteristic }, onData: DeviceDataListener) {
          log.push(`subscribe ${characteristic}`);
          listeners.set(characteristic, onData);
        },
        async unsubscribe({ characteristic }) {
          log.push(`unsubscribe ${characteristic}`);
          listeners.delete(characteristic);
        },
        close: closer(id)
      };
      return handle;
    },
    async videoThumbnail(path: string, atMillis: number, maxEdge: number) {
      log.push(`thumbnail ${path} ${atMillis} ${maxEdge}`);

      if (path.endsWith(".txt")) {
        throw new Error(`NotSupportedError: ${path} is not a supported video`);
      }

      const isMislabeled = path.endsWith(".mp4") && path.includes("webm");
      return {
        png: new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
        width: 2,
        height: 1,
        videoWidth: 1920,
        videoHeight: 1080,
        durationMillis: 83_500,
        codec: "H.264",
        ...(isMislabeled ? { expectedExtension: "webm" } : {})
      };
    },
    readGamepads: () => [...gamepads],
    locate: async () => ({
      latitude: 32,
      longitude: 34,
      accuracy: 10
    })
  };
  return {
    addon,
    serialPorts,
    usbDevices,
    hidDevices,
    midiPorts,
    gamepads,
    cameras,
    frames,
    bluetoothAdverts,
    log,
    written,
    listeners
  };
}
