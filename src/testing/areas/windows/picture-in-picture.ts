import { PictureInPictureMessageType } from "#src/protocol/areas/web/windows/picture-in-picture.js";
import type { FakeAreaContext } from "#src/testing/areas/runtime/context.js";
import { PictureInPictureEventType } from "#src/web-apis/picture-in-picture/enums.js";

/** The fake IDE for documentPictureInPicture: it records what was loaded; no window is ever shown. */
export function pictureInPictureFake({ host, settle }: FakeAreaContext) {
  const loadedWindows: {
    url: string;
    width: number;
    height: number;
  }[] = [];
  const closedWindows: true[] = [];
  let failure: Error | null = null;
  host.onMessage(PictureInPictureMessageType.OPEN_PICTURE_IN_PICTURE, ({ data }) => {
    if (failure) {
      throw failure;
    }

    loadedWindows.push(data);
  });
  host.onMessage(PictureInPictureMessageType.CLOSE_PICTURE_IN_PICTURE, () => {
    closedWindows.push(true);
  });
  host.onMessage(PictureInPictureMessageType.POST_PICTURE_IN_PICTURE_MESSAGE, () => {});

  return {
    /** Every load of the floating window's page, in order. */
    loadedWindows,
    /** One entry for each time the plugin closed the window. */
    closedWindows,
    /**
     * What opening the window fails with from now on, such as a `CapabilityUnavailableError` for an IDE without a
     * browser; `null` lets it open.
     */
    failWindow(next: Error | null) {
      failure = next;
    },
    /** The user closes the window. */
    async closeWindowByHand() {
      await host.sendMessage(PictureInPictureMessageType.PICTURE_IN_PICTURE_EVENT, {
        type: PictureInPictureEventType.CLOSED,
        message: null,
        width: 0,
        height: 0
      });
      await settle();
    }
  };
}
