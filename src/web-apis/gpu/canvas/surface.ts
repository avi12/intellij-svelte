// The `canvas` of a GPUCanvasContext: its picture's size, and what libraries such as three.js touch on a canvas.

import type { CanvasTarget } from "#src/canvas/link/context-registry.js";

/** The element-like object behind a WebGPU context. Its size is the element's until the plugin sets another. */
export class GpuCanvasSurface {
  /** Written by libraries and read by nobody: the element's CSS size is what shows. */
  readonly style: Record<string, string> = {};
  private readonly target: CanvasTarget;
  private readonly context: () => unknown;
  private chosen: {
    width?: number;
    height?: number;
  } = {};

  constructor(target: CanvasTarget, context: () => unknown) {
    this.target = target;
    this.context = context;
  }

  get width() {
    return this.chosen.width ?? this.target.size().width;
  }

  set width(width: number) {
    this.chosen.width = width;
  }

  get height() {
    return this.chosen.height ?? this.target.size().height;
  }

  set height(height: number) {
    this.chosen.height = height;
  }

  getContext(contextId: string) {
    return contextId === "webgpu" ? this.context() : null;
  }

  addEventListener() {}

  removeEventListener() {}

  setAttribute() {}
}
