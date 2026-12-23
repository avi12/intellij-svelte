// chrome.offscreen: a hidden page of the IDE's browser, running a page the plugin ships.

import type { WebViewPermission } from "#src/components/widget/props/display.js";
import { ideLink } from "#src/ide/connection.js";
import { holdUntilStop } from "#src/ide/session.js";
import { errorMessage } from "#src/lib/errors.js";
import { OffscreenMessageType } from "#src/protocol/areas/web/windows/offscreen.js";

import { OffscreenReason } from "./enums.ts";
import { setDocumentOpen } from "./messaging.ts";
import { pageSource, reloadOnEdit } from "./page-source.ts";

/** What `chrome.offscreen.createDocument` takes. */
export interface CreateDocumentParameters {
  /** A page of `public/` (`"offscreen.html"`), an absolute path or a `file:` URL. */
  readonly url: string;
  /** Why the plugin needs the document; at least one. */
  readonly reasons: readonly OffscreenReason[];
  readonly justification: string;
  /** What the page may use of the machine, as `<WebView allow>`: nothing when left out. */
  readonly allow?: WebViewPermission | readonly WebViewPermission[];
}

let release: (() => void) | undefined;

function close() {
  release?.();
  release = undefined;
}

/**
 * `chrome.offscreen`: one hidden document with a DOM, a canvas, the camera, WebCodecs and Web Audio. Talk to it with
 * `runtime.sendMessage` and `runtime.onMessage`, which the page has too. Under `dev`, an edit of the page loads it again.
 *
 * @example
 *   await offscreen.createDocument({ url: "offscreen.html", reasons: ["BLOBS"], justification: "Draw thumbnails" });
 *   const thumbnail = await runtime.sendMessage<string>({ draw: "logo" });
 *   await offscreen.closeDocument();
 */
export const offscreen = {
  Reason: OffscreenReason,
  /**
   * Opens the document; rejects when one is open already, and with a
   * `NotSupportedError` `DOMException` when the page cannot be shown (Android Studio has no built-in browser).
   *
   * @example
   *   await offscreen.createDocument({ url: "o.html", reasons: ["USER_MEDIA"], justification: "Scan", allow: "camera" });
   */
  async createDocument({ url, reasons, justification, allow = [] }: CreateDocumentParameters) {
    const isExplained = reasons.length > 0 && justification !== "";
    if (!isExplained) {
      throw new TypeError("offscreen.createDocument needs at least one reason and a justification");
    }

    if (release) {
      throw new Error("Only a single offscreen document may be created.");
    }

    const { address, file } = pageSource(url);
    const request = {
      url: address,
      allow: typeof allow === "string" ? [allow] : [...allow]
    };
    function load() {
      return ideLink().sendMessage(OffscreenMessageType.OPEN_OFFSCREEN_DOCUMENT, request);
    }

    const stopWatching = reloadOnEdit({
      file,
      reload() {
        setDocumentOpen(true);
        load().catch((error: unknown) => console.error(error));
      }
    });
    const letGo = holdUntilStop(close);
    release = () => {
      letGo();
      stopWatching();
      setDocumentOpen(false);
      ideLink().notify(OffscreenMessageType.CLOSE_OFFSCREEN_DOCUMENT);
    };
    setDocumentOpen(true);
    try {
      await load();
    } catch (error) {
      close();
      throw new DOMException(errorMessage(error), "NotSupportedError");
    }
  },
  /**
   * Closes the document; rejects when none is open.
   *
   * @example
   *   await offscreen.closeDocument();
   */
  async closeDocument() {
    if (!release) {
      throw new Error("No current offscreen document.");
    }

    close();
  },
  /**
   * Whether the document is open.
   *
   * @example
   *   if (!(await offscreen.hasDocument())) await open();
   */
  async hasDocument() {
    return release !== undefined;
  }
};
