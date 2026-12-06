// WebGPU where libraries written for the browser look for it.

import { cancelAnimationFrame, requestAnimationFrame } from "#src/canvas/link/animation-frame.js";

import { gpu } from "./adapter.ts";
import { GpuRenderBundleEncoder } from "./commands/bundle.ts";
import { GPUBufferUsage, GPUColorWrite, GPUMapMode, GPUShaderStage, GPUTextureUsage } from "./enums.ts";

function define(target: object, name: string, value: unknown) {
  Object.defineProperty(target, name, {
    value,
    configurable: true,
    writable: true
  });
}

/**
 * Defines `navigator.gpu`, the flag globals, `self` and `requestAnimationFrame`, which libraries such as three.js
 * read. Call it before the library's renderer starts.
 *
 * @example
 *   installWebGpuGlobals();
 *   const renderer = new WebGPURenderer({ canvas: canvas.getContext("webgpu").canvas });
 */
export function installWebGpuGlobals() {
  define(globalThis.navigator, "gpu", gpu);
  const globals = {
    GPUBufferUsage,
    GPUColorWrite,
    GPUMapMode,
    // Asked about with `instanceof`
    GPURenderBundleEncoder: GpuRenderBundleEncoder,
    GPUShaderStage,
    GPUTextureUsage,
    requestAnimationFrame,
    cancelAnimationFrame,
    self: globalThis
  };
  for (const [name, value] of Object.entries(globals)) {
    define(globalThis, name, value);
  }
}
