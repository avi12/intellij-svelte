import { describeValue } from "#src/polyfills/define.js";

import type { Reading } from "./reading.ts";

// FromBase64 of https://tc39.es/proposal-arraybuffer-base64/

/** The characters a text is written in. */
export const Alphabet = {
  STANDARD: "base64",
  URL: "base64url"
} as const;
export const alphabets: ReadonlySet<unknown> = new Set(Object.values(Alphabet));

/** What is done with text that ends within a group of four characters. */
export const LastChunk = {
  /** Its bytes are read, whatever is missing. */
  LOOSE: "loose",
  /** It has to be padded, and hold nothing beside its bytes. */
  STRICT: "strict",
  /** It is left for the text that comes later. */
  STOP: "stop-before-partial"
} as const;
export const lastChunks: ReadonlySet<unknown> = new Set(Object.values(LastChunk));

const CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
export const PADDING = "=";
const PADDING_AT_END = /={1,2}$/u;
const NOT_STANDARD = /[^a-z\d+/]/iu;
const NOT_URL = /[^\w-]/u;
const WHITESPACE: ReadonlySet<string | undefined> = new Set(["\t", "\n", "\f", "\r", " "]);
const CHUNK_CHARACTERS = 4;
const CHUNK_BYTES = 3;
const CHARACTER_BITS = 6;
const BYTE_BITS = 8;
const BYTE_MASK = 0xff;
const standardValues = new Map(CHARACTERS.split("").map((character, value) => [character, value]));
const urlValues = new Map(CHARACTERS.split("").map((character, value) => [asUrl(character), value]));

/** Standard base64 written with the characters that a URL can hold. */
export function asUrl(text: string) {
  return text.replaceAll("+", "-").replaceAll("/", "_");
}

function afterWhitespace({ text, index }: { text: string; index: number }) {
  let next = index;
  while (WHITESPACE.has(text[next])) {
    next += 1;
  }

  return next;
}

/** The bytes of a group of two to four characters, and whether bits are left over that belong to no byte. */
function bytesOf(chunk: readonly number[]) {
  const all = chunk.reduce((sum, value) => (sum << CHARACTER_BITS) | value, 0);
  const count = Math.floor((chunk.length * CHARACTER_BITS) / BYTE_BITS);
  const spare = chunk.length * CHARACTER_BITS - count * BYTE_BITS;
  const kept = all >> spare;
  return {
    bytes: Array.from({ length: count }, (_, i) => (kept >> ((count - 1 - i) * BYTE_BITS)) & BYTE_MASK),
    hasSpareBits: all !== kept << spare
  };
}

/** A text of whole groups and nothing else, which Node's own decoder reads as the specification does, and faster. */
function fromPlain({ text, alphabet }: { text: string; alphabet: unknown }) {
  const unpadded = text.replace(PADDING_AT_END, "");
  const foreign = alphabet === Alphabet.URL ? NOT_URL : NOT_STANDARD;
  const isPlain = text.length % CHUNK_CHARACTERS === 0 && !foreign.test(unpadded);
  if (!isPlain) {
    return undefined;
  }

  const reading: Reading = {
    read: text.length,
    bytes: Buffer.from(unpadded, Alphabet.STANDARD)
  };
  return reading;
}

/** The bytes of a base64 text, up to `limit` of them. */
export function fromBase64({
  text,
  alphabet,
  lastChunk,
  limit = Infinity
}: {
  text: string;
  alphabet: unknown;
  lastChunk: unknown;
  limit?: number;
}) {
  const isWholeWanted = limit === Infinity && lastChunk !== LastChunk.STRICT;
  const plain = isWholeWanted
    ? fromPlain({
        text,
        alphabet
      })
    : undefined;
  if (plain) {
    return plain;
  }

  const values = alphabet === Alphabet.URL ? urlValues : standardValues;
  const bytes: number[] = [];
  let read = 0;
  let chunk: number[] = [];
  let index = 0;

  function stopped(message?: string) {
    const reading: Reading = {
      read,
      bytes,
      ...(message !== undefined && {
        error: new SyntaxError(message)
      })
    };
    return reading;
  }

  function ended(last: readonly number[]) {
    bytes.push(...last);
    read = text.length;
    return stopped();
  }

  /** What comes after a padding character, which only ends a text. */
  function padded(after: number) {
    const isHalf = chunk.length === CHUNK_CHARACTERS - 2;
    if (chunk.length < CHUNK_CHARACTERS - 2) {
      return stopped("a padding character where none can be");
    }

    let next = afterWhitespace({
      text,
      index: after
    });
    if (isHalf) {
      if (next === text.length) {
        return lastChunk === LastChunk.STOP ? stopped() : stopped("a padding character is missing");
      }

      if (text[next] === PADDING) {
        next = afterWhitespace({
          text,
          index: next + 1
        });
      }
    }

    if (next < text.length) {
      return stopped("text after the padding");
    }

    const { bytes: last, hasSpareBits } = bytesOf(chunk);
    const isRefused = hasSpareBits && lastChunk === LastChunk.STRICT;
    return isRefused ? stopped("bits that belong to no byte") : ended(last);
  }

  if (limit === 0) {
    return stopped();
  }

  while (true) {
    index = afterWhitespace({
      text,
      index
    });
    const character = text[index];
    if (character === undefined) {
      if (chunk.length === 0) {
        return ended([]);
      }

      if (lastChunk === LastChunk.STOP) {
        return stopped();
      }

      const isWhole = lastChunk === LastChunk.LOOSE && chunk.length > 1;
      return isWhole ? ended(bytesOf(chunk).bytes) : stopped("the text ends within a group of four");
    }

    index += 1;

    if (character === PADDING) {
      return padded(index);
    }

    const value = values.get(character);
    if (value === undefined) {
      return stopped(`"${character}" is not of the ${describeValue(alphabet)} alphabet`);
    }

    const room = limit - bytes.length;
    // A group that would not fit is not begun: of its last byte, as many characters were read as there is room for
    const isFull = room < CHUNK_BYTES && chunk.length === room + 1;
    if (isFull) {
      return stopped();
    }

    chunk.push(value);

    if (chunk.length === CHUNK_CHARACTERS) {
      bytes.push(...bytesOf(chunk).bytes);
      chunk = [];
      read = index;

      if (bytes.length === limit) {
        return stopped();
      }
    }
  }
}
