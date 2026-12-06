// What every pass and bundle encoder takes, and the compute pass.

import { idOf } from "#src/web-apis/gpu/core/object.js";
import { GpuOp } from "#src/web-apis/gpu/core/opcodes.js";
import { NONE } from "#src/web-apis/gpu/core/stream.js";
import type { CommandStream } from "#src/web-apis/gpu/core/stream.js";

/** What an encoder records into. `held` keeps every object the stream names alive until it is submitted. */
export interface Recording {
  stream: CommandStream;
  held: object[];
}

/**
 * Names an object in the stream, 0 for none.
 *
 * @example
 *   const id = hold({ recording, object: pipeline });
 */
export function hold({ recording, object }: { recording: Recording; object: object | null | undefined }) {
  if (object === null || object === undefined) {
    return 0;
  }

  recording.held.push(object);
  return idOf(object);
}

/**
 * Records where a pass writes its timestamps: the query set, then the two indexes.
 *
 * @example
 *   recordTimestamps({ recording, writes: descriptor.timestampWrites });
 */
export function recordTimestamps({
  recording,
  writes
}: {
  recording: Recording;
  writes: GPUComputePassTimestampWrites | undefined;
}) {
  recording.stream.push(
    hold({
      recording,
      object: writes?.querySet
    }),
    writes?.beginningOfPassWriteIndex ?? NONE,
    writes?.endOfPassWriteIndex ?? NONE
  );
}

/** The debug markers, which no tool reads here. */
export class DebugMarkers {
  label = "";

  pushDebugGroup(): undefined {}

  popDebugGroup(): undefined {}

  insertDebugMarker(): undefined {}
}

/** What compute passes, render passes and render bundle encoders share. */
export class BindingCommands extends DebugMarkers {
  protected readonly recording: Recording;
  protected isEnded = false;

  constructor(recording: Recording) {
    super();
    this.recording = recording;
  }

  protected record(...words: number[]) {
    if (this.isEnded) {
      throw new DOMException("The encoder has ended", "InvalidStateError");
    }

    this.recording.stream.push(...words);
  }

  protected hold(object: object | null | undefined) {
    return hold({
      recording: this.recording,
      object
    });
  }

  setPipeline(pipeline: GPUComputePipeline | GPURenderPipeline): undefined {
    this.record(GpuOp.SET_PIPELINE, this.hold(pipeline));
  }

  setBindGroup(
    index: number,
    bindGroup: GPUBindGroup | null | undefined,
    offsets: Iterable<number> | Uint32Array = [],
    start?: number,
    length?: number
  ): undefined {
    const dynamic =
      offsets instanceof Uint32Array && start !== undefined && length !== undefined
        ? offsets.subarray(start, start + length)
        : Array.from(offsets);
    this.record(GpuOp.SET_BIND_GROUP, index, this.hold(bindGroup), dynamic.length, ...dynamic);
  }

  setImmediates(): never {
    throw new DOMException("intellij-svelte's WebGPU has no immediates", "NotSupportedError");
  }
}

/** The web's `GPUComputePassEncoder`. */
export class GpuComputePass extends BindingCommands implements GPUComputePassEncoder {
  declare readonly __brand: "GPUComputePassEncoder";

  dispatchWorkgroups(x: number, y = 1, z = 1): undefined {
    this.record(GpuOp.DISPATCH, x, y, z);
  }

  dispatchWorkgroupsIndirect(buffer: GPUBuffer, offset: number): undefined {
    this.record(GpuOp.DISPATCH_INDIRECT, this.hold(buffer), offset);
  }

  end(): undefined {
    this.record(GpuOp.END_PASS);
    this.isEnded = true;
  }
}
