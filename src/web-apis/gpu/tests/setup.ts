// Opens a real device for a test; a machine without a GPU, such as a CI runner, skips.

import assert from "node:assert/strict";

import { gpu } from "#src/web-apis/gpu/adapter.js";
import { GPUBufferUsage, GPUMapMode } from "#src/web-apis/gpu/enums.js";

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

/** A triangle that covers the whole target in red. */
export const RED_TRIANGLE = `
@vertex fn vertex(@builtin(vertex_index) index: u32) -> @builtin(position) vec4f {
  let at = vec2f(f32((index << 1u) & 2u), f32(index & 2u));
  return vec4f(at * 2.0 - 1.0, 0.0, 1.0);
}
@fragment fn fragment() -> @location(0) vec4f { return vec4f(1.0, 0.0, 0.0, 1.0); }
`;

/** The bytes of part of a buffer, once the GPU is done with it. */
export async function readBuffer({ device, source }: { device: GPUDevice; source: GPUBuffer }) {
  const staging = device.createBuffer({
    size: source.size,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ
  });
  const encoder = device.createCommandEncoder();
  encoder.copyBufferToBuffer(source, staging);
  device.queue.submit([encoder.finish()]);
  await staging.mapAsync(GPUMapMode.READ);
  const bytes = staging.getMappedRange().slice(0);
  staging.destroy();
  return bytes;
}

const TEXEL_BYTES = 4;
// A copy's row is a multiple of this
const ROW_BYTES = 256;

/** The bytes of a texture's texel; the texture needs `COPY_SRC`. */
export async function readPixel({
  device,
  texture,
  origin = [0, 0],
  bytes = TEXEL_BYTES
}: {
  device: GPUDevice;
  texture: GPUTexture;
  origin?: [number, number];
  bytes?: number;
}) {
  const buffer = device.createBuffer({
    size: ROW_BYTES,
    usage: GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST
  });
  const encoder = device.createCommandEncoder();
  encoder.copyTextureToBuffer(
    {
      texture,
      origin
    },
    {
      buffer,
      bytesPerRow: ROW_BYTES
    },
    [1, 1]
  );
  device.queue.submit([encoder.finish()]);
  const read = await readBuffer({
    device,
    source: buffer
  });
  return [...new Uint8Array(read, 0, bytes)];
}
