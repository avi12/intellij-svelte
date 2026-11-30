import { z } from "zod";

import { createGuard } from "./zod-guard.ts";

/**
 * Whether a thrown value is an error of Node that says what went wrong in its `code`: `ENOENT`, `EEXIST`,
 * `ERR_PARSE_ARGS_UNKNOWN_OPTION`.
 *
 * @example
 *   if (isNodeError(error) && error.code === "ENOENT") return undefined;
 */
export const isNodeError = createGuard(
  z.looseObject({
    code: z.string(),
    message: z.string()
  })
);

/**
 * What to print for a thrown value: an error's stack, which names where it was thrown, or the value itself.
 *
 * @param error - What a `catch` caught.
 * @returns The text.
 * @example
 *   console.error(errorText(error));
 */
export function errorText(error: unknown) {
  return error instanceof Error ? (error.stack ?? error.message) : String(error);
}

/**
 * The message of a thrown value, without the stack: for a line that already says where it happened.
 *
 * @param error - What a `catch` caught.
 * @returns An error's message, or the value as text.
 * @example
 *   console.error(`The entry did not load: ${errorMessage(error)}`);
 */
export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
