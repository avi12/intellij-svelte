import { fileURLToPath } from "node:url";

import { z } from "zod";

export const WINDOW_ID_NONE = -1;
export const WINDOW_ID_CURRENT = -2;

/** Checks the argument of a call, naming the call in the error. */
export function parseArgument<Value>({ call, schema, value }: { call: string; schema: z.ZodType; value: Value }) {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new TypeError(`${call}: invalid argument\n${z.prettifyError(parsed.error)}`);
  }

  // The schemas transform nothing, so what passed one is what was given
  return value;
}

/** The path a `url` argument names: a `file:` URI is decoded, a path stays. */
export function toPath(url: string) {
  return url.startsWith("file:") ? fileURLToPath(url) : url;
}
