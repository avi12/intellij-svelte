/** The `DOMException` names the device APIs reject with, as a browser spells them. */
export const DeviceErrorName = {
  NOT_FOUND: "NotFoundError",
  NOT_ALLOWED: "NotAllowedError",
  INVALID_STATE: "InvalidStateError",
  NETWORK: "NetworkError",
  NOT_SUPPORTED: "NotSupportedError",
  SECURITY: "SecurityError"
} as const;

/** One of `DeviceErrorName`'s values. */
export type DeviceErrorName = (typeof DeviceErrorName)[keyof typeof DeviceErrorName];

/**
 * A `DOMException` with one of the device names.
 *
 * @example
 *   throw deviceError({ name: DeviceErrorName.NOT_FOUND, message: "No port selected by the user." });
 */
export function deviceError({ name, message }: { name: DeviceErrorName; message: string }) {
  return new DOMException(message, name);
}

export { callAddon, settleAddon } from "#src/native-addon/errors.js";
