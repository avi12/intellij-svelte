// The draw calls and buffer bindings a render pass and a render bundle encoder share.

import { GpuOp } from "#src/web-apis/gpu/core/opcodes.js";
import { NONE } from "#src/web-apis/gpu/core/stream.js";

import { BindingCommands } from "./pass.ts";

/** The web's `GPURenderCommandsMixin`. */
export class RenderCommands extends BindingCommands {
  setVertexBuffer(slot: number, buffer: GPUBuffer | null | undefined, offset = 0, size?: number): undefined {
    this.record(GpuOp.SET_VERTEX_BUFFER, slot, this.hold(buffer), offset, size ?? NONE);
  }

  setIndexBuffer(buffer: GPUBuffer, format: GPUIndexFormat, offset = 0, size?: number): undefined {
    const code = format === "uint16" ? 0 : 1;
    this.record(GpuOp.SET_INDEX_BUFFER, this.hold(buffer), code, offset, size ?? NONE);
  }

  draw(vertexCount: number, instanceCount = 1, firstVertex = 0, firstInstance = 0): undefined {
    this.record(GpuOp.DRAW, vertexCount, instanceCount, firstVertex, firstInstance);
  }

  drawIndexed(indexCount: number, instanceCount = 1, firstIndex = 0, baseVertex = 0, firstInstance = 0): undefined {
    this.record(GpuOp.DRAW_INDEXED, indexCount, instanceCount, firstIndex, baseVertex >>> 0, firstInstance);
  }

  drawIndirect(buffer: GPUBuffer, offset: number): undefined {
    this.record(GpuOp.DRAW_INDIRECT, this.hold(buffer), offset);
  }

  drawIndexedIndirect(buffer: GPUBuffer, offset: number): undefined {
    this.record(GpuOp.DRAW_INDEXED_INDIRECT, this.hold(buffer), offset);
  }
}
