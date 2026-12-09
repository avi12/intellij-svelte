import type { WindowState } from "#src/protocol/areas/web/data/files.js";

import { DocumentVisibilityState } from "./enums.ts";

const VISIBILITY_CHANGE = "visibilitychange";
const FOCUS = "focus";
const BLUR = "blur";

class IdeDocument extends EventTarget {
  onvisibilitychange: ((event: Event) => void) | null = null;
  private state: WindowState = {
    isFocused: true,
    isVisible: true
  };

  constructor() {
    super();
    this.addEventListener(VISIBILITY_CHANGE, event => this.onvisibilitychange?.(event));
  }

  get visibilityState() {
    return this.state.isVisible ? DocumentVisibilityState.VISIBLE : DocumentVisibilityState.HIDDEN;
  }

  get hidden() {
    return !this.state.isVisible;
  }

  hasFocus() {
    return this.state.isFocused;
  }

  /** Takes the host's report and fires what changed. */
  apply(next: WindowState) {
    const { isFocused, isVisible } = this.state;
    this.state = next;

    if (next.isVisible !== isVisible) {
      this.dispatchEvent(new Event(VISIBILITY_CHANGE));
    }

    if (next.isFocused !== isFocused) {
      this.dispatchEvent(new Event(next.isFocused ? FOCUS : BLUR));
    }
  }
}

/**
 * The part of the web's `document` an IDE has: `visibilityState`, `hidden`, `hasFocus()` and the
 * `visibilitychange`, `focus` and `blur` events. Imported, not global: the plugin has no page.
 *
 * @example
 *   import { document } from "intellij-svelte/web-apis";
 *   document.addEventListener("visibilitychange", () => console.error(document.visibilityState));
 */
export const document = new IdeDocument();
