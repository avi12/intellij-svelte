/** The `DOMException` names the media APIs reject with, as a browser spells them. */
export const MediaErrorName = {
  NOT_ALLOWED: "NotAllowedError",
  NOT_FOUND: "NotFoundError",
  NOT_READABLE: "NotReadableError",
  NOT_SUPPORTED: "NotSupportedError",
  OVERCONSTRAINED: "OverconstrainedError",
  INVALID_STATE: "InvalidStateError"
} as const;

/** One of `MediaErrorName`'s values. */
export type MediaErrorName = (typeof MediaErrorName)[keyof typeof MediaErrorName];

/**
 * A `DOMException` with one of the media names.
 *
 * @example
 * throw mediaError({ name: MediaErrorName.NOT_FOUND, message: "No microphone was found" });
 */
export function mediaError({ name, message }: { name: MediaErrorName; message: string }) {
  return new DOMException(message, name);
}
