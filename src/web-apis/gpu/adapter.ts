// The web's GPU and GPUAdapter.

import { canvasContextRegistry } from "#src/canvas/link/context-registry.js";
import { settleAddon } from "#src/native-addon/errors.js";

import type { NativeGpuAdapter } from "./addon/exports.ts";
import { gpuAddon } from "./addon/load.ts";
import { GpuCanvasContext } from "./canvas/canvas-context.ts";
import { adapterSchema, nativeLimits, webLimits } from "./core/answers.ts";
import { GpuDevice } from "./device/device.ts";

// WebGPU's smallest and largest subgroup, which wgpu does not report
const SUBGROUP_MIN_SIZE = 4;
const SUBGROUP_MAX_SIZE = 128;

/** The web's `GPUAdapter`. */
class GpuAdapter implements GPUAdapter {
  declare readonly __brand: "GPUAdapter";
  readonly features: GPUSupportedFeatures;
  readonly limits: GPUSupportedLimits;
  readonly info: GPUAdapterInfo;
  private readonly native: NativeGpuAdapter;

  constructor(native: NativeGpuAdapter) {
    this.native = native;
    const { info, features, limits } = adapterSchema.parse(JSON.parse(native.describe()));
    this.features = new Set(features);
    this.limits = webLimits(limits);
    this.info = {
      __brand: "GPUAdapterInfo",
      architecture: "",
      subgroupMinSize: SUBGROUP_MIN_SIZE,
      subgroupMaxSize: SUBGROUP_MAX_SIZE,
      ...info
    };
  }

  async requestDevice({ label = "", requiredFeatures = [], requiredLimits }: GPUDeviceDescriptor = {}) {
    const descriptor = JSON.stringify({
      requiredFeatures: Array.from(requiredFeatures),
      requiredLimits: nativeLimits(requiredLimits)
    });
    const native = await settleAddon(() => this.native.requestDevice(descriptor));
    return new GpuDevice({
      native,
      adapterInfo: this.info,
      label
    });
  }
}

const features: ReadonlySet<string> = new Set<string>();

function createGpu() {
  // A plugin that has `gpu` can ask any of its canvases for the "webgpu" context
  canvasContextRegistry().set("webgpu", target => new GpuCanvasContext(target));
  return {
    __brand: "GPU",
    wgslLanguageFeatures: features,
    async requestAdapter(options: GPURequestAdapterOptions = {}) {
      const native = await settleAddon(() => gpuAddon().requestAdapter(JSON.stringify(options)));
      return native ? new GpuAdapter(native) : null;
    },
    getPreferredCanvasFormat(): GPUTextureFormat {
      return "bgra8unorm";
    }
  } satisfies GPU;
}

/**
 * WebGPU's entry point, the web's `navigator.gpu`. Only a plugin that imports it ships the GPU addon.
 *
 * @example
 *   const adapter = await gpu.requestAdapter();
 *   const device = await adapter?.requestDevice();
 */
export const gpu = createGpu();
