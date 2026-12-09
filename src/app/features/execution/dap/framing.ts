// The Debug Adapter Protocol's base protocol: each JSON message behind a `Content-Length` header.

import type { Readable, Writable } from "node:stream";

const HEADER_END = "\r\n\r\n";
const LENGTH_HEADER = /Content-Length: *(?<length>\d+)/iu;

/**
 * Writes one message.
 *
 * @example
 *   writeFrame({ output: child.stdin, message: { seq: 1, type: "request", command: "initialize" } });
 */
export function writeFrame({ output, message }: { output: Writable; message: Readonly<Record<string, unknown>> }) {
  const text = JSON.stringify(message);
  output.write(`Content-Length: ${Buffer.byteLength(text)}${HEADER_END}${text}`);
}

/**
 * Calls `onText` with the body of every message the stream carries, and `onMalformed` for a header with no length.
 *
 * @example
 *   readFrames({ input: child.stdout, onText: text => handle(JSON.parse(text)), onMalformed: console.error });
 */
export function readFrames({
  input,
  onText,
  onMalformed
}: {
  input: Readable;
  onText(text: string): void;
  onMalformed(reason: string): void;
}) {
  let buffered = Buffer.alloc(0);

  input.on("data", (chunk: Buffer) => {
    buffered = Buffer.concat([buffered, chunk]);
    for (;;) {
      const headerEnd = buffered.indexOf(HEADER_END);
      if (headerEnd === -1) {
        return;
      }

      const header = buffered.subarray(0, headerEnd).toString();
      const length = Number(LENGTH_HEADER.exec(header)?.groups?.["length"]);
      const bodyStart = headerEnd + HEADER_END.length;
      if (Number.isNaN(length)) {
        onMalformed(`a header with no Content-Length: ${header}`);
        buffered = buffered.subarray(bodyStart);
        continue;
      }

      const isWhole = buffered.length >= bodyStart + length;
      if (!isWhole) {
        return;
      }

      const text = buffered.subarray(bodyStart, bodyStart + length).toString();
      buffered = buffered.subarray(bodyStart + length);
      onText(text);
    }
  });
}
