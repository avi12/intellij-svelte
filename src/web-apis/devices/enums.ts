export { DeviceErrorName } from "./core/errors.ts";

/** `SerialOptions.parity`, as the web spells it. */
export const ParityType = {
  NONE: "none",
  EVEN: "even",
  ODD: "odd"
} as const;

/** One of `ParityType`'s values. */
export type ParityType = (typeof ParityType)[keyof typeof ParityType];

/** `SerialOptions.flowControl`, as the web spells it. */
export const FlowControlType = {
  NONE: "none",
  HARDWARE: "hardware"
} as const;

/** One of `FlowControlType`'s values. */
export type FlowControlType = (typeof FlowControlType)[keyof typeof FlowControlType];

/** `USBControlTransferParameters.requestType`. */
export const USBRequestType = {
  STANDARD: "standard",
  CLASS: "class",
  VENDOR: "vendor"
} as const;

/** One of `USBRequestType`'s values. */
export type USBRequestType = (typeof USBRequestType)[keyof typeof USBRequestType];

/** `USBControlTransferParameters.recipient`. */
export const USBRecipient = {
  DEVICE: "device",
  INTERFACE: "interface",
  ENDPOINT: "endpoint",
  OTHER: "other"
} as const;

/** One of `USBRecipient`'s values. */
export type USBRecipient = (typeof USBRecipient)[keyof typeof USBRecipient];

/** The direction `clearHalt` takes. */
export const USBDirection = {
  IN: "in",
  OUT: "out"
} as const;

/** One of `USBDirection`'s values. */
export type USBDirection = (typeof USBDirection)[keyof typeof USBDirection];

/** The `status` of a transfer's result; a stall rejects instead. */
export const USBTransferStatus = {
  OK: "ok"
} as const;

/** One of `USBTransferStatus`'s values. */
export type USBTransferStatus = (typeof USBTransferStatus)[keyof typeof USBTransferStatus];

/** `MIDIPort.type`. */
export const MIDIPortType = {
  INPUT: "input",
  OUTPUT: "output"
} as const;

/** One of `MIDIPortType`'s values. */
export type MIDIPortType = (typeof MIDIPortType)[keyof typeof MIDIPortType];

/** `MIDIPort.state`. */
export const MIDIPortDeviceState = {
  CONNECTED: "connected",
  DISCONNECTED: "disconnected"
} as const;

/** One of `MIDIPortDeviceState`'s values. */
export type MIDIPortDeviceState = (typeof MIDIPortDeviceState)[keyof typeof MIDIPortDeviceState];

/** `MIDIPort.connection`. */
export const MIDIPortConnectionState = {
  OPEN: "open",
  CLOSED: "closed"
} as const;

/** One of `MIDIPortConnectionState`'s values. */
export type MIDIPortConnectionState = (typeof MIDIPortConnectionState)[keyof typeof MIDIPortConnectionState];

/** `Gamepad.mapping`. */
export const GamepadMappingType = {
  STANDARD: "standard"
} as const;

/** One of `GamepadMappingType`'s values. */
export type GamepadMappingType = (typeof GamepadMappingType)[keyof typeof GamepadMappingType];
