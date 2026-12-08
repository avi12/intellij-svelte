// WebGPU's error classes and events.

import type { z } from "zod";

import { type errorKindSchema, GpuErrorKind } from "./answers.ts";

class GpuErrorBase {
  readonly message: string;

  constructor(message: string) {
    this.message = message;
  }
}

/** The web's `GPUValidationError`: a call that was not valid. */
export class GPUValidationError extends GpuErrorBase {}
/** The web's `GPUOutOfMemoryError`. */
export class GPUOutOfMemoryError extends GpuErrorBase {}
/** The web's `GPUInternalError`: the driver failed. */
export class GPUInternalError extends GpuErrorBase {
  declare readonly __brand: "GPUInternalError";
}

/**
 * The error object of what the addon reported.
 *
 * @example
 *   const error = gpuError(["validation", "no bind group"]);
 */
export function gpuError([kind, message]: [z.infer<typeof errorKindSchema>, string]) {
  if (kind === GpuErrorKind.OUT_OF_MEMORY) {
    return new GPUOutOfMemoryError(message);
  }

  return kind === GpuErrorKind.INTERNAL ? new GPUInternalError(message) : new GPUValidationError(message);
}

/** The web's `uncapturederror` event of a device. */
export class GPUUncapturedErrorEvent extends Event {
  declare readonly __brand: "GPUUncapturedErrorEvent";
  readonly error: GPUError;

  constructor(error: GPUError) {
    super("uncapturederror", { cancelable: true });
    this.error = error;
  }
}

/**
 * The `DOMException` of a feature the plugin's GPU does not have yet.
 *
 * @example
 *   throw notSupported("createQuerySet");
 */
export function notSupported(feature: string) {
  return new DOMException(`intellij-svelte's WebGPU has no ${feature}`, "NotSupportedError");
}
