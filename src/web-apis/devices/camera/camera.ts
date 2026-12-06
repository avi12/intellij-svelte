import { camerasSchema } from "#src/web-apis/devices/addon/exports.js";
import { devicesAddon, trackDevice } from "#src/web-apis/devices/addon/load.js";
import { callAddon, settleAddon } from "#src/web-apis/devices/core/errors.js";
import { MediaStreamTrack } from "#src/web-apis/media/capture/stream.js";
import { registerVideoSource } from "#src/web-apis/media/capture/video-source.js";
import type { VideoDevice, VideoRequest, VideoSource } from "#src/web-apis/media/capture/video-source.js";
import { MediaStreamTrackKind } from "#src/web-apis/media/enums.js";
import { mediaError, MediaErrorName } from "#src/web-apis/media/errors.js";
import { confirm } from "#src/web-apis/page/dialogs.js";

const DEFAULT_WIDTH = 1280;
const DEFAULT_HEIGHT = 720;
const NOT_SUPPORTED = "NotSupportedError";

function listCameras() {
  return camerasSchema.parse(callAddon(() => devicesAddon().listCameras()));
}

function chooseCamera({ cameras, request }: { cameras: readonly VideoDevice[]; request: VideoRequest }) {
  const wanted = cameras.find(camera => camera.id === request.deviceId);
  if (request.deviceId !== undefined && request.isDeviceRequired && !wanted) {
    throw mediaError({
      name: MediaErrorName.OVERCONSTRAINED,
      message: `No camera has the id '${request.deviceId}'`
    });
  }

  const [first] = cameras;
  const chosen = wanted ?? first;
  if (!chosen) {
    throw mediaError({
      name: MediaErrorName.NOT_FOUND,
      message: "No camera was found"
    });
  }

  return chosen;
}

const cameraSource: VideoSource = {
  list() {
    try {
      return listCameras().map(({ id, name }) => ({
        id,
        label: name
      }));
    } catch (error) {
      if (error instanceof DOMException && error.name === NOT_SUPPORTED) {
        return [];
      }

      throw error;
    }
  },
  async open(request) {
    const cameras = this.list();
    const camera = chooseCamera({
      cameras,
      request
    });
    const isAllowed = await confirm(`Allow this plugin to use the camera "${camera.label}"?`);
    if (!isAllowed) {
      throw mediaError({
        name: MediaErrorName.NOT_ALLOWED,
        message: "The user refused the camera"
      });
    }

    const handle = await settleAddon(() =>
      devicesAddon().openCamera(camera.id, request.width ?? DEFAULT_WIDTH, request.height ?? DEFAULT_HEIGHT)
    );
    const dispose = trackDevice(() => handle.close());
    return new MediaStreamTrack({
      kind: MediaStreamTrackKind.VIDEO,
      label: camera.label,
      settings: {
        deviceId: camera.id,
        width: handle.width,
        height: handle.height
      },
      frames: {
        next: after => settleAddon(() => handle.nextFrame(after))
      },
      release: dispose
    });
  },
  encodeJpeg({ picture, quality }) {
    return settleAddon(() => devicesAddon().encodeJpeg(picture.data, picture.width, picture.height, quality));
  }
};

/**
 * Lets `navigator.mediaDevices` list and open the machine's cameras: `enumerateDevices()` then shows `videoinput`,
 * and `getUserMedia({ video })` asks the user, then gives a video track that `ImageCapture`,
 * `MediaStreamTrackProcessor` and `MediaRecorder` read. Call it once, early; calling it again changes nothing. Only
 * Windows has a camera backend so far: elsewhere there are no cameras and `getUserMedia({ video })` rejects.
 *
 * @example
 *   import { enableCameras } from "intellij-svelte/web-apis/devices";
 *   enableCameras();
 *   const stream = await navigator.mediaDevices.getUserMedia({ video: true });
 */
export function enableCameras() {
  registerVideoSource(cameraSource);
}
