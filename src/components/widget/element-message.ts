import { ElementNode } from "#src/dom/dom.js";
import { runningPlugin } from "#src/ide/session.js";
import type { WebViewMessage } from "#src/protocol/areas/ui/web-view.js";
import { WebViewMessageType } from "#src/protocol/areas/ui/web-view.js";

/**
 * Sends data to the native component behind one element, outside its attributes.
 *
 * @param options - What `bind:this` gave for the element, and the data.
 * @throws {Error} When the element is not on screen yet.
 * @example
 *   sendToElement({ element, message: { scrollTop: 0 } });
 */
export function sendToElement({ element, message }: { element: unknown; message: WebViewMessage }) {
  const id: unknown = element instanceof ElementNode ? element.native : null;
  const isMounted = typeof id === "number";
  if (!isMounted) {
    throw new Error("the component is not mounted: call this once it is on screen");
  }

  const { link, host } = runningPlugin();
  // The element may have been created in this same tick; the host must know it before the message names it.
  host.flush();
  link.notify(WebViewMessageType.POST_WEB_VIEW_MESSAGE, {
    id,
    message
  });
}
