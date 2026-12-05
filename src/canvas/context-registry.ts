// The contexts a canvas can have beyond 2D. Their own modules register them, so a canvas pulls none of them into a
// plugin's bundle: WebGPU's addon ships only with a plugin that imports WebGPU.

import type { runningPlugin } from "#src/ide/session.js";

/** What a context needs of its canvas. */
export interface CanvasTarget {
  /** The element once mounted, already known to the host. */
  mounted: () => {
    id: number;
    link: ReturnType<typeof runningPlugin>["link"];
  } | null;
  /** The element's `width` and `height`. */
  size: () => {
    width: number;
    height: number;
  };
}

declare global {
  var intellijSvelteCanvasContexts: Map<string, (target: CanvasTarget) => unknown> | undefined;
}

/**
 * The registry, shared by every copy of this module a dev run serves.
 *
 * @example
 *   canvasContextRegistry().set("webgpu", target => new Context(target));
 */
export function canvasContextRegistry() {
  globalThis.intellijSvelteCanvasContexts ??= new Map();
  return globalThis.intellijSvelteCanvasContexts;
}
