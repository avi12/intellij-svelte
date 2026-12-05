// The web's GPUBuffer. A mapped range is a copy: what is written into it goes to the GPU at `unmap`.

import { callAddon, settleAddon } from "#src/native-addon/errors.js";
import type { DeviceCore } from "#src/web-apis/gpu/core/device-core.js";
import { GpuObject } from "#src/web-apis/gpu/core/object.js";
import { GpuKind } from "#src/web-apis/gpu/core/opcodes.js";
import { GPUMapMode } from "#src/web-apis/gpu/enums.js";

interface Mapping {
  isWrite: boolean;
  offset: number;
  size: number;
  ranges: {
    offset: number;
    data: ArrayBuffer;
  }[];
}

/** The web's `GPUBuffer`. */
export class GpuBuffer extends GpuObject implements GPUBuffer {
  declare readonly __brand: "GPUBuffer";
  readonly size: number;
  readonly usage: number;
  mapState: GPUBufferMapState = "unmapped";
  private mapping: Mapping | null = null;

  constructor(core: DeviceCore, descriptor: GPUBufferDescriptor) {
    super(core, descriptor.label);
    this.size = descriptor.size;
    this.usage = descriptor.usage;
    core.run(native => native.create(this.id, GpuKind.BUFFER, JSON.stringify(descriptor)));

    if (descriptor.mappedAtCreation) {
      this.setMapped({
        isWrite: true,
        offset: 0,
        size: descriptor.size
      });
    }
  }

  private setMapped(range: Omit<Mapping, "ranges">) {
    this.mapping = {
      ...range,
      ranges: []
    };
    this.mapState = "mapped";
  }

  async mapAsync(mode: GPUMapModeFlags, offset = 0, size = this.size - offset): Promise<undefined> {
    if (this.mapState !== "unmapped") {
      throw new DOMException("The buffer is mapped already", "OperationError");
    }

    if (this.core.isDestroyed) {
      throw new DOMException("The device is destroyed", "AbortError");
    }

    this.mapState = "pending";
    const isWrite = (mode & GPUMapMode.WRITE) !== 0;
    try {
      await settleAddon(() => this.core.native.map(this.id, isWrite, offset, size));
    } catch (error) {
      this.mapState = "unmapped";
      this.core.takeErrors();
      throw error;
    }

    this.setMapped({
      isWrite,
      offset,
      size
    });
  }

  getMappedRange(offset = 0, size?: number) {
    const { mapping } = this;
    const length = size ?? (mapping ? mapping.offset + mapping.size - offset : 0);
    const isInside = mapping !== null && offset >= mapping.offset && offset + length <= mapping.offset + mapping.size;
    if (!isInside) {
      throw new DOMException("The range is not mapped", "OperationError");
    }

    // A write starts from zeroes, as a new mapping on the web is only written
    const data = mapping.isWrite
      ? new ArrayBuffer(length)
      : callAddon(() => new Uint8Array(this.core.native.readMapped(this.id, offset, length)).buffer);
    mapping.ranges.push({
      offset,
      data
    });
    return data;
  }

  unmap(): undefined {
    const { mapping } = this;
    this.mapping = null;
    this.mapState = "unmapped";

    if (!mapping) {
      return;
    }

    this.core.run(native => {
      for (const { offset, data } of mapping.isWrite ? mapping.ranges : []) {
        native.writeMapped(this.id, offset, new Uint8Array(data));
      }

      native.unmap(this.id);
    });
    // As on the web, the ranges are detached: later writes reach nothing
    for (const { data } of mapping.ranges) {
      data.transfer(0);
    }
  }

  destroy(): undefined {
    this.mapping = null;
    this.mapState = "unmapped";
    this.core.run(native => native.destroyResource(this.id));
  }
}
