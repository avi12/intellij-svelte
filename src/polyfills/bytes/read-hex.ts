import type { Reading } from "./reading.ts";

// FromHex of https://tc39.es/proposal-arraybuffer-base64/

const HEX_BASE = 16;
const HEX_DIGITS = 2;
const HEX_PAIR = /^[\da-f]{2}$/iu;

/** The bytes of a hexadecimal text, up to `limit` of them. */
export function fromHex({ text, limit = Infinity }: { text: string; limit?: number }) {
  const bytes: number[] = [];
  let read = 0;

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

  const isPaired = text.length % HEX_DIGITS === 0;
  if (!isPaired) {
    return stopped("a number of hexadecimal digits that is odd");
  }

  while (read < text.length && bytes.length < limit) {
    const pair = text.slice(read, read + HEX_DIGITS);
    if (!HEX_PAIR.test(pair)) {
      return stopped(`"${pair}" is not hexadecimal`);
    }

    read += HEX_DIGITS;
    bytes.push(Number.parseInt(pair, HEX_BASE));
  }

  return stopped();
}
