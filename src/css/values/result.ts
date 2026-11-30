/** A value read, or the reason it could not be: tell them apart by `error`. */
export type Result<Value> =
  | {
      value: Value;
      error: undefined;
    }
  | {
      value: undefined;
      error: string;
    };

/**
 * The result of a value that was understood.
 *
 * @param value - What was read.
 * @returns A result with no error.
 */
export function succeed<Value>(value: Value) {
  return {
    value,
    error: undefined
  };
}

/**
 * The result of a value that was not understood.
 *
 * @param error - Why, in words that name the value.
 * @returns A result with no value.
 */
export function fail(error: string) {
  return {
    value: undefined,
    error
  };
}
