// The web's GPUQuerySet.

import type { DeviceCore } from "#src/web-apis/gpu/core/device-core.js";
import { GpuObject } from "#src/web-apis/gpu/core/object.js";
import { GpuKind } from "#src/web-apis/gpu/core/opcodes.js";

/** The web's `GPUQuerySet`. */
export class GpuQuerySet extends GpuObject implements GPUQuerySet {
  declare readonly __brand: "GPUQuerySet";
  readonly type: GPUQueryType;
  readonly count: number;

  constructor(core: DeviceCore, { type, count, label }: GPUQuerySetDescriptor) {
    super(core, label);
    this.type = type;
    this.count = count;
    const written = JSON.stringify({
      type,
      count
    });
    core.run(native => native.create(this.id, GpuKind.QUERY_SET, written));
  }

  destroy(): undefined {
    this.core.run(native => native.destroyResource(this.id));
  }
}
