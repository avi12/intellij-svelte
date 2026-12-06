import type { MediaStreamTrack } from "./stream.ts";
import type { VideoChunk } from "./video-frames.ts";

/** A camera as a source lists it. */
export interface VideoDevice {
  readonly id: string;
  readonly label: string;
}

/** What opening a camera asks for. */
export interface VideoRequest {
  /** A camera from `list()`, or the first one. */
  readonly deviceId: string | undefined;
  /** Whether no other camera will do. */
  readonly isDeviceRequired: boolean;
  readonly width: number | undefined;
  readonly height: number | undefined;
}

/** Where `navigator.mediaDevices` gets cameras: the optional devices module registers one. */
export interface VideoSource {
  list(): readonly VideoDevice[];
  /** Asks the user, then opens the camera as a live video track. */
  open(request: VideoRequest): Promise<MediaStreamTrack>;
  /** Writes a picture as a JPEG of `quality` 1 to 100, off the JavaScript thread. */
  encodeJpeg(args: {
    picture: Pick<VideoChunk, "data" | "width" | "height">;
    quality: number;
  }): Promise<Uint8Array<ArrayBuffer>>;
}

let current: VideoSource | undefined;

/**
 * Makes `source` the camera of `getUserMedia({ video })` and `enumerateDevices()`; `enableCameras()` of the devices
 * module does it.
 *
 * @example
 *   registerVideoSource({ list: () => [], open: async () => track });
 */
export function registerVideoSource(source: VideoSource) {
  current = source;
}

/** The registered camera source, or `undefined` until `enableCameras()` ran. */
export function videoSource() {
  return current;
}
