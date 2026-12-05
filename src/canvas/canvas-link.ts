// What ties one `Canvas` element to its contexts and to the host. A later context (WebGPU) is one more entry of
// CONTEXTS, with its own commands.

import { ElementNode } from "#src/dom/dom.js";
import { runningPlugin } from "#src/ide/session.js";
import { MessageType } from "#src/protocol/names/message-type.js";

import { CommandBatch } from "./batch.ts";
import { CanvasRenderingContext2D } from "./context-2d.ts";

/** The ids `getContext` takes today. */
const CanvasContextId = { TWO_D: "2d" } as const;

function idOf(element: unknown) {
  const id: unknown = element instanceof ElementNode ? element.native : null;
  return typeof id === "number" ? id : null;
}

function context2d(element: () => unknown) {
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

  const batch = new CommandBatch(commands => {
    const target = mounted();
    target?.link.notify(MessageType.DRAW_CANVAS, {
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
    async measure(request) {
      const { id, link } = ask();
      return link.sendMessage(MessageType.MEASURE_CANVAS_TEXT, {
        id,
        ...request
      });
    },
    async pixels(request) {
      const { id, link } = ask();
      return link.sendMessage(MessageType.READ_CANVAS_PIXELS, {
        id,
        ...request
      });
    }
  });
}

const CONTEXTS = { [CanvasContextId.TWO_D]: context2d };

/**
 * The contexts of one canvas element: the first kind asked for is the canvas's, as on the web.
 *
 * @param element - Gives the element, once it is mounted.
 * @returns `getContext`, which answers `null` for a kind the canvas cannot be.
 * @example
 *   const { getContext } = createCanvasContexts(() => element);
 */
export function createCanvasContexts(element: () => unknown) {
  let made: CanvasRenderingContext2D | null = null;
  function getContext(contextId: "2d"): CanvasRenderingContext2D;
  function getContext(contextId: string): CanvasRenderingContext2D | null;
  function getContext(contextId: string) {
    if (contextId !== CanvasContextId.TWO_D) {
      return null;
    }

    made ??= CONTEXTS[contextId](element);
    return made;
  }

  return { getContext };
}
