import type { DeviceDataListener, DevicesExports, NativeCameraHandle, NativeSerialOptions, NativeVideoFrame } from "#src/web-apis/devices/addon/exports.js";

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
    log,
    written,
    listeners
  };
}
