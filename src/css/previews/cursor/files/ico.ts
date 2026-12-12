import { decodePng, isPng } from "#src/css/previews/cursor/files/png.js";
import type { Raster } from "#src/css/previews/cursor/files/png.js";

const ENTRY_SIZE = 16;
const HEADER_SIZE = 6;
const RGBA_CHANNELS = 4;
const RGB_CHANNELS = 3;
const FULL_SIZE = 256;
const ROW_ALIGNMENT = 4;
const ALIGNMENT_BITS = 32;
const BYTE_BITS = 8;
const OPAQUE = 255;
const ICON_TYPE = 1;
const CURSOR_TYPE = 2;
const BITS_AT = 14;
const COMPRESSION_AT = 16;
const COLORS_AT = 32;
const HEIGHT_AT = 8;
const WIDTH_AT = 4;
const HOTSPOT_X_AT = 4;
const HOTSPOT_Y_AT = 6;
const SIZE_AT = 8;
const OFFSET_AT = 12;
const RIFF_HEADER = 12;
const CHUNK_HEAD = 8;
const FOURCC = 4;
const SUPPORTED_DEPTHS = [1, 4, 8, 24, 32];

/** A cursor or icon picture and, for a cursor, the point of it that is the pointer. */
export interface IconPicture extends Raster {
  hotspot:
    | {
        x: number;
        y: number;
      }
    | undefined;
}

function paletteOf({ dib, headerSize, bits }: { dib: Buffer; headerSize: number; bits: number }) {
  if (bits > BYTE_BITS) {
    return [];
  }

  const count = dib.readUInt32LE(COLORS_AT) || 2 ** bits;
  return Array.from({ length: count }, (_unused, index) => {
    const pos = headerSize + index * RGBA_CHANNELS;
    return [dib[pos + 2] ?? 0, dib[pos + 1] ?? 0, dib[pos] ?? 0];
  });
}

function alphaOf({ dib, pos, bits, isMasked }: { dib: Buffer; pos: number; bits: number; isMasked: boolean }) {
  if (bits === ALIGNMENT_BITS) {
    return dib[pos + RGB_CHANNELS] ?? 0;
  }

  return isMasked ? 0 : OPAQUE;
}

function decodeDib(dib: Buffer) {
  const headerSize = dib.readUInt32LE(0);
  const width = dib.readInt32LE(WIDTH_AT);
  const height = dib.readInt32LE(HEIGHT_AT) / 2;
  const bits = dib.readUInt16LE(BITS_AT);
  const isSupported =
    dib.readUInt32LE(COMPRESSION_AT) === 0 && SUPPORTED_DEPTHS.includes(bits) && width > 0 && height > 0;
  if (!isSupported) {
    return undefined;
  }

  const palette = paletteOf({
    dib,
    headerSize,
    bits
  });
  const pixelStart = headerSize + palette.length * RGBA_CHANNELS;
  const rowBytes = Math.ceil((width * bits) / ALIGNMENT_BITS) * ROW_ALIGNMENT;
  const maskStart = pixelStart + rowBytes * height;
  const maskBytes = Math.ceil(width / ALIGNMENT_BITS) * ROW_ALIGNMENT;
  const rgba = Buffer.alloc(width * height * RGBA_CHANNELS);
  let hasAlpha = false;
  for (let row = 0; row < height; row++) {
    const source = height - 1 - row;
    const base = pixelStart + source * rowBytes;
    for (let column = 0; column < width; column++) {
      const out = (row * width + column) * RGBA_CHANNELS;
      const maskByte = dib[maskStart + source * maskBytes + Math.floor(column / BYTE_BITS)] ?? 0;
      const isMasked = ((maskByte >> (BYTE_BITS - 1 - (column % BYTE_BITS))) & 1) === 1;
      if (bits >= RGB_CHANNELS * BYTE_BITS) {
        const pos = base + column * (bits / BYTE_BITS);
        const alpha = alphaOf({
          dib,
          pos,
          bits,
          isMasked
        });
        rgba.set([dib[pos + 2] ?? 0, dib[pos + 1] ?? 0, dib[pos] ?? 0, alpha], out);
        hasAlpha ||= bits === ALIGNMENT_BITS && alpha > 0;
        continue;
      }

      const perByte = BYTE_BITS / bits;
      const shift = BYTE_BITS - bits * ((column % perByte) + 1);
      const index = ((dib[base + Math.floor(column / perByte)] ?? 0) >> shift) & (2 ** bits - 1);
      rgba.set([...(palette[index] ?? [0, 0, 0]), isMasked ? 0 : OPAQUE], out);
    }
  }

  const isWithoutAlpha = bits === ALIGNMENT_BITS && !hasAlpha;
  if (isWithoutAlpha) {
    for (let alpha = RGB_CHANNELS; alpha < rgba.length; alpha += RGBA_CHANNELS) {
      rgba[alpha] = OPAQUE;
    }
  }

  return {
    width,
    height,
    rgba
  } satisfies Raster;
}

