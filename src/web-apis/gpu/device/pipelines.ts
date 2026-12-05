// The web's shader modules, layouts, bind groups, samplers and pipelines.

import { callAddon } from "#src/native-addon/errors.js";
import { messagesSchema } from "#src/web-apis/gpu/core/answers.js";
import type { DeviceCore } from "#src/web-apis/gpu/core/device-core.js";
import { GpuObject, idOf } from "#src/web-apis/gpu/core/object.js";
import { GpuKind } from "#src/web-apis/gpu/core/opcodes.js";

import { GpuBuffer } from "./buffer.ts";
import { GpuTexture } from "./texture.ts";

/** The web's `GPUSampler`. */
export class GpuSampler extends GpuObject implements GPUSampler {
  declare readonly __brand: "GPUSampler";
}

/** The web's `GPUBindGroupLayout`. */
export class GpuBindGroupLayout extends GpuObject implements GPUBindGroupLayout {
  declare readonly __brand: "GPUBindGroupLayout";
}

/** The web's `GPUBindGroup`. */
class GpuBindGroup extends GpuObject implements GPUBindGroup {
  declare readonly __brand: "GPUBindGroup";
}

/** The web's `GPUPipelineLayout`. */
export class GpuPipelineLayout extends GpuObject implements GPUPipelineLayout {
  declare readonly __brand: "GPUPipelineLayout";
}

/** The web's `GPUShaderModule`. */
export class GpuShaderModule extends GpuObject implements GPUShaderModule {
  declare readonly __brand: "GPUShaderModule";

  async getCompilationInfo(): Promise<GPUCompilationInfo> {
    const json = callAddon(() => this.core.native.compilationMessages(this.id));
    const messages = messagesSchema.parse(JSON.parse(json)).map(message => ({
      __brand: "GPUCompilationMessage" as const,
      ...message
    }));
    return {
      __brand: "GPUCompilationInfo",
      messages
    };
  }
}

class Pipeline extends GpuObject {
  readonly isCompute: boolean;

  constructor({ core, label, isCompute }: { core: DeviceCore; label: string; isCompute: boolean }) {
    super(core, label);
    this.isCompute = isCompute;
  }

  getBindGroupLayout(index: number) {
    const layout = new GpuBindGroupLayout(this.core);
    this.core.run(native => native.bindGroupLayoutOf(layout.id, this.id, index, this.isCompute));
    return layout;
  }
}

/** The web's `GPUComputePipeline`. */
class GpuComputePipeline extends Pipeline implements GPUComputePipeline {
  declare readonly __brand: "GPUComputePipeline";
}

/** The web's `GPURenderPipeline`. */
class GpuRenderPipeline extends Pipeline implements GPURenderPipeline {
  declare readonly __brand: "GPURenderPipeline";
}

/**
 * Makes `object` from `descriptor`, as the addon reads it.
 *
 * @example
 *   const sampler = createFrom({ object: new GpuSampler(core), kind: GpuKind.SAMPLER, descriptor: {} });
 */
export function createFrom<Made extends GpuObject>({
  object,
  kind,
  descriptor
}: {
  object: Made;
  kind: (typeof GpuKind)[keyof typeof GpuKind];
  descriptor: unknown;
}) {
  object.core.run(native => native.create(object.id, kind, JSON.stringify(descriptor)));
  return object;
}

// A pipeline's layout of `"auto"` is none of ours
function layoutId(layout: GPUPipelineLayout | "auto") {
  return layout === "auto" ? null : idOf(layout);
}

// The newer web lets a buffer or a texture stand for the whole of it
function resourceOf(resource: GPUBindingResource, held: object[]) {
  if (resource instanceof GpuSampler) {
    return {
      kind: "sampler",
      id: resource.id
    };
  }

  if (resource instanceof GpuBuffer) {
    return {
      kind: "buffer",
      buffer: resource.id
    };
  }

  const view = resource instanceof GpuTexture ? resource.createView() : resource;
  held.push(view);

  if (view !== null && typeof view === "object" && "buffer" in view) {
    return {
      ...view,
      kind: "buffer",
      buffer: idOf(view.buffer)
    };
  }

  return {
    kind: "view",
    id: idOf(view)
  };
}

/**
 * A new bind group of the device.
 *
 * @example
 *   const group = createBindGroup({ core, descriptor: { layout, entries: [{ binding: 0, resource: { buffer } }] } });
 */
export function createBindGroup({ core, descriptor }: { core: DeviceCore; descriptor: GPUBindGroupDescriptor }) {
  const held: object[] = [];
  return createFrom({
    object: new GpuBindGroup(core, descriptor.label),
    kind: GpuKind.BIND_GROUP,
    descriptor: {
      layout: idOf(descriptor.layout),
      entries: Array.from(descriptor.entries, ({ binding, resource }) => ({
        binding,
        resource: resourceOf(resource, held)
      }))
    }
  });
}

/**
 * A new compute pipeline of the device.
 *
 * @example
 *   const pipeline = createComputePipeline({ core, descriptor: { layout: "auto", compute: { module } } });
 */
export function createComputePipeline({
  core,
  descriptor
}: {
  core: DeviceCore;
  descriptor: GPUComputePipelineDescriptor;
}) {
  return createFrom({
    object: new GpuComputePipeline({
      core,
      label: descriptor.label ?? "",
      isCompute: true
    }),
    kind: GpuKind.COMPUTE_PIPELINE,
    descriptor: {
      ...descriptor,
      layout: layoutId(descriptor.layout)
    }
  });
}

/**
 * A new render pipeline of the device.
 *
 * @example
 *   const pipeline = createRenderPipeline({ core, descriptor: { layout: "auto", vertex: { module } } });
 */
export function createRenderPipeline({
  core,
  descriptor
}: {
  core: DeviceCore;
  descriptor: GPURenderPipelineDescriptor;
}) {
  return createFrom({
    object: new GpuRenderPipeline({
      core,
      label: descriptor.label ?? "",
      isCompute: false
    }),
    kind: GpuKind.RENDER_PIPELINE,
    descriptor: {
      ...descriptor,
      layout: layoutId(descriptor.layout)
    }
  });
}
