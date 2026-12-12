import { deflateSync, inflateSync } from "node:zlib";

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const RGBA_CHANNELS = 4;
const RGB_CHANNELS = 3;
const FIELD = 4;
const CHUNK_HEAD = 8;
const CHUNK_OVERHEAD = 12;
const HEADER_LENGTH = 13;
const HEIGHT_AT = 4;
const DEPTH_AT = 8;
const COLOR_TYPE_AT = 9;
const INTERLACE_AT = 12;
const BYTE = 0xff;
const BYTE_BITS = 8;
const OPAQUE = 255;
const WORD_MAX = 0xff_ff_ff_ff;
const CRC_POLYNOMIAL = 0xed_b8_83_20;
const TABLE_SIZE = 256;
const FILTER_AVERAGE = 3;
const FILTER_PAETH = 4;

const GRAY = 0;
const TRUECOLOR = 2;
const INDEXED = 3;
const GRAY_ALPHA = 4;
const TRUECOLOR_ALPHA = 6;

const CRC_TABLE = Uint32Array.from({ length: TABLE_SIZE }, (_unused, index) => {
  let value = index;
  for (let bit = 0; bit < BYTE_BITS; bit++) {
    value = value % 2 === 1 ? CRC_POLYNOMIAL ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

const CHANNELS_BY_COLOR_TYPE = new Map([
  [GRAY, 1],
  [TRUECOLOR, RGB_CHANNELS],
  [INDEXED, 1],
  [GRAY_ALPHA, 2],
  [TRUECOLOR_ALPHA, RGBA_CHANNELS]
]);

/** A picture as 8-bit RGBA rows, top to bottom. */
export interface Raster {
  width: number;
  height: number;
  rgba: Buffer;
}

/** Whether the bytes start like a PNG file. */
export function isPng(bytes: Buffer) {
  return bytes.length >= SIGNATURE.length && bytes.subarray(0, SIGNATURE.length).equals(SIGNATURE);
}

function crcOf(bytes: Buffer) {
  let crc = WORD_MAX;
  for (const byte of bytes) {
    crc = (CRC_TABLE[(crc ^ byte) & BYTE] ?? 0) ^ (crc >>> BYTE_BITS);
  }
  return (crc ^ WORD_MAX) >>> 0;
}

function chunk({ type, data }: { type: string; data: Buffer }) {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const out = Buffer.alloc(body.length + CHUNK_HEAD);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, FIELD);
  out.writeUInt32BE(crcOf(body), FIELD + body.length);
  return out;
}

/** The PNG file of a raster. */
export function encodePng({ width, height, rgba }: Raster) {
  const header = Buffer.alloc(HEADER_LENGTH);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, HEIGHT_AT);
  header[DEPTH_AT] = BYTE_BITS;
  header[COLOR_TYPE_AT] = TRUECOLOR_ALPHA;
  const stride = width * RGBA_CHANNELS;
  const rows = Buffer.alloc((stride + 1) * height);
  for (let row = 0; row < height; row++) {
    rgba.copy(rows, row * (stride + 1) + 1, row * stride, (row + 1) * stride);
  }
  return Buffer.concat([
    SIGNATURE,
    chunk({
      type: "IHDR",
      data: header
    }),
    chunk({
      type: "IDAT",
      data: deflateSync(rows)
    }),
    chunk({
      type: "IEND",
      data: Buffer.alloc(0)
    })
  ]);
}

function paeth({ left, above, upLeft }: { left: number; above: number; upLeft: number }) {
  const estimate = left + above - upLeft;
  const toLeft = Math.abs(estimate - left);
  const toAbove = Math.abs(estimate - above);
  const toUpLeft = Math.abs(estimate - upLeft);
  const isLeftNearest = toLeft <= toAbove && toLeft <= toUpLeft;
  if (isLeftNearest) {
    return left;
  }

  return toAbove <= toUpLeft ? above : upLeft;
}

function unfilter({ data, stride, height, step }: { data: Buffer; stride: number; height: number; step: number }) {
  const out = Buffer.alloc(stride * height);
  for (let row = 0; row < height; row++) {
    const filter = data[row * (stride + 1)] ?? 0;
    for (let column = 0; column < stride; column++) {
      const raw = data[row * (stride + 1) + 1 + column] ?? 0;
      const hasLeft = column >= step;
      const hasAbove = row > 0;
      const left = hasLeft ? (out[row * stride + column - step] ?? 0) : 0;
      const above = hasAbove ? (out[(row - 1) * stride + column] ?? 0) : 0;
      const upLeft = hasLeft && hasAbove ? (out[(row - 1) * stride + column - step] ?? 0) : 0;
      const predictors = new Map([
        [1, left],
        [2, above],
        [FILTER_AVERAGE, (left + above) >> 1],
        [
          FILTER_PAETH,
          paeth({
            left,
            above,
            upLeft
          })
        ]
      ]);
      out[row * stride + column] = (raw + (predictors.get(filter) ?? 0)) & BYTE;
    }
  }
  return out;
}

function pixelOf({
  pixels,
  offset,
  colorType,
  palette
}: {
  pixels: Buffer;
  offset: number;
  colorType: number;
  palette: {
    colors: Buffer;
    alphas: Buffer;
  };
}) {
  function channel(index: number) {
    return pixels[offset + index] ?? 0;
  }

  if (colorType === GRAY) {
    return [channel(0), channel(0), channel(0), OPAQUE];
  }

  if (colorType === TRUECOLOR) {
    return [channel(0), channel(1), channel(2), OPAQUE];
  }

  if (colorType === GRAY_ALPHA) {
    return [channel(0), channel(0), channel(0), channel(1)];
  }

  if (colorType === INDEXED) {
    const index = channel(0) * RGB_CHANNELS;
    return [
      palette.colors[index] ?? 0,
      palette.colors[index + 1] ?? 0,
      palette.colors[index + 2] ?? 0,
      palette.alphas[channel(0)] ?? OPAQUE
    ];
  }

  return [channel(0), channel(1), channel(2), channel(RGB_CHANNELS)];
}

function chunksOf(bytes: Buffer) {
  const parts = new Map<string, Buffer[]>();
  for (let offset = SIGNATURE.length; offset + CHUNK_HEAD <= bytes.length;) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString("latin1", offset + FIELD, offset + CHUNK_HEAD);
    parts.set(type, [...(parts.get(type) ?? []), bytes.subarray(offset + CHUNK_HEAD, offset + CHUNK_HEAD + length)]);
    offset += length + CHUNK_OVERHEAD;
  }
  return parts;
}

