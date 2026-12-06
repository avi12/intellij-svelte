const WORD = 4;
const CHUNK_HEADER_BYTES = 8;
const FRAME_RATE_SCALE = 1000;
const MICROSECONDS_PER_SECOND = 1_000_000;
const AVIF_HAS_INDEX = 0x10;
const AVIIF_KEYFRAME = 0x10;
const STREAM_HEADER_BYTES = 56;
const MAIN_HEADER_BYTES = 56;
const BITMAP_HEADER_BYTES = 40;
const INDEX_ENTRY_BYTES = 16;
const BITS_PER_PIXEL = 24;
const UNKNOWN_QUALITY = 0xffff_ffff;
const FRAME_CHUNK = "00dc";

/** A picture to write: one JPEG. */
export type JpegFrame = Uint8Array<ArrayBuffer>;

// One small block of bytes, which a Blob takes as it is
function joined(parts: readonly Uint8Array[]) {
  return new Uint8Array(Buffer.concat(parts));
}

function fourcc(text: string) {
  return Buffer.from(text, "ascii");
}

function words(values: readonly number[]) {
  const bytes = Buffer.alloc(values.length * WORD);
  for (const [index, value] of values.entries()) {
    bytes.writeUInt32LE(value >>> 0, index * WORD);
  }

  return bytes;
}

// A chunk header: its id and the size of what follows
function chunkHeader({ id, size }: { id: string; size: number }) {
  return joined([fourcc(id), words([size])]);
}

function list({ type, size }: { type: string; size: number }) {
  return joined([fourcc("LIST"), words([size]), fourcc(type)]);
}

function byteLength(parts: readonly Uint8Array[]) {
  let total = 0;
  for (const part of parts) {
    total += part.length;
  }

  return total;
}

function paddedLength(length: number) {
  return length + (length % 2);
}

/**
 * Writes JPEG pictures as a Motion JPEG AVI, which players open without a codec. The parts are for `new Blob(parts)`:
 * the pictures are not copied.
 *
 * @example
 *   const parts = buildAvi({ frames, width: 640, height: 480, framesPerSecond: 15 });
 */
export function buildAvi({
  frames,
  width,
  height,
  framesPerSecond
}: {
  frames: readonly JpegFrame[];
  width: number;
  height: number;
  framesPerSecond: number;
}) {
  let largest = 0;
  for (const frame of frames) {
    largest = Math.max(largest, frame.length);
  }

  const rate = Math.max(1, Math.round(framesPerSecond * FRAME_RATE_SCALE));
  const streamList = [
    chunkHeader({
      id: "strh",
      size: STREAM_HEADER_BYTES
    }),
    fourcc("vids"),
    fourcc("MJPG"),
    words([0, 0, 0, FRAME_RATE_SCALE, rate, 0, frames.length, largest, UNKNOWN_QUALITY, 0, 0, width | (height << 16)]),
    chunkHeader({
      id: "strf",
      size: BITMAP_HEADER_BYTES
    }),
    words([BITMAP_HEADER_BYTES, width, height, 1 | (BITS_PER_PIXEL << 16)]),
    fourcc("MJPG"),
    words([width * height * 3, 0, 0, 0, 0])
  ];
  const streamBytes = byteLength(streamList);
  const mainHeader = [
    chunkHeader({
      id: "avih",
      size: MAIN_HEADER_BYTES
    }),
    words([
      Math.round(MICROSECONDS_PER_SECOND / framesPerSecond),
      Math.round(largest * framesPerSecond),
      0,
      AVIF_HAS_INDEX,
      frames.length,
      0,
      1,
      largest,
      width,
      height,
      0,
      0,
      0,
      0
    ])
  ];
  const headerListBytes = WORD + byteLength(mainHeader) + CHUNK_HEADER_BYTES + WORD + streamBytes;

  const index: Uint8Array<ArrayBuffer>[] = [];
  const moviParts: Uint8Array<ArrayBuffer>[] = [];
  let offset = WORD;
  for (const frame of frames) {
    const padding = Buffer.alloc(frame.length % 2);
    moviParts.push(
      chunkHeader({
        id: FRAME_CHUNK,
        size: frame.length
      }),
      frame,
      padding
    );
    index.push(fourcc(FRAME_CHUNK), words([AVIIF_KEYFRAME, offset, frame.length]));
    offset += CHUNK_HEADER_BYTES + paddedLength(frame.length);
  }

  const moviBytes = offset;
  const indexBytes = frames.length * INDEX_ENTRY_BYTES;
  const fileBytes =
    WORD + CHUNK_HEADER_BYTES + headerListBytes + CHUNK_HEADER_BYTES + moviBytes + CHUNK_HEADER_BYTES + indexBytes;
  return [
    joined([fourcc("RIFF"), words([fileBytes]), fourcc("AVI ")]),
    list({
      type: "hdrl",
      size: headerListBytes
    }),
    ...mainHeader,
    list({
      type: "strl",
      size: WORD + streamBytes
    }),
    ...streamList,
    list({
      type: "movi",
      size: moviBytes
    }),
    ...moviParts,
    chunkHeader({
      id: "idx1",
      size: indexBytes
    }),
    ...index
  ];
}
