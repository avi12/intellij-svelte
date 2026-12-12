import { createClickRegistry } from "#src/lib/click-registry.js";
import { errorText } from "#src/lib/errors.js";
import type { GutterClickMessage } from "#src/protocol/areas/editor/markers/gutter.js";

import type { GutterClick } from "./gutter-icon.ts";

/** The functions of every gutter icon, menu entry and gutter text line the app drew, in one place for `gutterClicked`. */
const clicks = createClickRegistry<GutterClick>();

/**
 * Starts a new answer under `key` (a provider and a file, or a set of highlighters), forgetting the old one's
 * functions, and hands back what keeps one of the new ones.
 *
 * @example
 * const keep = trackGutterClicks("markers:/a.md");
 * const clickId = keep(({ line }) => console.log(line));
 * forgetGutterClicks("markers:/a.md");
 * @param key - What the functions belong to.
 * @returns The function that keeps one function and names it.
 */
export function trackGutterClicks(key: string) {
  return clicks.track(key);
}

/**
 * Forgets the functions kept under `key`, once what drew them is gone.
 *
 * @example
 * const keep = trackGutterClicks("highlighters:1");
 * keep(() => {});
 * forgetGutterClicks("highlighters:1");
 * @param key - What the functions belong to.
 */
export function forgetGutterClicks(key: string) {
  clicks.forget(key);
}

/**
 * Runs the function a click in the gutter names; one that throws is reported, never breaking the link.
 *
 * @example
 * link.onMessage(MessageType.GUTTER_CLICKED, ({ data }) => routeGutterClick(data));
 * await routeGutterClick({ clickId: "1", path: "/a.md", line: 0, offset: 0 });
 * await routeGutterClick({ clickId: "gone", path: "/a.md", line: 0, offset: 0 });
 * @param message - The click as the host sent it.
 */
export async function routeGutterClick({ clickId, ...click }: GutterClickMessage) {
  try {
    await clicks.click({
      clickId,
      input: click
    });
  } catch (error) {
    console.error(`intellij-svelte: the onClick of a gutter icon failed: ${errorText(error)}`);
  }
}
