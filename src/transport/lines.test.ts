import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import { test } from "node:test";

import { readLines } from "./lines.ts";
import { createStdioTransport } from "./stdio.ts";

function reading() {
  const input = new PassThrough();
  const lines: string[] = [];
  const closed = Promise.withResolvers<void>();
  const stop = readLines({
    input,
    onLine: line => lines.push(line),
    onClosed: closed.resolve
  });
  return {
    input,
    lines,
    stop,
    closed: closed.promise
  };
}

test("only a line feed ends a line, wherever the chunks are cut", async () => {
  const { input, lines, closed } = reading();
  const text = "one\u2028still one\u2029é\ntwo\r\n\nlast";
  for (const byte of Buffer.from(text)) {
    input.write(Buffer.from([byte]));
  }
  input.end();
  await closed;
  assert.deepEqual(lines, ["one\u2028still one\u2029é", "two\r", "", "last"]);
});

test("a reader that is stopped hears no more, and is told once that it is closed", async () => {
  const { input, lines, stop, closed } = reading();
  input.write("one\n");
  await new Promise(resolve => setImmediate(resolve));
  stop();
  stop();
  await closed;
  input.write("two\n");
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(lines, ["one"]);
});

test("a message whose text holds a line separator arrives whole", async () => {
  const pipe = new PassThrough();
  const transport = createStdioTransport<{ text: string }>({
    input: pipe,
    output: pipe
  });
  const arrived = Promise.withResolvers<unknown>();
  transport.listen({
    message: arrived.resolve,
    malformed: arrived.reject,
    closed() {}
  });
  transport.send({ text: "a\u2028b\u2029c" });
  assert.deepEqual(await arrived.promise, { text: "a\u2028b\u2029c" });
});
