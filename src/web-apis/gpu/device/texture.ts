// The web's GPUTexture and GPUTextureView.

import type { DeviceCore } from "#src/web-apis/gpu/core/device-core.js";
import { GpuObject } from "#src/web-apis/gpu/core/object.js";
import { GpuKind } from "#src/web-apis/gpu/core/opcodes.js";
import { extentOf } from "#src/web-apis/gpu/core/values.js";

/** The web's `GPUTextureView`. */
class GpuTextureView extends GpuObject implements GPUTextureView {
  declare readonly __brand: "GPUTextureView";
}

/** The web's `GPUTexture`. */
export class GpuTexture extends GpuObject implements GPUTexture {
  declare readonly __brand: "GPUTexture";
  readonly width: number;
  readonly height: number;
  readonly depthOrArrayLayers: number;
  readonly mipLevelCount: number;
  readonly sampleCount: number;
  readonly dimension: GPUTextureDimension;
  readonly format: GPUTextureFormat;
  readonly usage: number;
  readonly textureBindingViewDimension: GPUTextureViewDimension = "2d";

  constructor(core: DeviceCore, descriptor: GPUTextureDescriptor) {
    super(core, descriptor.label);
    const size = extentOf(descriptor.size);
    this.width = size.width;
    this.height = size.height;
    this.depthOrArrayLayers = size.depthOrArrayLayers;
    this.mipLevelCount = descriptor.mipLevelCount ?? 1;
    this.sampleCount = descriptor.sampleCount ?? 1;
    this.dimension = descriptor.dimension ?? "2d";
    this.format = descriptor.format;
    this.usage = descriptor.usage;
    const written = JSON.stringify({
      ...descriptor,
      size
    });
    core.run(native => native.create(this.id, GpuKind.TEXTURE, written));
  }

  createView(descriptor: GPUTextureViewDescriptor = {}) {
    const view = new GpuTextureView(this.core, descriptor.label);
    this.core.run(native => native.createView(view.id, this.id, JSON.stringify(descriptor)));
    return view;
  }

  destroy(): undefined {
    this.core.run(native => native.destroyResource(this.id));
  }
}
