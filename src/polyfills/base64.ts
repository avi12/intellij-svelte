import { Alphabet, alphabets, asUrl, fromBase64, LastChunk, lastChunks, PADDING } from "./bytes/read-base64.ts";
import { fromHex } from "./bytes/read-hex.ts";
import type { Reading } from "./bytes/reading.ts";
import { defineMissing, describeValue, isObject } from "./define.ts";

// Base64 and hexadecimal text of a `Uint8Array`: https://tc39.es/proposal-arraybuffer-base64/

function checkBytes(target: unknown) {
  const isBytes = isObject(target) && ArrayBuffer.isView(target) && target instanceof Uint8Array;
  if (!isBytes) {
    throw new TypeError("not a Uint8Array");
  }

  return target;
}

/** The same bytes, refused when their buffer is detached or no longer reaches them. */
function reachable(target: Uint8Array) {
  Uint8Array.prototype.fill.call(target, 0, 0, 0);
  return target;
}

function checkText(text: unknown) {
  if (typeof text !== "string") {
    throw new TypeError(`${describeValue(text)} is not a string`);
  }

  return text;
}

function option({
  options = {},
  name,
  known,
  fallback
}: {
  options: unknown;
  name: string;
  known: ReadonlySet<unknown>;
  fallback: string;
}) {
  if (!isObject(options)) {
    throw new TypeError(`${describeValue(options)} is not an object`);
  }

  const value = options[name];
  const chosen = value === undefined ? fallback : value;
  if (!known.has(chosen)) {
    throw new TypeError(`${name} is one of ${[...known].join(", ")}`);
  }

  return chosen;
}

function readOptions(options: unknown) {
  return {
    alphabet: option({
      options,
      name: "alphabet",
      known: alphabets,
      fallback: Alphabet.STANDARD
    }),
    lastChunk: option({
      options,
      name: "lastChunkHandling",
      known: lastChunks,
      fallback: LastChunk.LOOSE
    })
  };
}

function whole({ bytes, error }: Reading) {
  if (error) {
    throw error;
  }

  return Uint8Array.from(bytes);
}

function written({ target, reading: { read, bytes, error } }: { target: Uint8Array; reading: Reading }) {
  target.set(bytes);

  if (error) {
    throw error;
  }

  return {
    read,
    written: bytes.length
  };
}

function bufferOf(target: Uint8Array) {
  return Buffer.from(target.buffer, target.byteOffset, target.byteLength);
}

const statics = {
  fromBase64(text: unknown, ...[options]: [options?: unknown]) {
    return whole(
      fromBase64({
        text: checkText(text),
        ...readOptions(options)
      })
    );
  },
  fromHex: (text: unknown) => whole(fromHex({ text: checkText(text) }))
};

const methods = {
  toBase64(this: unknown, ...[options]: [options?: unknown]) {
    const target = checkBytes(this);
    const alphabet = option({
      options,
      name: "alphabet",
      known: alphabets,
      fallback: Alphabet.STANDARD
    });
    const isPaddingOmitted = isObject(options) && Boolean(options["omitPadding"]);
    const padded = bufferOf(reachable(target)).toString(Alphabet.STANDARD);
    const text = isPaddingOmitted ? padded.replaceAll(PADDING, "") : padded;
    return alphabet === Alphabet.URL ? asUrl(text) : text;
  },
  toHex(this: unknown) {
    return bufferOf(reachable(checkBytes(this))).toString("hex");
  },
  setFromBase64(this: unknown, text: unknown, ...[options]: [options?: unknown]) {
    const target = checkBytes(this);
    const reading = {
      text: checkText(text),
      ...readOptions(options)
    };
    return written({
      target,
      reading: fromBase64({
        ...reading,
        // Read last: an option's getter may shrink the buffer
        limit: reachable(target).length
      })
    });
  },
  setFromHex(this: unknown, text: unknown) {
    const target = checkBytes(this);
    return written({
      target,
      reading: fromHex({
        text: checkText(text),
        limit: reachable(target).length
      })
    });
  }
};

/** Adds the base64 and hexadecimal methods of `Uint8Array` where Node has none. */
export function installBase64() {
  defineMissing({
    owner: Uint8Array,
    methods: statics
  });
  defineMissing({
    owner: Uint8Array.prototype,
    methods
  });
}
