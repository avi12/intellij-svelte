/** The `DOMException` names the device APIs reject with, as a browser spells them. */
export const DeviceErrorName = {
  NOT_FOUND: "NotFoundError",
  NOT_ALLOWED: "NotAllowedError",
  INVALID_STATE: "InvalidStateError",
  NETWORK: "NetworkError",
  NOT_SUPPORTED: "NotSupportedError"
} as const;

/** One of `DeviceErrorName`'s values. */
export type DeviceErrorName = (typeof DeviceErrorName)[keyof typeof DeviceErrorName];

/** The addon's errors start with the name: `NetworkError: COM3: Access is denied`. */
const NAMED_MESSAGE = /^(?<name>[A-Za-z]+Error): (?<detail>.*)$/su;

/**
 * A `DOMException` with one of the device names.
 *
 * @example
 *   throw deviceError({ name: DeviceErrorName.NOT_FOUND, message: "No port selected by the user." });
 */
export function deviceError({ name, message }: { name: DeviceErrorName; message: string }) {
  return new DOMException(message, name);
}

function named(error: unknown) {
  const groups = error instanceof Error ? NAMED_MESSAGE.exec(error.message)?.groups : undefined;
  const { name, detail } = groups ?? {};
  if (name === undefined || detail === undefined) {
    return error;
  }

  return new DOMException(detail, name);
}

/**
 * Calls the addon, turning what it throws into the web's `DOMException`.
 *
 * @example
 *   const handle = callAddon(() => devicesAddon().openSerial(path, options, onData));
 */
export function callAddon<Result>(call: () => Result) {
  try {
    return call();
  } catch (error) {
    throw named(error);
  }
}

/**
 * {@link callAddon} for a call that answers a promise.
 *
 * @example
 *   await settleAddon(() => handle.write(bytes));
 */
export async function settleAddon<Result>(call: () => Promise<Result>) {
  try {
    return await call();
  } catch (error) {
    throw named(error);
  }
}
