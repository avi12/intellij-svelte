// The web's GPUCommandEncoder and GPUCommandBuffer.

import { GpuOp } from "#src/web-apis/gpu/core/opcodes.js";
import { CommandStream, NONE } from "#src/web-apis/gpu/core/stream.js";
import { extentOf, originOf } from "#src/web-apis/gpu/core/values.js";

import { DebugMarkers, GpuComputePass, hold, recordTimestamps } from "./pass.ts";
import type { Recording } from "./pass.ts";
import { GpuRenderPass } from "./render-pass.ts";

const ASPECTS = {
  all: 0,
  "stencil-only": 1,
  "depth-only": 2
} as const;

/** The web's `GPUCommandBuffer`: what `submit` sends. */
export class GpuCommandBuffer implements GPUCommandBuffer {
  declare readonly __brand: "GPUCommandBuffer";
  label = "";
  readonly recording: Recording;

  constructor(recording: Recording) {
    this.recording = recording;
  }
}

/** The web's `GPUCommandEncoder`. */
export class GpuCommandEncoder extends DebugMarkers implements GPUCommandEncoder {
  declare readonly __brand: "GPUCommandEncoder";
  private readonly recording: Recording = {
    stream: new CommandStream(),
    held: []
  };

  beginComputePass({ timestampWrites }: GPUComputePassDescriptor = {}) {
    this.recording.stream.push(GpuOp.BEGIN_COMPUTE_PASS);
    recordTimestamps({
      recording: this.recording,
      writes: timestampWrites
    });
    return new GpuComputePass(this.recording);
  }

  beginRenderPass(descriptor: GPURenderPassDescriptor) {
    return new GpuRenderPass(this.recording, descriptor);
  }

  private hold(object: object) {
    return hold({
      recording: this.recording,
      object
    });
  }

  // The web's two forms: with the offsets, or the whole of the source
  copyBufferToBuffer(source: GPUBuffer, destination: GPUBuffer, size?: number): undefined;
  copyBufferToBuffer(
    source: GPUBuffer,
    sourceOffset: number,
    destination: GPUBuffer,
    destinationOffset: number,
    size?: number
  ): undefined;
  copyBufferToBuffer(source: GPUBuffer, ...rest: (GPUBuffer | number | undefined)[]): undefined {
    const [sourceOffset, destination, destinationOffset, size] =
      typeof rest[0] === "number" ? rest : [0, rest[0], 0, rest[1]];
    if (typeof destination !== "object") {
      throw new TypeError("copyBufferToBuffer needs a destination buffer");
    }

    this.recording.stream.push(
      GpuOp.COPY_BUFFER_TO_BUFFER,
      this.hold(source),
      Number(sourceOffset),
      this.hold(destination),
      Number(destinationOffset),
      Number(size ?? source.size - Number(sourceOffset))
    );
  }

  private pushBuffer({ buffer, offset = 0, bytesPerRow, rowsPerImage }: GPUTexelCopyBufferInfo) {
    this.recording.stream.push(this.hold(buffer), offset, bytesPerRow ?? NONE, rowsPerImage ?? NONE);
  }

  private pushTexture({ texture, mipLevel = 0, origin, aspect = "all" }: GPUTexelCopyTextureInfo) {
    const { x, y, z } = originOf(origin);
    this.recording.stream.push(this.hold(texture), mipLevel, x, y, z, ASPECTS[aspect]);
  }

  private pushSize(size: GPUExtent3DStrict) {
    const { width, height, depthOrArrayLayers } = extentOf(size);
    this.recording.stream.push(width, height, depthOrArrayLayers);
  }

  copyBufferToTexture(
    source: GPUTexelCopyBufferInfo,
    destination: GPUTexelCopyTextureInfo,
    size: GPUExtent3DStrict
  ): undefined {
    this.recording.stream.push(GpuOp.COPY_BUFFER_TO_TEXTURE);
    this.pushBuffer(source);
    this.pushTexture(destination);
    this.pushSize(size);
  }

  copyTextureToBuffer(
    source: GPUTexelCopyTextureInfo,
    destination: GPUTexelCopyBufferInfo,
    size: GPUExtent3DStrict
  ): undefined {
    this.recording.stream.push(GpuOp.COPY_TEXTURE_TO_BUFFER);
    this.pushTexture(source);
    this.pushBuffer(destination);
    this.pushSize(size);
  }

  copyTextureToTexture(
    source: GPUTexelCopyTextureInfo,
    destination: GPUTexelCopyTextureInfo,
    size: GPUExtent3DStrict
  ): undefined {
    this.recording.stream.push(GpuOp.COPY_TEXTURE_TO_TEXTURE);
    this.pushTexture(source);
    this.pushTexture(destination);
    this.pushSize(size);
  }

  clearBuffer(buffer: GPUBuffer, offset = 0, size?: number): undefined {
    this.recording.stream.push(GpuOp.CLEAR_BUFFER, this.hold(buffer), offset, size ?? NONE);
  }

  resolveQuerySet(
    querySet: GPUQuerySet,
    firstQuery: number,
    queryCount: number,
    destination: GPUBuffer,
    destinationOffset: number
  ): undefined {
    this.recording.stream.push(
      GpuOp.RESOLVE_QUERY_SET,
      this.hold(querySet),
      firstQuery,
      queryCount,
      this.hold(destination),
      destinationOffset
    );
  }

  finish() {
    return new GpuCommandBuffer(this.recording);
  }
}
