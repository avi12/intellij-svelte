import path from "node:path";
import { fileURLToPath } from "node:url";

import { publicPath } from "#src/ide/public-files.js";
import { videoThumbnailSchema } from "#src/web-apis/devices/addon/exports.js";
import { devicesAddon } from "#src/web-apis/devices/addon/load.js";
import { settleAddon } from "#src/web-apis/devices/core/errors.js";

const MILLIS_PER_SECOND = 1000;
const DEFAULT_SIZE = 320;

/** What a video preview is asked for. */
export interface VideoPreviewOptions {
  /** The time of the picture in seconds from the start; the first frame by default. */
  at?: number;
  /** The most pixels the picture has on its longer side; 320 by default. */
  size?: number;
}

/** A video's thumbnail and what the system knows of the video. */
export interface VideoPreview {
  /** The thumbnail, as `{ png }` is passed wherever a picture is: a gutter icon, an inlay, a completion row. */
  image: { png: string };
  /** The thumbnail's size in pixels. */
  thumbnail: {
    width: number;
    height: number;
  };
  /** The video's size in pixels. */
  width: number;
  height: number;
  /** How long it plays, in seconds, when the decoder says. */
  duration?: number;
  /** The codec, such as `H.264`, when the decoder says. */
  codec?: string;
}

const warned = new Set<string>();

function filePath(file: string) {
  const local = file.startsWith("file:") ? fileURLToPath(file) : file;
  return path.isAbsolute(local) ? local : publicPath(local);
}

// The content decides how a file is read; a wrong extension is said once so the author can fix the name
function warnAboutExtension({ file, expected }: { file: string; expected: string }) {
  if (warned.has(file)) {
    return;
  }

  warned.add(file);
  const extension = path.extname(file).slice(1);
  console.warn(
    `The video "${file}" is named .${extension} but its content is .${expected}; the preview works from the content. Rename it to .${expected}.`
  );
}

/**
 * The thumbnail of a video file and its facts: the picture at a time (the first frame by default), the video's
 * size, length and codec. The system's own decoder reads the file off the editor's thread and the result is cached
 * until the file changes, so an edit of the video refreshes the preview. The kind of file is read from its
 * content, never its extension.
 *
 * @param file - An absolute path, a `file:` URL, or a path inside `public/`.
 * @param options - The time of the picture and its size.
 * @throws {DOMException} `NotSupportedError` naming the file when it is no video, or when the system has no decoder for it.
 * @example
 *   const { image, duration } = await videoPreview("clips/intro.mp4", { at: 2 });
 *   const mark = { icon: image, tooltip: `${duration} seconds` };
 */
export async function videoPreview(file: string, options: VideoPreviewOptions = {}) {
  const { size = DEFAULT_SIZE } = options;
  const seconds = options.at ?? 0;
  const resolved = filePath(file);
  const thumbnail = videoThumbnailSchema.parse(
    await settleAddon(() => devicesAddon().videoThumbnail(resolved, Math.round(seconds * MILLIS_PER_SECOND), size))
  );
  if (thumbnail.expectedExtension !== undefined) {
    warnAboutExtension({
      file: resolved,
      expected: thumbnail.expectedExtension
    });
  }

  return {
    image: {
      png: Buffer.from(thumbnail.png).toString("base64")
    },
    thumbnail: {
      width: thumbnail.width,
      height: thumbnail.height
    },
    width: thumbnail.videoWidth,
    height: thumbnail.videoHeight,
    ...(thumbnail.durationMillis === undefined ? {} : { duration: thumbnail.durationMillis / MILLIS_PER_SECOND }),
    ...(thumbnail.codec === undefined ? {} : { codec: thumbnail.codec })
  } satisfies VideoPreview;
}

/**
 * The picture of a video as `{ png }`: what an image is everywhere a plugin passes one.
 *
 * @param file - An absolute path, a `file:` URL, or a path inside `public/`.
 * @param options - The time of the picture and its size.
 * @example
 *   const icon = await videoImage("clips/intro.mp4");
 *   const mark = { icon, tooltip: "intro.mp4" };
 */
export async function videoImage(file: string, options: VideoPreviewOptions = {}) {
  const { image } = await videoPreview(file, options);
  return image;
}
