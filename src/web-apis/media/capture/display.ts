import { ideLink } from "#src/ide/connection.js";
import { MediaSourceKind } from "#src/protocol/areas/web/runtime/media.js";
import { MediaMessageType } from "#src/protocol/areas/web/runtime/media.js";
import { MediaStreamTrackKind } from "#src/web-apis/media/enums.js";
import { mediaError, MediaErrorName } from "#src/web-apis/media/errors.js";

import { MediaStreamTrack } from "./stream.ts";

const CHOOSER_TITLE = "Share Your Screen";

/** Asks the user which screen or IDE window to share; the choice is the permission, as in a browser. */
export async function openDisplayTrack() {
  const source = await ideLink().sendMessage(MediaMessageType.CHOOSE_MEDIA_SOURCE, {
    kind: MediaSourceKind.DISPLAY,
    title: CHOOSER_TITLE
  });
  if (!source?.surface) {
    throw mediaError({
      name: MediaErrorName.NOT_ALLOWED,
      message: "The user did not choose anything to share"
    });
  }

  return new MediaStreamTrack({
    kind: MediaStreamTrackKind.VIDEO,
    label: source.label,
    settings: {
      deviceId: source.id,
      displaySurface: source.surface,
      width: source.width,
      height: source.height
    },
    // Nothing is held between frames: each one is captured when asked for
    release() {}
  });
}
