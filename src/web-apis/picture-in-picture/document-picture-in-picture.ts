// documentPictureInPicture: a window that stays above the others, showing a page the plugin ships.

import type { WebViewPermission } from "#src/components/widget/props/display.js";
import { ideLink } from "#src/ide/connection.js";
import { holdUntilStop } from "#src/ide/session.js";
import { PictureInPictureMessageType } from "#src/protocol/areas/web/windows/picture-in-picture.js";
import { pageSource, reloadOnEdit } from "#src/web-apis/offscreen/page-source.js";

import { PictureInPictureWindow } from "./floating-window.ts";

const DEFAULT_WIDTH = 360;
const DEFAULT_HEIGHT = 240;

/** What `requestWindow` takes. */
export interface DocumentPictureInPictureOptions {
  /** The page to show: a plugin cannot fill the window's DOM from Node. A name of `public/`, a path or a URL. */
  readonly url: string;
  readonly width?: number;
  readonly height?: number;
  readonly title?: string;
  /** What the page may use of the machine, as `<WebView allow>`: nothing when left out. */
  readonly allow?: WebViewPermission | readonly WebViewPermission[];
}

/** The event of `onenter`, which carries the window. */
export class DocumentPictureInPictureEvent extends Event {
  readonly window: PictureInPictureWindow;

  constructor(opened: PictureInPictureWindow) {
    super("enter");
    this.window = opened;
  }
}

class DocumentPictureInPicture extends EventTarget {
  onenter: ((event: DocumentPictureInPictureEvent) => void) | null = null;

  /** The open window, or `null`. */
  get window() {
    return PictureInPictureWindow.current;
  }

  /**
   * Opens the always-on-top window, closing an open one first. Under `dev`, an edit of the page loads it again. Rejects
   * with a `CapabilityUnavailableError` in an IDE that has no built-in browser, such as Android Studio.
   *
   * @example
   *   const pip = await documentPictureInPicture.requestWindow({ url: "timer.html", width: 240, height: 120 });
   */
  async requestWindow({
    url,
    width = DEFAULT_WIDTH,
    height = DEFAULT_HEIGHT,
    title = "",
    allow = []
  }: DocumentPictureInPictureOptions) {
    this.window?.close();
    const { address, file } = pageSource(url);
    const request = {
      url: address,
      allow: typeof allow === "string" ? [allow] : [...allow],
      width,
      height,
      title
    };
    function load() {
      return ideLink().sendMessage(PictureInPictureMessageType.OPEN_PICTURE_IN_PICTURE, request);
    }

    const stopWatching = reloadOnEdit({
      file,
      reload() {
        load().catch((error: unknown) => console.error(error));
      }
    });
    const letGo = holdUntilStop(() => this.window?.close());
    const opened = new PictureInPictureWindow({
      width,
      height,
      release() {
        stopWatching();
        letGo();
      }
    });
    try {
      await load();
    } catch (error) {
      opened.close();
      throw error;
    }

    const event = new DocumentPictureInPictureEvent(opened);
    this.onenter?.(event);
    this.dispatchEvent(event);
    return opened;
  }
}

/**
 * The web's `documentPictureInPicture`.
 *
 * @example
 *   const pip = await documentPictureInPicture.requestWindow({ url: "timer.html" });
 *   pip.postMessage({ seconds: 25 * 60 });
 */
export const documentPictureInPicture = new DocumentPictureInPicture();
