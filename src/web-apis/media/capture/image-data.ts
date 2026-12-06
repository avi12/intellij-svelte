import { crc32, deflateSync } from "node:zlib";

import type { VideoChunk } from "./video-frames.ts";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const BYTES_PER_PIXEL = 4;
const BIT_DEPTH = 8;
const COLOR_TYPE_RGBA = 6;
const UINT32_BYTES = 4;
const COMPRESSION_DEFLATE = 0;
const FILTER_METHOD_ADAPTIVE = 0;
const NOT_INTERLACED = 0;
const FILTER_NONE = 0;

/**
 * The web's `ImageData` of a camera picture: `data` shares the bytes of the picture, not a copy.
 *
 * @example
 *   const picture = await new ImageCapture(track).grabFrame();
 *   const [red = 0] = picture.data;
 */
export class ImageData {
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  readonly width: number;
  readonly height: number;
  readonly colorSpace = "srgb";

  constructor({ data, width, height }: Pick<VideoChunk, "data" | "width" | "height">) {
    this.data = new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength);
    this.width = width;
    this.height = height;
  }
}

function unsigned32(value: number) {
  const bytes = Buffer.alloc(UINT32_BYTES);
  bytes.writeUInt32BE(value);
  return bytes;
}

function pngChunk({ type, body }: { type: string; body: Uint8Array }) {
  const typed = Buffer.concat([Buffer.from(type, "ascii"), body]);
  return Buffer.concat([unsigned32(body.length), typed, unsigned32(crc32(typed))]);
}

/**
 * Writes a picture as a PNG.
 *
 * @example
 *   const png = encodePng({ data, width: 2, height: 1 });
 */
export function encodePng({ data, width, height }: Pick<VideoChunk, "data" | "width" | "height">) {
  const header = Buffer.concat([
    unsigned32(width),
    unsigned32(height),
    Buffer.from([BIT_DEPTH, COLOR_TYPE_RGBA, COMPRESSION_DEFLATE, FILTER_METHOD_ADAPTIVE, NOT_INTERLACED])
  ]);
  const rowBytes = width * BYTES_PER_PIXEL;
  // Each row is preceded by its filter byte
  const rows = Buffer.alloc((rowBytes + 1) * height);
  for (let row = 0; row < height; row++) {
    const start = row * (rowBytes + 1);
    rows[start] = FILTER_NONE;
    rows.set(data.subarray(row * rowBytes, (row + 1) * rowBytes), start + 1);
  }

  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk({
      type: "IHDR",
      body: header
    }),
    pngChunk({
      type: "IDAT",
      body: deflateSync(rows)
    }),
    pngChunk({
      type: "IEND",
      body: new Uint8Array()
    })
  ]);
}
