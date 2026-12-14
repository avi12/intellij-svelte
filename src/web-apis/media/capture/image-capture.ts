import { ideLink } from "#src/ide/connection.js";
import { MediaMessageType } from "#src/protocol/areas/web/runtime/media.js";
import { MediaStreamTrackKind, MediaStreamTrackState } from "#src/web-apis/media/enums.js";
import { mediaError, MediaErrorName } from "#src/web-apis/media/errors.js";

import { encodePng, ImageData } from "./image-data.ts";
import { endTrack, hasVideoFrames, tapVideo } from "./stream.ts";
import type { MediaStreamTrack } from "./stream.ts";
import type { VideoChunk } from "./video-frames.ts";

function nextPicture(track: MediaStreamTrack) {
  return new Promise<VideoChunk>((resolve, reject) => {
    const untap = tapVideo({
      track,
      listener(chunk) {
        untap();

        if (chunk) {
          resolve(chunk);
          return;
        }

        reject(
          mediaError({
            name: MediaErrorName.INVALID_STATE,
            message: "The track ended"
          })
        );
      }
    });
  });
}

/**
 * The web's `ImageCapture` over a `getDisplayMedia` or camera track: `takePhoto()` captures the shared screen, window
 * or camera now, as a PNG, and `grabFrame()` (camera only) gives the picture as `ImageData`. Nothing is captured
 * between calls.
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

  /** The next picture of a camera track, as the pixels themselves; it rejects once the track ended. */
  async grabFrame() {
    if (!hasVideoFrames(this.track)) {
      throw mediaError({
        name: MediaErrorName.NOT_SUPPORTED,
        message: "grabFrame reads a camera track; use takePhoto for a shared screen"
      });
    }

    return new ImageData(await nextPicture(this.track));
  }

  /** The current picture of the track; it rejects once the track ended or its window closed. */
  async takePhoto() {
    if (hasVideoFrames(this.track)) {
      return new Blob([encodePng(await nextPicture(this.track))], { type: "image/png" });
    }

    const sourceId = this.track.getSettings().deviceId;
    const isOver = this.track.readyState === MediaStreamTrackState.ENDED || !sourceId;
    if (isOver) {
      throw mediaError({
        name: MediaErrorName.INVALID_STATE,
        message: "The track ended"
      });
    }

    const frame = await ideLink().sendMessage(MediaMessageType.CAPTURE_DISPLAY, { sourceId });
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
