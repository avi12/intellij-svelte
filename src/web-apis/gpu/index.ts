/// <reference types="@webgpu/types" preserve="true" />
// WebGPU: the web's `navigator.gpu` and its flags. Importing this also gives every `Canvas` its "webgpu" context.

export { gpu } from "./adapter.ts";
export { GPUInternalError, GPUOutOfMemoryError, GPUUncapturedErrorEvent, GPUValidationError } from "./core/errors.ts";
export * from "./enums.ts";
export { installWebGpuGlobals } from "./globals.ts";
