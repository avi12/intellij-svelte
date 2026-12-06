const BYTES_PER_PIXEL = 4;
const PNG_SIGNATURE = 0x89_50_4e_47;
const GIF_SIGNATURE = 0x47_49_46_38;
const JPEG_SIGNATURE = 0xff_d8;
const PNG_WIDTH_AT = 16;
const PNG_HEIGHT_AT = 20;
const GIF_WIDTH_AT = 6;
const GIF_HEIGHT_AT = 8;
const JPEG_FIRST_FRAME = 0xc0;
const JPEG_LAST_FRAME = 0xcf;
const JPEG_NOT_FRAMES: ReadonlySet<number> = new Set([0xc4, 0xc8, 0xcc]);
const JPEG_MARKER_LENGTH = 2;
const JPEG_HEIGHT_AFTER_MARKER = 5;
const JPEG_WIDTH_AFTER_MARKER = 7;
let lastImage = 0;

/** A name for one picture a canvas holds. */
export function nextImageId() {
  return ++lastImage;
}

function jpegSize(bytes: Buffer) {
  let at = JPEG_MARKER_LENGTH;
  while (at + JPEG_WIDTH_AFTER_MARKER < bytes.length) {
    const marker = bytes.readUInt8(at + 1);
    const isFrame = marker >= JPEG_FIRST_FRAME && marker <= JPEG_LAST_FRAME && !JPEG_NOT_FRAMES.has(marker);
    if (isFrame) {
      return {
        width: bytes.readUInt16BE(at + JPEG_WIDTH_AFTER_MARKER),
        height: bytes.readUInt16BE(at + JPEG_HEIGHT_AFTER_MARKER)
      };
    }

    at += JPEG_MARKER_LENGTH + bytes.readUInt16BE(at + JPEG_MARKER_LENGTH);
  }

  return null;
}

function sizeOf(bytes: Buffer) {
  const signature = bytes.length > PNG_HEIGHT_AT ? bytes.readUInt32BE(0) : 0;
  if (signature === PNG_SIGNATURE) {
    return {
      width: bytes.readUInt32BE(PNG_WIDTH_AT),
      height: bytes.readUInt32BE(PNG_HEIGHT_AT)
    };
  }

  if (signature === GIF_SIGNATURE) {
    return {
      width: bytes.readUInt16LE(GIF_WIDTH_AT),
      height: bytes.readUInt16LE(GIF_HEIGHT_AT)
    };
  }

  const isJpeg = signature !== 0 && bytes.readUInt16BE(0) === JPEG_SIGNATURE;
  return isJpeg ? jpegSize(bytes) : null;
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
 * The web's `createImageBitmap`, for a PNG, JPEG or GIF.
 *
 * @example
 *   const image = await createImageBitmap(blob);
 */
export async function createImageBitmap(source: Blob) {
  const bytes = Buffer.from(await source.arrayBuffer());
  const size = sizeOf(bytes);
  if (!size) {
    throw new DOMException("createImageBitmap reads PNG, JPEG and GIF files", "InvalidStateError");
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
