// Opens a real device for a test; a machine without a GPU, such as a CI runner, skips.

import assert from "node:assert/strict";

import { gpu } from "#src/web-apis/gpu/adapter.js";

/** A device, or `null` on a machine without a GPU. */
export async function openGpu() {
  const adapter = await gpu.requestAdapter();
  return adapter ? await adapter.requestDevice() : null;
}

/** The device, and every error nothing caught, which a test expects none of. */
export async function openChecked() {
  const device = await openGpu();
  const errors: string[] = [];
  device?.addEventListener("uncapturederror", event => {
    assert.ok("error" in event && typeof event.error === "object" && event.error && "message" in event.error);
    errors.push(String(event.error.message));
  });
  return {
    device,
    errors
  };
}
