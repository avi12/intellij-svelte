import { ElementNode } from "#src/dom/dom.js";
import { runningPlugin } from "#src/ide/session.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";

/**
 * Gives the keyboard to the native component behind an element, as `HTMLElement.focus()` does.
 *
 * @example
 * focusElement(element);
 */
export function focusElement(element: unknown) {
  const id: unknown = element instanceof ElementNode ? element.native : null;
  const isMounted = typeof id === "number";
  if (!isMounted) {
    throw new Error("the component is not mounted: focus it once it is on screen");
  }

  const { link, host } = runningPlugin();
  // The element may have been created in this same tick; the host must know it before the message names it.
  host.flush();
  link.notify(RenderingMessageType.FOCUS_ELEMENT, { id });
}
