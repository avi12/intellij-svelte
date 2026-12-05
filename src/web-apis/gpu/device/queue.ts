// The web's GPUQueue.

import { settleAddon } from "#src/native-addon/errors.js";
import { GpuCommandBuffer } from "#src/web-apis/gpu/commands/encoder.js";
import type { DeviceCore } from "#src/web-apis/gpu/core/device-core.js";
import { notSupported } from "#src/web-apis/gpu/core/errors.js";
import { idOf } from "#src/web-apis/gpu/core/object.js";
import { bytesOf, extentOf, originOf } from "#src/web-apis/gpu/core/values.js";

/** The web's `GPUQueue`. */
export class GpuQueue implements GPUQueue {
  declare readonly __brand: "GPUQueue";
  label = "";
  private readonly core: DeviceCore;

  constructor(core: DeviceCore) {
    this.core = core;
  }

  submit(commandBuffers: Iterable<GPUCommandBuffer>): undefined {
    for (const buffer of commandBuffers) {
      if (!(buffer instanceof GpuCommandBuffer)) {
        throw new TypeError("submit takes the command buffers of this device");
      }

      this.core.run(native => native.submit(buffer.recording.stream.take()));
    }
  }

  writeBuffer(
    buffer: GPUBuffer,
    bufferOffset: number,
    data: AllowSharedBufferSource,
    dataOffset?: number,
    size?: number
  ): undefined {
    const bytes = bytesOf({
      data,
      ...(dataOffset === undefined ? {} : { offset: dataOffset }),
      ...(size === undefined ? {} : { size })
    });
    this.core.run(native => native.writeBuffer(idOf(buffer), bufferOffset, bytes));
  }

  writeTexture(
    destination: GPUTexelCopyTextureInfo,
    data: AllowSharedBufferSource,
    dataLayout: GPUTexelCopyBufferLayout,
    size: GPUExtent3DStrict
  ): undefined {
    const descriptor = JSON.stringify({
      ...destination,
      ...dataLayout,
      origin: originOf(destination.origin),
      size: extentOf(size)
    });
    this.core.run(native => native.writeTexture(descriptor, bytesOf({ data })));
  }

  copyExternalImageToTexture(): never {
    throw notSupported("copyExternalImageToTexture: write the pixels with writeTexture");
  }

  async onSubmittedWorkDone(): Promise<undefined> {
    if (this.core.isDestroyed) {
      return;
    }

    await settleAddon(() => this.core.native.workDone());
  }
}
