// What an addon throws as the web names it: its errors' messages start with the `DOMException` name.

/** The addon's errors start with the name: `NetworkError: COM3: Access is denied`. */
const NAMED_MESSAGE = /^(?<name>[A-Za-z]+Error): (?<detail>.*)$/su;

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
