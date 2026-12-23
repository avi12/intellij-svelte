import type { Readable } from "node:stream";
import { StringDecoder } from "node:string_decoder";

const LINE_END = "\n";

/**
 * Reads a stream line by line, where only a line feed ends a line. `node:readline` also ends one at U+2028 and U+2029,
 * which JSON leaves as they are inside a string: a source or a document that holds one would arrive as two halves.
 *
 * @param options - The stream, what each line is given to, without its line feed, and what the end is told to.
 * @returns Stops reading, which `onClosed` hears of too.
 * @example
 *   const stop = readLines({ input: process.stdin, onLine: line => handle(JSON.parse(line)), onClosed: () => {} });
 */
export function readLines({
  input,
  onLine,
  onClosed
}: {
  input: Readable;
  onLine: (line: string) => void;
  onClosed: () => void;
}) {
  const decoder = new StringDecoder("utf8");
  // The parts of a line that has not ended, joined once: a long one comes in many chunks
  let begun: string[] = [];
  let isClosed = false;

  function take(chunk: Buffer | string) {
    const lines = (typeof chunk === "string" ? chunk : decoder.write(chunk)).split(LINE_END);
    const rest = lines.pop() ?? "";
    for (const line of lines) {
      const whole = begun.length === 0 ? line : begun.join("") + line;
      begun = [];
      onLine(whole);
    }

    if (rest !== "") {
      begun.push(rest);
    }
  }

  function close() {
    if (isClosed) {
      return;
    }

    isClosed = true;
    input.off("data", take);
    input.off("end", finish);
    input.pause();
    onClosed();
  }

  function finish() {
    const last = begun.join("") + decoder.end();
    if (last !== "") {
      onLine(last);
    }

    close();
  }

  input.on("data", take);
  input.once("end", finish);
  return close;
}