/** The raster of a non-interlaced 8-bit PNG; undefined for any other kind. */
export function decodePng(bytes: Buffer) {
  if (!isPng(bytes)) {
    return undefined;
  }

  const parts = chunksOf(bytes);
  const header = parts.get("IHDR")?.[0];
  if (header === undefined) {
    return undefined;
  }

  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(HEIGHT_AT);
  const colorType = header[COLOR_TYPE_AT] ?? -1;
  const channels = CHANNELS_BY_COLOR_TYPE.get(colorType);
  const isSupported = channels !== undefined && header[DEPTH_AT] === BYTE_BITS && header[INTERLACE_AT] === 0;
  if (!isSupported) {
    return undefined;
  }

  const pixels = unfilter({
    data: inflateSync(Buffer.concat(parts.get("IDAT") ?? [])),
    stride: width * channels,
    height,
    step: channels
  });
  const palette = {
    colors: parts.get("PLTE")?.[0] ?? Buffer.alloc(0),
    alphas: parts.get("tRNS")?.[0] ?? Buffer.alloc(0)
  };
  const rgba = Buffer.alloc(width * height * RGBA_CHANNELS);
  for (let index = 0; index < width * height; index++) {
    rgba.set(
      pixelOf({
        pixels,
        offset: index * channels,
        colorType,
        palette
      }),
      index * RGBA_CHANNELS
    );
  }
  return {
    width,
    height,
    rgba
  } satisfies Raster;
}
