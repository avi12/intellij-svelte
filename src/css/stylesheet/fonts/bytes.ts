// Numbers in the bytes of a font file, which are all written with the high byte first.

const LONG = 4;
const LARGEST_WORD = 0xffff;
const BYTE_BITS = 8;
const BASE_128_BITS = 7;
const BASE_128_MASK = 0x7f;
const BASE_128_MORE = 0x80;
const MOST_BASE_128_BYTES = 5;
// How a number of points or of instructions is written in one to three bytes (WOFF2, "255UInt16")
const SHORT_WORD = 253;
const SHORT_ONE_MORE = 254;
const SHORT_ONE = 255;
const SHORT_STEP = 253;

/** Reads the bytes of a font from one end to the other. */
export class FontReader {
  readonly #bytes: Buffer;
  #offset: number;

  /**
   * Starts at the first byte, or at `offset`.
   *
   * @example
   *   const reader = new FontReader(bytes);
   */
  constructor(bytes: Buffer, offset = 0) {
    this.#bytes = bytes;
    this.#offset = offset;
  }

  /** How many bytes are left. */
  get left() {
    return this.#bytes.length - this.#offset;
  }

  uint8() {
    const value = this.#bytes.readUInt8(this.#offset);
    this.#offset += 1;
    return value;
  }

  uint16() {
    const value = this.#bytes.readUInt16BE(this.#offset);
    this.#offset += 2;
    return value;
  }

  int16() {
    const value = this.#bytes.readInt16BE(this.#offset);
    this.#offset += 2;
    return value;
  }

  uint32() {
    const value = this.#bytes.readUInt32BE(this.#offset);
    this.#offset += LONG;
    return value;
  }

  /** The next bytes, which stay a part of the file. */
  take(length: number) {
    if (length > this.left) {
      throw new RangeError("The font ends before its last table");
    }

    const taken = this.#bytes.subarray(this.#offset, this.#offset + length);
    this.#offset += length;
    return taken;
  }

  /** A number in seven bits a byte. */
  base128() {
    let value = 0;
    for (let count = 0; count < MOST_BASE_128_BYTES; count += 1) {
      const byte = this.uint8();
      value = value * 2 ** BASE_128_BITS + (byte & BASE_128_MASK);
      const isLast = (byte & BASE_128_MORE) === 0;
      if (isLast) {
        return value;
      }
    }

    throw new RangeError("The font has a length that never ends");
  }

  /** A number up to 65535, in one byte when it is small. */
  short255() {
    const code = this.uint8();
    switch (code) {
      case SHORT_WORD:
        return this.uint16();
      case SHORT_ONE:
        return this.uint8() + SHORT_STEP;
      case SHORT_ONE_MORE:
        return this.uint8() + SHORT_STEP * 2;
      default:
        return code;
    }
  }
}

/** Numbers of two bytes each, one after another. */
export function words(values: readonly number[]) {
  const bytes = Buffer.alloc(values.length * 2);
  for (const [index, value] of values.entries()) {
    bytes.writeUInt16BE(value & LARGEST_WORD, index * 2);
  }

  return bytes;
}

/** Numbers of four bytes each, one after another. */
export function longs(values: readonly number[]) {
  const bytes = Buffer.alloc(values.length * LONG);
  for (const [index, value] of values.entries()) {
    bytes.writeUInt32BE(value >>> 0, index * LONG);
  }

  return bytes;
}

/** The bytes with zeros after them up to a length `step` divides. */
export function padded({ bytes, step }: { bytes: Buffer; step: number }) {
  const missing = (step - (bytes.length % step)) % step;
  return missing === 0 ? bytes : Buffer.concat([bytes, Buffer.alloc(missing)]);
}

/** Whether a bit of a list of bits is set, the first bit being the highest of the first byte. */
export function hasBit({ bits, index }: { bits: Buffer; index: number }) {
  const byte = bits[Math.floor(index / BYTE_BITS)] ?? 0;
  return (byte & (BASE_128_MORE >> (index % BYTE_BITS))) !== 0;
}
