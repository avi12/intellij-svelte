// The web's GPUDevice.

import { callAddon } from "#src/native-addon/errors.js";
import type { NativeGpuDevice } from "#src/web-apis/gpu/addon/exports.js";
import { trackGpu } from "#src/web-apis/gpu/addon/load.js";
import { GpuRenderBundleEncoder } from "#src/web-apis/gpu/commands/bundle.js";
import { GpuCommandEncoder } from "#src/web-apis/gpu/commands/encoder.js";
import { GpuErrorKind } from "#src/web-apis/gpu/core/answers.js";
import { deviceSchema, errorSchema, webLimits } from "#src/web-apis/gpu/core/answers.js";
import { DeviceCore } from "#src/web-apis/gpu/core/device-core.js";
import { gpuError, GPUUncapturedErrorEvent, notSupported } from "#src/web-apis/gpu/core/errors.js";
import { GpuKind } from "#src/web-apis/gpu/core/opcodes.js";

import { GpuBuffer } from "./buffer.ts";
import {
  createBindGroup,
  createComputePipeline,
  createFrom,
  createRenderPipeline,
  GpuBindGroupLayout,
  GpuPipelineLayout,
  GpuSampler,
  GpuShaderModule
} from "./pipelines.ts";
import { GpuQuerySet } from "./query-set.ts";
import { GpuQueue } from "./queue.ts";
import { GpuTexture } from "./texture.ts";

const ERROR_FILTERS = {
  [GpuErrorKind.VALIDATION]: 0,
  [GpuErrorKind.OUT_OF_MEMORY]: 1,
  [GpuErrorKind.INTERNAL]: 2
} as const;

/** The web's `GPUDevice`. */
export class GpuDevice extends EventTarget implements GPUDevice {
  declare readonly __brand: "GPUDevice";
  label: string;
  readonly features: GPUSupportedFeatures;
  readonly limits: GPUSupportedLimits;
  readonly adapterInfo: GPUAdapterInfo;
  readonly queue: GpuQueue;
  readonly lost: Promise<GPUDeviceLostInfo>;
  onuncapturederror: GPUDevice["onuncapturederror"] = null;
  readonly core: DeviceCore;

  private readonly loseWith: (info: GPUDeviceLostInfo) => void;
  private readonly letGo: () => void;

  constructor({ native, adapterInfo, label }: { native: NativeGpuDevice; adapterInfo: GPUAdapterInfo; label: string }) {
    super();
    this.label = label;
    this.adapterInfo = adapterInfo;
    this.core = new DeviceCore(native);
    const { features, limits } = deviceSchema.parse(JSON.parse(native.describe()));
    this.features = new Set(features);
    this.limits = webLimits(limits);
    this.queue = new GpuQueue(this.core);
    const { promise, resolve } = Promise.withResolvers<GPUDeviceLostInfo>();
    this.lost = promise;
    this.loseWith = resolve;
    this.core.report = error => this.report(error);
    // Destroyed with the plugin, with the part of it a dev run replaces, and before the addon is swapped
    this.letGo = trackGpu(() => this.close());
  }

  private report([kind, message]: ReturnType<typeof errorSchema.parse>) {
    if (kind === GpuErrorKind.LOST) {
      this.loseWith({
        __brand: "GPUDeviceLostInfo",
        reason: "unknown",
        message
      });
      return;
    }

    const event = new GPUUncapturedErrorEvent(gpuError([kind, message]));
    const isUnheard = this.dispatchEvent(event);
    this.onuncapturederror?.call(this, event);

    if (isUnheard && !this.onuncapturederror) {
      console.error(`WebGPU ${kind} error: ${message}`);
    }
  }

  private close() {
    if (this.core.isDestroyed) {
      return;
    }

    this.core.isDestroyed = true;
    this.core.native.destroy();
    this.loseWith({
      __brand: "GPUDeviceLostInfo",
      reason: "destroyed",
      message: "The device was destroyed"
    });
  }

  destroy(): undefined {
    this.letGo();
  }

  createBuffer(descriptor: GPUBufferDescriptor) {
    return new GpuBuffer(this.core, descriptor);
  }

  createTexture(descriptor: GPUTextureDescriptor) {
    return new GpuTexture(this.core, descriptor);
  }

  createSampler(descriptor: GPUSamplerDescriptor = {}) {
    return createFrom({
      object: new GpuSampler(this.core, descriptor.label),
      kind: GpuKind.SAMPLER,
      descriptor
    });
  }

  createShaderModule(descriptor: GPUShaderModuleDescriptor) {
    return createFrom({
      object: new GpuShaderModule(this.core, descriptor.label),
      kind: GpuKind.SHADER,
      descriptor: {
        code: descriptor.code
      }
    });
  }

  createBindGroupLayout(descriptor: GPUBindGroupLayoutDescriptor) {
    return createFrom({
      object: new GpuBindGroupLayout(this.core, descriptor.label),
      kind: GpuKind.BIND_GROUP_LAYOUT,
      descriptor: {
        entries: Array.from(descriptor.entries)
      }
    });
  }

  createBindGroup(descriptor: GPUBindGroupDescriptor) {
    return createBindGroup({
      core: this.core,
      descriptor
    });
  }

  createPipelineLayout(descriptor: GPUPipelineLayoutDescriptor) {
    return createFrom({
      object: new GpuPipelineLayout(this.core, descriptor.label),
      kind: GpuKind.PIPELINE_LAYOUT,
      descriptor: {
        bindGroupLayouts: Array.from(descriptor.bindGroupLayouts)
      }
    });
  }

  createComputePipeline(descriptor: GPUComputePipelineDescriptor) {
    return createComputePipeline({
      core: this.core,
      descriptor
    });
  }

  createRenderPipeline(descriptor: GPURenderPipelineDescriptor) {
    return createRenderPipeline({
      core: this.core,
      descriptor
    });
  }

  private async checked<Made>(make: () => Made) {
    this.pushErrorScope("validation");
    const made = make();
    const error = await this.popErrorScope();
    if (error) {
      throw new DOMException(error.message, "OperationError");
    }

    return made;
  }

  async createComputePipelineAsync(descriptor: GPUComputePipelineDescriptor) {
    return this.checked(() => this.createComputePipeline(descriptor));
  }

  async createRenderPipelineAsync(descriptor: GPURenderPipelineDescriptor) {
    return this.checked(() => this.createRenderPipeline(descriptor));
  }

  createCommandEncoder() {
    return new GpuCommandEncoder();
  }

  pushErrorScope(filter: GPUErrorFilter): undefined {
    this.core.run(native => native.pushErrorScope(ERROR_FILTERS[filter]));
  }

  async popErrorScope() {
    if (this.core.isDestroyed) {
      return null;
    }

    const json = callAddon(() => this.core.native.popErrorScope());
    const error = errorSchema.nullable().parse(JSON.parse(json));
    return error && gpuError(error);
  }

  importExternalTexture(): never {
    throw notSupported("external textures: a plugin has no video element or VideoFrame to import");
  }

  createRenderBundleEncoder(descriptor: GPURenderBundleEncoderDescriptor) {
    return new GpuRenderBundleEncoder(this.core, descriptor);
  }

  createQuerySet(descriptor: GPUQuerySetDescriptor) {
    // As the web: a type the device was not asked for is a TypeError, not a validation error
    const isMissing = descriptor.type === "timestamp" && !this.features.has("timestamp-query");
    if (isMissing) {
      throw new TypeError('createQuerySet: request the "timestamp-query" feature of the device for timestamps');
    }

    return new GpuQuerySet(this.core, descriptor);
  }
}
