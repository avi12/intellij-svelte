import { sendToElement } from "#src/components/widget/element-message.js";
import { webViewMessageSchema } from "#src/protocol/areas/ui/web-view.js";

/**
 * Sends data to the page of a web view; the page hears it as a `message` event on `window`.
 *
 * @param options - The sending.
 * @param options.element - What `bind:this` gave for the web view's element.
 * @param options.message - The data, which must survive JSON.
 */
export function postToWebView({ element, message }: { element: unknown; message: unknown }) {
  sendToElement({
    element,
    // What JSON leaves out (an optional property that is `undefined`) never reaches the page.
    message: webViewMessageSchema.parse(JSON.parse(JSON.stringify(message)))
  });
}
