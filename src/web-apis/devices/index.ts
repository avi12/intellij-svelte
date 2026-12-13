// The machine's devices, in the shapes of the web's APIs. Importing this subpath is what makes a plugin ship the
// devices addon, so installWebApis puts none of it on the global scope.

export { enableCameras } from "./camera/camera.ts";
export { videoDocumentation, videoImage, videoPreview } from "./video/preview.ts";
export type { VideoPreview, VideoPreviewOptions } from "./video/preview.ts";
export { bluetooth } from "./bluetooth/bluetooth.ts";
export type { BluetoothLEScanFilter, RequestDeviceOptions } from "./bluetooth/bluetooth.ts";
export {
  BluetoothCharacteristicProperties,
  BluetoothDevice,
  BluetoothRemoteGATTCharacteristic,
  BluetoothRemoteGATTServer,
  BluetoothRemoteGATTService
} from "./bluetooth/device.ts";
export { BluetoothUUID } from "./bluetooth/uuid.ts";
export type { BluetoothServiceUUID } from "./bluetooth/uuid.ts";
export * from "./enums.ts";
export { GamepadEvent, gamepadEvents, getGamepads } from "./gamepad/gamepad.ts";
export type { Gamepad } from "./gamepad/gamepad.ts";
export { geolocation, GeolocationPositionError } from "./geolocation/geolocation.ts";
export type { GeolocationPosition, PositionOptions } from "./geolocation/geolocation.ts";
export { HIDDevice, HIDInputReportEvent } from "./hid/device.ts";
export { hid, HIDConnectionEvent } from "./hid/hid.ts";
export type { HIDDeviceFilter } from "./hid/hid.ts";
export { MIDIAccess, MIDIConnectionEvent, requestMIDIAccess } from "./midi/access.ts";
export { MIDIInput, MIDIMessageEvent, MIDIOutput } from "./midi/ports.ts";
export { serial, SerialPort } from "./serial/serial.ts";
export type { SerialOptions, SerialOutputSignals, SerialPortFilter } from "./serial/serial.ts";
export { USBDevice } from "./usb/device.ts";
export type { USBControlTransferParameters } from "./usb/device.ts";
export { usb, USBConnectionEvent } from "./usb/usb.ts";
export type { USBDeviceFilter } from "./usb/usb.ts";
