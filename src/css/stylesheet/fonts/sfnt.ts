// A TrueType or OpenType file from its tables, which is what Java reads a font from.

import { FontReader, longs, padded, words } from "./bytes.ts";

const HEADER_LENGTH = 12;
const RECORD_LENGTH = 16;
const TABLE_STEP = 4;
const TAG_LENGTH = 4;
const COUNT_AT = 4;

/** One table of a font. */
export interface FontTable {
  readonly tag: string;
  readonly bytes: Buffer;
}

function checksumOf(bytes: Buffer) {
  let sum = 0;
  for (let offset = 0; offset < bytes.length; offset += TABLE_STEP) {
    sum = (sum + bytes.readUInt32BE(offset)) >>> 0;
  }

  return sum;
}

/**
 * The file that holds some tables.
 *
 * @param options - What kind of font it is (the first four bytes of the file), and its tables in any order.
 * @returns The file's bytes.
 * @example
 *   const file = sfntOf({ flavor: 0x00010000, tables });
 */
export function sfntOf({ flavor, tables }: { flavor: number; tables: readonly FontTable[] }) {
  const sorted = tables.toSorted((left, right) => (left.tag < right.tag ? -1 : 1));
  const power = Math.floor(Math.log2(sorted.length));
  const range = 2 ** power * RECORD_LENGTH;
  const header = Buffer.concat([
    longs([flavor]),
    words([sorted.length, range, power, sorted.length * RECORD_LENGTH - range])
  ]);
  const records: Buffer[] = [];
  const bodies: Buffer[] = [];
  let offset = HEADER_LENGTH + sorted.length * RECORD_LENGTH;
  for (const { tag, bytes } of sorted) {
    const body = padded({
      bytes,
      step: TABLE_STEP
    });
    records.push(Buffer.from(tag, "latin1"), longs([checksumOf(body), offset, bytes.length]));
    bodies.push(body);
    offset += body.length;
  }

  return Buffer.concat([header, ...records, ...bodies]);
}

/**
 * The tables of a TrueType or OpenType file, by their tags.
 *
 * @param font - The file's bytes.
 * @returns Each table's bytes, which are those of the file and no copy.
 * @throws {RangeError} When the file ends too early.
 * @example
 *   const colors = tablesOf(font).get("COLR");
 */
export function tablesOf(font: Buffer) {
  const records = new FontReader(font, HEADER_LENGTH);
  const count = font.readUInt16BE(COUNT_AT);
  return new Map(
    Array.from({ length: count }, () => {
      const tag = records.take(TAG_LENGTH).toString("latin1");
      records.uint32();
      const offset = records.uint32();
      return [tag, font.subarray(offset, offset + records.uint32())] as const;
    })
  );
}
