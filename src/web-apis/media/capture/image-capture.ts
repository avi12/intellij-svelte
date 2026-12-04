import { ideLink } from "#src/ide/connection.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { MediaStreamTrackKind, MediaStreamTrackState } from "#src/web-apis/media/enums.js";
import { mediaError, MediaErrorName } from "#src/web-apis/media/errors.js";

import { endTrack } from "./stream.ts";
import type { MediaStreamTrack } from "./stream.ts";

/**
 * The web's `ImageCapture` over a `getDisplayMedia` track: `takePhoto()` captures the shared screen or window now,
 * as a PNG. Nothing is captured between calls.
 *
 * @example
 * const stream = await navigator.mediaDevices.getDisplayMedia();
 * const [track] = stream.getVideoTracks();
 * const png = track && (await new ImageCapture(track).takePhoto());
 */
export class ImageCapture {
  readonly track: MediaStreamTrack;

  constructor(track: MediaStreamTrack) {
    if (track.kind !== MediaStreamTrackKind.VIDEO) {
      throw mediaError({
        name: MediaErrorName.NOT_SUPPORTED,
        message: "ImageCapture takes a video track, such as one of getDisplayMedia()"
      });
    }

    this.track = track;
  }

  /** The current picture of the track; it rejects once the track ended or its window closed. */
  async takePhoto() {
    const sourceId = this.track.getSettings().deviceId;
    const isOver = this.track.readyState === MediaStreamTrackState.ENDED || !sourceId;
    if (isOver) {
      throw mediaError({
        name: MediaErrorName.INVALID_STATE,
        message: "The track ended"
      });
    }

    const frame = await ideLink().sendMessage(MessageType.CAPTURE_DISPLAY, { sourceId });
    if (!frame) {
      endTrack(this.track);
      throw mediaError({
        name: MediaErrorName.INVALID_STATE,
        message: "The shared screen or window is gone"
      });
    }

    return new Blob([Buffer.from(frame.png, "base64")], { type: "image/png" });
  }
}
