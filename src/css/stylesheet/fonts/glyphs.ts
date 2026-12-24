// The outlines of a WOFF2 font, which it holds in several streams that pack better than the table they were
// (https://www.w3.org/TR/WOFF2/#glyf_table_format).

import { FontReader, hasBit, longs, padded, words } from "./bytes.ts";
import { readTriplet } from "./triplets.ts";

const STREAM_COUNT = 7;
const COMPOSITE = -1;
// The bit of a flag that says the point is not on the curve
const OFF_CURVE = 128;
const HAS_OVERLAPS = 1;
const BITMAP_STEP = 32;
const BITS_PER_BYTE = 8;
const BOX_LENGTH = 8;
const GLYPH_STEP = 4;

// The flags of a point in the table a TrueType font has
const ON_CURVE = 0x01;
const X_IS_BYTE = 0x02;
const Y_IS_BYTE = 0x04;
const X_IS_SAME = 0x10;
const Y_IS_SAME = 0x20;
const OVERLAPS = 0x40;
const LARGEST_BYTE = 0xff;

// The flags of a part of a glyph made of others
const ARGUMENTS_ARE_WORDS = 0x0001;
const HAS_SCALE = 0x0008;
const HAS_MORE = 0x0020;
const HAS_TWO_SCALES = 0x0040;
const HAS_MATRIX = 0x0080;
const HAS_INSTRUCTIONS = 0x0100;

interface Point {
  readonly x: number;
  readonly y: number;
  readonly isOnCurve: boolean;
}

function boxOf(points: readonly Point[]) {
  let [left, bottom, right, top] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { x, y } of points) {
    left = Math.min(left, x);
    bottom = Math.min(bottom, y);
    right = Math.max(right, x);
    top = Math.max(top, y);
  }

  return words(points.length === 0 ? [0, 0, 0, 0] : [left, bottom, right, top]);
}

// One coordinate of a point: nothing when it is where the last one was, a byte when it is near
function coordinate({ delta, byteFlag, sameFlag }: { delta: number; byteFlag: number; sameFlag: number }) {
  if (delta === 0) {
    return {
      flag: sameFlag,
      bytes: Buffer.alloc(0)
    };
  }

  const distance = Math.abs(delta);
  if (distance <= LARGEST_BYTE) {
    return {
      flag: byteFlag | (delta > 0 ? sameFlag : 0),
      bytes: Buffer.from([distance])
    };
  }

  return {
    flag: 0,
    bytes: words([delta])
  };
}

function simpleGlyph({
  ends,
  points,
  instructions,
  box,
  hasOverlaps
}: {
  ends: readonly number[];
  points: readonly Point[];
  instructions: Buffer;
  box: Buffer;
  hasOverlaps: boolean;
}) {
  const flags: number[] = [];
  const [across, down]: [Buffer[], Buffer[]] = [[], []];
  let last = {
    x: 0,
    y: 0
  };
  for (const [index, point] of points.entries()) {
    const x = coordinate({
      delta: point.x - last.x,
      byteFlag: X_IS_BYTE,
      sameFlag: X_IS_SAME
    });
    const y = coordinate({
      delta: point.y - last.y,
      byteFlag: Y_IS_BYTE,
      sameFlag: Y_IS_SAME
    });
    const overlap = hasOverlaps && index === 0 ? OVERLAPS : 0;
    flags.push((point.isOnCurve ? ON_CURVE : 0) | x.flag | y.flag | overlap);
    across.push(x.bytes);
    down.push(y.bytes);
    last = point;
  }

  return Buffer.concat([
    words([ends.length]),
    box,
    words([...ends, instructions.length]),
    instructions,
    Buffer.from(flags),
    ...across,
    ...down
  ]);
}

// The parts of a glyph made of others, as they are written, and whether instructions follow them
function componentsOf(reader: FontReader) {
  const parts: Buffer[] = [];
  let hasInstructions = false;
  let hasMore = true;
  while (hasMore) {
    const head = reader.take(4);
    const flags = head.readUInt16BE(0);
    const argumentLength = (flags & ARGUMENTS_ARE_WORDS) === 0 ? 2 : 4;
    const scales: readonly (readonly [number, number])[] = [
      [HAS_SCALE, 2],
      [HAS_TWO_SCALES, 4],
      [HAS_MATRIX, 8]
    ];
    const [, scaleLength] = scales.find(([flag]) => (flags & flag) !== 0) ?? [0, 0];
    parts.push(head, reader.take(argumentLength + scaleLength));
    hasInstructions ||= (flags & HAS_INSTRUCTIONS) !== 0;
    hasMore = (flags & HAS_MORE) !== 0;
  }

  return {
    parts: Buffer.concat(parts),
    hasInstructions
  };
}

