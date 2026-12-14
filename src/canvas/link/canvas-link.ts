// What ties one `Canvas` element to its contexts and to the host. The 2D context is here; others register themselves
// in `context-registry.ts`.

import { CommandBatch } from "#src/canvas/context/batch.js";
import { CanvasRenderingContext2D } from "#src/canvas/context/context-2d.js";
import { ElementNode } from "#src/dom/dom.js";
import { runningPlugin } from "#src/ide/session.js";
import { CanvasMessageType } from "#src/protocol/areas/ui/canvas.js";

import { canvasContextRegistry } from "./context-registry.ts";
import type { CanvasTarget } from "./context-registry.ts";

/** The context every canvas has. */
const TWO_D = "2d";
const DEFAULT_SIZE = {
  width: 300,
  height: 150
} as const;

function idOf(element: unknown) {
  const id: unknown = element instanceof ElementNode ? element.native : null;
  return typeof id === "number" ? id : null;
}

function targetOf(element: () => unknown) {
  // A canvas that is gone takes no more drawing; one that is there must reach the host before what names it
  function mounted() {
    const id = idOf(element());
    if (id === null) {
      return null;
    }

    const { link, host } = runningPlugin();
    host.flush();
    return {
      id,
      link
    };
  }

  function sizeOf(name: keyof typeof DEFAULT_SIZE) {
    const node = element();
    const value = node instanceof ElementNode ? Number(node.getAttribute(name) ?? Number.NaN) : Number.NaN;
    return Number.isFinite(value) ? value : DEFAULT_SIZE[name];
  }

  return {
    mounted,
    size: () => ({
      width: sizeOf("width"),
      height: sizeOf("height")
    })
  } satisfies CanvasTarget;
}

function context2d({ mounted, size }: CanvasTarget) {
  const batch = new CommandBatch(commands => {
    const target = mounted();
    target?.link.notify(CanvasMessageType.DRAW_CANVAS, {
      id: target.id,
      commands
    });
  });
  function ask() {
    const target = mounted();
    if (!target) {
      throw new DOMException("The canvas is not mounted", "InvalidStateError");
    }

    return target;
  }

  return new CanvasRenderingContext2D(batch, {
    size,
    elementId: () => ask().id,
    copy({ source, image }) {
      const { id, link } = ask();
      link.notify(CanvasMessageType.COPY_CANVAS, {
        id,
        source,
        image
      });
    },
    async measure(request) {
      const { id, link } = ask();
      return link.sendMessage(CanvasMessageType.MEASURE_CANVAS_TEXT, {
        id,
        ...request
      });
    },
    async pixels(request) {
      const { id, link } = ask();
      return link.sendMessage(CanvasMessageType.READ_CANVAS_PIXELS, {
        id,
        ...request
      });
    }
  });
}

/**
 * The contexts of one canvas element: the first kind asked for is the canvas's, as on the web.
 *
 * @param element - Gives the element, once it is mounted.
 * @returns `getContext`, which answers `null` for a kind the canvas cannot be, and `restore`, after the IDE lost the
 *   picture.
 * @example
 *   const { getContext } = createCanvasContexts(() => element);
 */
export function createCanvasContexts(element: () => unknown) {
  const target = targetOf(element);
  let made: {
    id: string;
    context: unknown;
  } | null = null;
  let twoD: CanvasRenderingContext2D | null = null;

  function getContext(contextId: "2d"): CanvasRenderingContext2D;
  function getContext(contextId: "webgpu"): GPUCanvasContext | null;
  function getContext(contextId: string): unknown;
  function getContext(contextId: string) {
    if (made) {
      return made.id === contextId ? made.context : null;
    }

    if (contextId === TWO_D) {
      twoD = context2d(target);
    }

    const context = twoD ?? canvasContextRegistry().get(contextId)?.(target) ?? null;
    if (context !== null) {
      made = {
        id: contextId,
        context
      };
    }

    return context;
  }

  return {
    getContext,
    restore: () => twoD?.forgetImages()
  };
}
