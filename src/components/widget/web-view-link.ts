import { ElementNode } from "#src/dom/dom.js";
import { runningPlugin } from "#src/ide/session.js";
import { webViewMessageSchema } from "#src/protocol/areas/ui/web-view.js";
import { MessageType } from "#src/protocol/names/message-type.js";

/**
 * Sends data to the page of a web view; the page hears it as a `message` event on `window`.
 *
 * @param options - The sending.
 * @param options.element - What `bind:this` gave for the web view's element.
 * @param options.message - The data, which must survive JSON.
 */
export function postToWebView({ element, message }: { element: unknown; message: unknown }) {
  const id: unknown = element instanceof ElementNode ? element.native : null;
  const isMounted = typeof id === "number";
  if (!isMounted) {
    throw new Error("the web view is not mounted: post to it once its component is");
  }

  const { link, host } = runningPlugin();
  // The element may have been created in this same tick; the host must know it before the message names it.
  host.flush();
  link.notify(MessageType.POST_WEB_VIEW_MESSAGE, {
    id,
    // What JSON leaves out (an optional property that is `undefined`) never reaches the page.
    message: webViewMessageSchema.parse(JSON.parse(JSON.stringify(message)))
  });
}