function entriesOf({ bytes, isCursor }: { bytes: Buffer; isCursor: boolean }) {
  return Array.from({ length: bytes.readUInt16LE(HOTSPOT_X_AT) }, (_unused, index) => {
    const pos = HEADER_SIZE + index * ENTRY_SIZE;
    return {
      area: (bytes[pos] || FULL_SIZE) * (bytes[pos + 1] || FULL_SIZE),
      hotspot: isCursor
        ? {
            x: bytes.readUInt16LE(pos + HOTSPOT_X_AT),
            y: bytes.readUInt16LE(pos + HOTSPOT_Y_AT)
          }
        : undefined,
      size: bytes.readUInt32LE(pos + SIZE_AT),
      offset: bytes.readUInt32LE(pos + OFFSET_AT)
    };
  }).filter(entry => entry.offset + entry.size <= bytes.length);
}

/** The largest picture of an `.ico` or `.cur` file; undefined for a file that is neither or a form not supported. */
export function decodeIcon(bytes: Buffer) {
  const type = bytes.length >= HEADER_SIZE ? bytes.readUInt16LE(2) : 0;
  const isIcon =
    bytes.length >= HEADER_SIZE && bytes.readUInt16LE(0) === 0 && (type === ICON_TYPE || type === CURSOR_TYPE);
  if (!isIcon) {
    return undefined;
  }

  const best = entriesOf({
    bytes,
    isCursor: type === CURSOR_TYPE
  }).toSorted((first, second) => second.area - first.area)[0];
  if (best === undefined) {
    return undefined;
  }

  const data = bytes.subarray(best.offset, best.offset + best.size);
  const raster = isPng(data) ? decodePng(data) : decodeDib(data);
  return raster === undefined
    ? undefined
    : {
        ...raster,
        hotspot: best.hotspot
      };
}

function firstIconOf({ bytes, start, end }: { bytes: Buffer; start: number; end: number }) {
  for (let offset = start; offset + CHUNK_HEAD <= end;) {
    const type = bytes.toString("latin1", offset, offset + FOURCC);
    const size = bytes.readUInt32LE(offset + FOURCC);
    const body = offset + CHUNK_HEAD;
    if (type === "icon") {
      return bytes.subarray(body, body + size);
    }

    const isList = type === "LIST";
    if (isList) {
      offset = body + FOURCC;
      continue;
    }

    offset = body + size + (size % 2);
  }
  return undefined;
}

/** The first frame of an animated cursor (`.ani`); undefined for a file that is not one. */
export function decodeAnimatedCursor(bytes: Buffer) {
  const isAni =
    bytes.length > RIFF_HEADER &&
    bytes.toString("latin1", 0, FOURCC) === "RIFF" &&
    bytes.toString("latin1", CHUNK_HEAD, RIFF_HEADER) === "ACON";
  if (!isAni) {
    return undefined;
  }

  const frame = firstIconOf({
    bytes,
    start: RIFF_HEADER,
    end: bytes.length
  });
  return frame === undefined ? undefined : decodeIcon(frame);
}
