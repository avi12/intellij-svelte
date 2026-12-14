import { runtimeAddon } from "#src/native-addon/current.js";

const BYTES_PER_PIXEL = 4;
let lastImage = 0;

/** A name for one picture a canvas holds. */
export function nextImageId() {
  return ++lastImage;
}

/**
 * The web's `ImageBitmap`: a picture `drawImage` takes. Its bytes cross to a canvas once, however often it is drawn.
 *
 * @example
 *   const logo = await createImageBitmap(new Blob([await readFile(runtime.getURL("logo.png"))]));
 *   context.drawImage(logo, 8, 8);
 */
export class ImageBitmap {
  readonly id: number;
  readonly width: number;
  readonly height: number;
  /** The picture's RGBA pixels, once something decoded the file; cleared by `close`. */
  pixels: Uint8Array | null = null;
  private data: string;

  constructor({ data, width, height }: { data: string; width: number; height: number }) {
    this.id = nextImageId();
    this.data = data;
    this.width = width;
    this.height = height;
  }

  /** The picture's file as base64; empty once closed. */
  get base64() {
    return this.data;
  }

  /** Lets go of the picture. */
  close() {
    this.data = "";
    this.pixels = null;
  }
}

/**
 * The web's `createImageBitmap`, for a PNG, JPEG, GIF, BMP, WebP, ICO or SVG with a size: the runtime addon reads the
 * size from the file's header.
 *
 * @example
 *   const image = await createImageBitmap(blob);
 */
export async function createImageBitmap(source: Blob) {
  const bytes = Buffer.from(await source.arrayBuffer());
  const size = runtimeAddon().imageSize?.(bytes);
  if (!size) {
    throw new DOMException(
      "createImageBitmap reads PNG, JPEG, GIF, BMP, WebP, ICO and sized SVG files; this one has no size in its " +
        "header, or the runtime addon is older than its picture sizer (rebuild it with `cargo build --release`)",
      "InvalidStateError"
    );
  }

  return new ImageBitmap({
    data: bytes.toString("base64"),
    ...size
  });
}

/**
 * The web's `ImageData`: four bytes (red, green, blue, alpha) per pixel.
 *
 * @example
 *   const pixels = new ImageData(2, 2);
 *   pixels.data.fill(255);
 */
export class ImageData {
  readonly colorSpace = "srgb";
  readonly data: Uint8ClampedArray<ArrayBuffer>;

  readonly width: number;
  readonly height: number;

  constructor(
    width: number,
    height: number,
    data: Uint8ClampedArray<ArrayBuffer> = new Uint8ClampedArray(width * height * BYTES_PER_PIXEL)
  ) {
    this.width = width;
    this.height = height;
    this.data = data;
  }

  /** The bytes of a rectangle of the picture, as the host takes them. */
  base64({ left, top, width, height }: { left: number; top: number; width: number; height: number }) {
    const { buffer, byteOffset, byteLength } = this.data;
    const bytes = Buffer.from(buffer, byteOffset, byteLength);
    const isWhole = width === this.width && height === this.height;
    if (isWhole) {
      return bytes.toString("base64");
    }

    const row = width * BYTES_PER_PIXEL;
    const part = Buffer.allocUnsafe(row * height);
    for (let line = 0; line < height; line++) {
      const start = ((top + line) * this.width + left) * BYTES_PER_PIXEL;
      bytes.copy(part, line * row, start, start + row);
    }

    return part.toString("base64");
  }
}