/** Reads the glyphs of the streams in turn. */
class GlyphStreams {
  readonly #contours: FontReader;
  readonly #counts: FontReader;
  readonly #flags: FontReader;
  readonly #triplets: FontReader;
  readonly #composites: FontReader;
  readonly #boxes: FontReader;
  readonly #instructions: FontReader;
  readonly #hasBox: Buffer;
  readonly #overlaps: Buffer | undefined;

  constructor({ reader, glyphCount, hasOverlaps }: { reader: FontReader; glyphCount: number; hasOverlaps: boolean }) {
    const lengths = Array.from({ length: STREAM_COUNT }, () => reader.uint32());
    const [contours, counts, flags, triplets, composites, boxes, instructions] = lengths.map(
      length => new FontReader(reader.take(length))
    );
    if (!contours || !counts || !flags || !triplets || !composites || !boxes || !instructions) {
      throw new RangeError("The font has too few streams of outlines");
    }

    this.#contours = contours;
    this.#counts = counts;
    this.#flags = flags;
    this.#triplets = triplets;
    this.#composites = composites;
    this.#hasBox = boxes.take(Math.ceil(glyphCount / BITMAP_STEP) * GLYPH_STEP);
    this.#boxes = boxes;
    this.#instructions = instructions;
    this.#overlaps = hasOverlaps ? reader.take(Math.ceil(glyphCount / BITS_PER_BYTE)) : undefined;
  }

  next(index: number) {
    const contourCount = this.#contours.int16();
    const isBoxed = hasBit({
      bits: this.#hasBox,
      index
    });
    if (contourCount === 0) {
      return Buffer.alloc(0);
    }

    return contourCount === COMPOSITE
      ? this.#composite()
      : this.#simple({
          contourCount,
          index,
          isBoxed
        });
  }

  #composite() {
    const { parts, hasInstructions } = componentsOf(this.#composites);
    const box = this.#boxes.take(BOX_LENGTH);
    if (!hasInstructions) {
      return Buffer.concat([words([COMPOSITE]), box, parts]);
    }

    const length = this.#triplets.short255();
    return Buffer.concat([words([COMPOSITE]), box, parts, words([length]), this.#instructions.take(length)]);
  }

  #simple({ contourCount, index, isBoxed }: { contourCount: number; index: number; isBoxed: boolean }) {
    const ends: number[] = [];
    let pointCount = 0;
    for (let contour = 0; contour < contourCount; contour += 1) {
      pointCount += this.#counts.short255();
      ends.push(pointCount - 1);
    }

    const points: Point[] = [];
    let [left, bottom] = [0, 0];
    for (let point = 0; point < pointCount; point += 1) {
      const flag = this.#flags.uint8();
      const { x, y } = readTriplet({
        flag: flag % OFF_CURVE,
        reader: this.#triplets
      });
      left += x;
      bottom += y;
      points.push({
        x: left,
        y: bottom,
        isOnCurve: flag < OFF_CURVE
      });
    }

    const instructions = this.#instructions.take(this.#triplets.short255());
    return simpleGlyph({
      ends,
      points,
      instructions,
      box: isBoxed ? this.#boxes.take(BOX_LENGTH) : boxOf(points),
      hasOverlaps:
        this.#overlaps !== undefined &&
        hasBit({
          bits: this.#overlaps,
          index
        })
    });
  }
}

/**
 * The outlines of a font from the streams a WOFF2 file holds them in.
 *
 * @param bytes - The table as the file has it.
 * @returns The tables it was before, and the left edge of each glyph.
 * @example
 *   const { glyf, loca } = readOutlines(bytes);
 */
export function readOutlines(bytes: Buffer) {
  const reader = new FontReader(bytes);
  reader.uint16();
  const options = reader.uint16();
  const glyphCount = reader.uint16();
  const isLong = reader.uint16() !== 0;
  const streams = new GlyphStreams({
    reader,
    glyphCount,
    hasOverlaps: (options & HAS_OVERLAPS) !== 0
  });
  const glyphs: Buffer[] = [];
  const offsets = [0];
  const leftEdges: number[] = [];
  let offset = 0;
  for (let index = 0; index < glyphCount; index += 1) {
    const glyph = padded({
      bytes: streams.next(index),
      step: GLYPH_STEP
    });
    glyphs.push(glyph);
    leftEdges.push(glyph.length === 0 ? 0 : glyph.readInt16BE(2));
    offset += glyph.length;
    offsets.push(offset);
  }

  return {
    glyf: Buffer.concat(glyphs),
    loca: isLong ? longs(offsets) : words(offsets.map(place => place / 2)),
    leftEdges
  };
}
