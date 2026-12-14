// The window `documentPictureInPicture` hands out, and the host's reports on it.

import { z } from "zod";

import { ideLink } from "#src/ide/connection.js";
import { PictureInPictureMessageType } from "#src/protocol/areas/web/windows/picture-in-picture.js";

import { PictureInPictureEventType } from "./enums.ts";

/** The open window: `requestWindow` closes one before it makes the next. */
const openWindows = new Set<PictureInPictureWindow>();

/**
 * The floating window, shaped as the web's `Window` as far as a plugin can reach it: its page has a DOM of its own,
 * which hears `postMessage` as `message` events and answers with `intellijSvelte.postMessage`.
 *
 * @example
 *   pip.onmessage = ({ data }) => console.error(data);
 *   pip.postMessage({ title: "Build running" });
 *   pip.addEventListener("pagehide", () => console.error("closed"));
 */
export class PictureInPictureWindow extends EventTarget {
  closed = false;
  innerWidth: number;
  innerHeight: number;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onresize: ((event: Event) => void) | null = null;
  onpagehide: ((event: Event) => void) | null = null;
  private readonly release: () => void;

  constructor({ width, height, release }: { width: number; height: number; release: () => void }) {
    super();
    this.innerWidth = width;
    this.innerHeight = height;
    this.release = release;
    openWindows.add(this);
  }

  /** The open window, if any. */
  static get current() {
    const [open] = openWindows;
    return open ?? null;
  }

  /** Sends data to the page, which hears it as a `message` event on `window`. */
  postMessage(message: unknown) {
    if (!this.closed) {
      ideLink().notify(PictureInPictureMessageType.POST_PICTURE_IN_PICTURE_MESSAGE, {
        message: z.json().parse(JSON.parse(JSON.stringify(message ?? null)))
      });
    }
  }

  /** Closes the window. */
  close() {
    if (!this.closed) {
      ideLink().notify(PictureInPictureMessageType.CLOSE_PICTURE_IN_PICTURE);
      this.end();
    }
  }

  private end() {
    this.release();
    this.closed = true;
    openWindows.delete(this);
    const event = new Event("pagehide");
    this.onpagehide?.(event);
    this.dispatchEvent(event);
  }

  /** Hands a report of the host to the open window. */
  static report({
    type,
    message,
    width,
    height
  }: {
    type: PictureInPictureEventType;
    message: unknown;
    width: number;
    height: number;
  }) {
    const target = PictureInPictureWindow.current;
    if (!target) {
      return;
    }

    if (type === PictureInPictureEventType.CLOSED) {
      target.end();
      return;
    }

    if (type === PictureInPictureEventType.MESSAGE) {
      const event = new MessageEvent("message", { data: message });
      target.onmessage?.(event);
      target.dispatchEvent(event);
      return;
    }

    target.innerWidth = width;
    target.innerHeight = height;
    const event = new Event("resize");
    target.onresize?.(event);
    target.dispatchEvent(event);
  }
}
