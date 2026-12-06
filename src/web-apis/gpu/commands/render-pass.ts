// The web's GPURenderPassEncoder, and how a pass begins.

import { GpuOp } from "#src/web-apis/gpu/core/opcodes.js";
import { NONE } from "#src/web-apis/gpu/core/stream.js";
import { colorOf } from "#src/web-apis/gpu/core/values.js";
import { GpuTexture } from "#src/web-apis/gpu/device/texture.js";

import { hold, recordTimestamps } from "./pass.ts";
import type { Recording } from "./pass.ts";
import { RenderCommands } from "./render-commands.ts";

const LOAD_OPS = {
  load: 0,
  clear: 1
} as const;
const STORE_OPS = {
  store: 0,
  discard: 1
} as const;

// The newer web lets a texture stand for its whole view
function viewId(recording: Recording, view: GPUTexture | GPUTextureView | undefined) {
  return hold({
    recording,
    object: view instanceof GpuTexture ? view.createView() : view
  });
}

function recordColor(recording: Recording, attachment: GPURenderPassColorAttachment | null | undefined) {
  const { stream } = recording;
  const { view, resolveTarget, loadOp = "load", storeOp = "store", clearValue, depthSlice } = attachment ?? {};
  stream.push(viewId(recording, view), viewId(recording, resolveTarget), LOAD_OPS[loadOp], STORE_OPS[storeOp]);
  stream.pushFloats(...colorOf(clearValue));
  stream.push(depthSlice ?? NONE);
}

function recordDepth(recording: Recording, attachment: GPURenderPassDepthStencilAttachment | undefined) {
  const { stream } = recording;
  if (!attachment) {
    stream.push(0);
    return;
  }

  const { depthLoadOp, depthStoreOp = "store", depthClearValue = 0 } = attachment;
  const { stencilLoadOp, stencilStoreOp = "store", stencilClearValue = 0 } = attachment;
  stream.push(
    viewId(recording, attachment.view),
    depthLoadOp === undefined ? NONE : LOAD_OPS[depthLoadOp],
    STORE_OPS[depthStoreOp]
  );
  stream.pushFloats(depthClearValue);
  stream.push(
    stencilLoadOp === undefined ? NONE : LOAD_OPS[stencilLoadOp],
    STORE_OPS[stencilStoreOp],
    stencilClearValue
  );
}

/** The web's `GPURenderPassEncoder`. */
export class GpuRenderPass extends RenderCommands implements GPURenderPassEncoder {
  declare readonly __brand: "GPURenderPassEncoder";

  constructor(recording: Recording, descriptor: GPURenderPassDescriptor) {
    super(recording);
    const colors = Array.from(descriptor.colorAttachments);
    this.record(GpuOp.BEGIN_RENDER_PASS, colors.length);
    for (const attachment of colors) {
      recordColor(recording, attachment);
    }

    recordDepth(recording, descriptor.depthStencilAttachment);
    recording.stream.push(this.hold(descriptor.occlusionQuerySet));
    recordTimestamps({
      recording,
      writes: descriptor.timestampWrites
    });
  }

  setViewport(x: number, y: number, width: number, height: number, minDepth: number, maxDepth: number): undefined {
    this.record(GpuOp.SET_VIEWPORT);
    this.recording.stream.pushFloats(x, y, width, height, minDepth, maxDepth);
  }

  setScissorRect(x: number, y: number, width: number, height: number): undefined {
    this.record(GpuOp.SET_SCISSOR_RECT, x, y, width, height);
  }

  setBlendConstant(color: GPUColorDict | Iterable<number>): undefined {
    this.record(GpuOp.SET_BLEND_CONSTANT);
    this.recording.stream.pushFloats(...colorOf(color));
  }

  setStencilReference(reference: number): undefined {
    this.record(GpuOp.SET_STENCIL_REFERENCE, reference);
  }

  beginOcclusionQuery(queryIndex: number): undefined {
    this.record(GpuOp.BEGIN_OCCLUSION_QUERY, queryIndex);
  }

  endOcclusionQuery(): undefined {
    this.record(GpuOp.END_OCCLUSION_QUERY);
  }

  executeBundles(bundles: Iterable<GPURenderBundle>): undefined {
    const ids = Array.from(bundles, bundle => this.hold(bundle));
    this.record(GpuOp.EXECUTE_BUNDLES, ids.length, ...ids);
  }

  end(): undefined {
    this.record(GpuOp.END_PASS);
    this.isEnded = true;
  }
}
