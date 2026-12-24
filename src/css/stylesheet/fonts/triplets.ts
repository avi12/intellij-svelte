// How a WOFF2 font writes where a point is: a flag that says how far it may be from the last one and how many bytes say
// how far it is (https://www.w3.org/TR/WOFF2/#triplet_decoding).

import type { FontReader } from "./bytes.ts";

const BYTE_VALUES = 256;

/** Flags that write a distance the same way. */
interface FlagGroup {
  /** The first of them. */
  readonly first: number;
  readonly byteCount: number;
  /** How many bits of those bytes are the distance across, and how many the one up. */
  readonly xBits: number;
  readonly yBits: number;
  /** The least distance, and how much more each step of the flag adds. */
  readonly least: number;
  readonly step: number;
  /** After how many flags the distance across takes a step, and after how many the one up. */
  readonly xEvery: number;
  readonly yEvery: number;
}

const GROUPS: readonly FlagGroup[] = [
  {
    first: 124,
    byteCount: 4,
    xBits: 16,
    yBits: 16,
    least: 0,
    step: 0,
    xEvery: 4,
    yEvery: 4
  },
  {
    first: 120,
    byteCount: 3,
    xBits: 12,
    yBits: 12,
    least: 0,
    step: 0,
    xEvery: 4,
    yEvery: 4
  },
  {
    first: 84,
    byteCount: 2,
    xBits: 8,
    yBits: 8,
    least: 1,
    step: 256,
    xEvery: 12,
    yEvery: 4
  },
  {
    first: 20,
    byteCount: 1,
    xBits: 4,
    yBits: 4,
    least: 1,
    step: 16,
    xEvery: 16,
    yEvery: 4
  },
  {
    first: 10,
    byteCount: 1,
    xBits: 8,
    yBits: 0,
    least: 0,
    step: 256,
    xEvery: 2,
    yEvery: 2
  },
  {
    first: 0,
    byteCount: 1,
    xBits: 0,
    yBits: 8,
    least: 0,
    step: 256,
    xEvery: 10,
    yEvery: 2
  }
];

function signed({ distance, isAhead }: { distance: number; isAhead: boolean }) {
  return isAhead ? distance : -distance;
}

/**
 * How far a point is from the one before it.
 *
 * @param options - The point's flag, without the bit that says whether it is on the curve, and what its bytes are read from.
 * @returns The distance across and up, in the units of the font.
 * @example
 *   const { x, y } = readTriplet({ flag, reader });
 */
export function readTriplet({ flag, reader }: { flag: number; reader: FontReader }) {
  const group = GROUPS.find(({ first }) => flag >= first);
  if (!group) {
    throw new RangeError("The font has a point with no place");
  }

  const { first, byteCount, xBits, yBits, least, step, xEvery, yEvery } = group;
  const index = flag - first;
  let packed = 0;
  for (let count = 0; count < byteCount; count += 1) {
    packed = packed * BYTE_VALUES + reader.uint8();
  }

  const across = least + Math.floor(index / xEvery) * step + Math.floor(packed / 2 ** yBits);
  const upward = least + Math.floor((index % xEvery) / yEvery) * step + (packed % 2 ** yBits);
  const isFirstAhead = flag % 2 === 1;
  const isSecondAhead = Math.floor(flag / 2) % 2 === 1;
  return {
    x:
      xBits === 0
        ? 0
        : signed({
            distance: across,
            isAhead: isFirstAhead
          }),
    y:
      yBits === 0
        ? 0
        : signed({
            distance: upward,
            isAhead: xBits === 0 ? isFirstAhead : isSecondAhead
          })
  };
}
