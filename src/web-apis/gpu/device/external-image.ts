// The web's queue.copyExternalImageToTexture, for the pictures this framework has: an ImageBitmap and an ImageData.

import { ImageBitmap, ImageData } from "#src/canvas/index.js";
import type { DeviceCore } from "#src/web-apis/gpu/core/device-core.js";
import { idOf } from "#src/web-apis/gpu/core/object.js";
import { extentOf, originOf } from "#src/web-apis/gpu/core/values.js";

const BYTES_PER_PIXEL = 4;

interface Picture {
  width: number;
  height: number;
  /** Red, green, blue and alpha bytes, row by row. */
  pixels: Uint8Array;
}

function pictureOf({ core, source }: { core: DeviceCore; source: unknown }): Picture {
  if (source instanceof ImageData) {
    return {
      width: source.width,
      height: source.height,
      pixels: new Uint8Array(source.data.buffer, source.data.byteOffset, source.data.byteLength)
    };
  }

  if (source instanceof ImageBitmap) {
    if (!source.base64) {
      throw new DOMException("The ImageBitmap is closed", "InvalidStateError");
    }

    // Decoded once, however often it is copied
    source.pixels ??= core.native.decodeImage(Buffer.from(source.base64, "base64"));

    if (source.pixels.length !== source.width * source.height * BYTES_PER_PIXEL) {
      throw new DOMException("The ImageBitmap's file is not the size it says", "InvalidStateError");
    }

    return {
      width: source.width,
      height: source.height,
      pixels: source.pixels
    };
  }

  throw new TypeError("copyExternalImageToTexture takes an ImageBitmap or an ImageData here");
}

/**
 * Writes a part of a picture into a texture, flipped or premultiplied as asked. Only sRGB pictures are known.
 *
 * @throws {DOMException} `NotSupportedError` for another color space, `OperationError` for a part outside of the
 *   picture.
 * @example
 *   copyExternalImage({ core, source: { source: bitmap }, destination: { texture }, copySize: [8, 8] });
 */
export function copyExternalImage({
  core,
  source,
  destination,
  copySize
}: {
  core: DeviceCore;
  source: GPUCopyExternalImageSourceInfo;
  destination: GPUCopyExternalImageDestInfo;
  copySize: GPUExtent3DStrict;
}) {
  if (destination.colorSpace && destination.colorSpace !== "srgb") {
    throw new DOMException(`intellij-svelte's WebGPU has no ${destination.colorSpace} pictures`, "NotSupportedError");
  }

  const { width: columns, height: rows, depthOrArrayLayers } = extentOf(copySize);
  const { x: left, y: top } = originOf(source.origin);
  const picture = pictureOf({
    core,
    source: source.source
  });
  const isOutside = left + columns > picture.width || top + rows > picture.height || depthOrArrayLayers !== 1;
  if (isOutside) {
    throw new DOMException("copyExternalImageToTexture: the part to copy is outside of the picture", "OperationError");
  }

  const descriptor = JSON.stringify({
    texture: idOf(destination.texture),
    mipLevel: destination.mipLevel,
    origin: originOf(destination.origin),
    aspect: destination.aspect,
    premultipliedAlpha: destination.premultipliedAlpha,
    flipY: source.flipY,
    sourceWidth: picture.width,
    sourceLeft: left,
    sourceTop: top,
    columns,
    rows
  });
  core.run(native => native.copyExternalImage(descriptor, picture.pixels));
}
