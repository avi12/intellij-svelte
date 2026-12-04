// The Debug Adapter Protocol's base protocol: JSON messages behind a `Content-Length` header, requests answered by
// responses, and events of the adapter's own.

import type { Readable, Writable } from "node:stream";

import { z } from "zod";

/** The kinds of message the protocol has. */
const DapMessageType = {
  RESPONSE: "response",
  EVENT: "event",
  REQUEST: "request"
} as const;

const HEADER_END = "\r\n\r\n";
const LENGTH_HEADER = /Content-Length: *(?<length>\d+)/iu;

const messageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal(DapMessageType.RESPONSE),
    request_seq: z.int(),
    success: z.boolean(),
    message: z.string().optional(),
    body: z.unknown().optional()
  }),
  z.object({
    type: z.literal(DapMessageType.EVENT),
    event: z.string(),
    body: z.unknown().optional()
  }),
  z.object({
    type: z.literal(DapMessageType.REQUEST),
    seq: z.int(),
    command: z.string()
  })
]);

/** Thrown for a request the adapter failed, or that it can no longer answer. */
class DebugAdapterError extends Error {
  override readonly name: string = "DebugAdapterError";
}

interface Waiting {
  resolve(body: unknown): void;
  reject(error: Error): void;
}

/**
 * One conversation with a debug adapter over a pair of streams.
 *
 * @param options - Where to read and write, and what hears each event and each message that is not the protocol's.
 * @returns `request`, and `close`, which fails what still waits.
 * @example
 *   const connection = connectDebugAdapter({ input: child.stdout, output: child.stdin, onEvent, onMalformed });
 */
export function connectDebugAdapter({
  input,
  output,
  onEvent,
  onMalformed
}: {
  input: Readable;
  output: Writable;
  onEvent(event: { event: string; body: unknown }): void;
  onMalformed(reason: string): void;
}) {
  const waiting = new Map<number, Waiting>();
  let buffered = Buffer.alloc(0);
  let sequence = 1;
  let closedBecause: string | null = null;

  function send(message: Record<string, unknown>) {
    const text = JSON.stringify({
      ...message,
      seq: sequence
    });
    output.write(`Content-Length: ${Buffer.byteLength(text)}${HEADER_END}${text}`);
    sequence += 1;
  }

  function receive(text: string) {
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      onMalformed(`the adapter sent what is not JSON: ${text}`);
      return;
    }

    const parsed = messageSchema.safeParse(raw);
    if (!parsed.success) {
      onMalformed(`the adapter sent what is not a protocol message: ${text}`);
      return;
    }

    const message = parsed.data;
    if (message.type === DapMessageType.EVENT) {
      onEvent({
        event: message.event,
        body: message.body
      });
      return;
    }

    // A request of the adapter's own (`runInTerminal`, `startDebugging`) is refused, which it must expect
    if (message.type === DapMessageType.REQUEST) {
      send({
        type: DapMessageType.RESPONSE,
        request_seq: message.seq,
        command: message.command,
        success: false,
        message: `intellij-svelte does not support the ${message.command} request`
      });
      return;
    }

    const asked = waiting.get(message.request_seq);
    waiting.delete(message.request_seq);

    if (message.success) {
      asked?.resolve(message.body);
    } else {
      asked?.reject(new DebugAdapterError(message.message ?? "the debug adapter failed a request"));
    }
  }

  function readMessages() {
    for (;;) {
      const headerEnd = buffered.indexOf(HEADER_END);
      if (headerEnd === -1) {
        return;
      }

      const header = buffered.subarray(0, headerEnd).toString();
      const length = Number(LENGTH_HEADER.exec(header)?.groups?.["length"]);
      const bodyStart = headerEnd + HEADER_END.length;
      if (Number.isNaN(length)) {
        onMalformed(`the adapter sent a header with no Content-Length: ${header}`);
        buffered = buffered.subarray(bodyStart);
        continue;
      }

      const isWhole = buffered.length >= bodyStart + length;
      if (!isWhole) {
        return;
      }

      const text = buffered.subarray(bodyStart, bodyStart + length).toString();
      buffered = buffered.subarray(bodyStart + length);
      receive(text);
    }
  }

  input.on("data", (chunk: Buffer) => {
    buffered = Buffer.concat([buffered, chunk]);
    readMessages();
  });

  return {
    /** Sends a request; resolves with the body of its response, rejects with the adapter's reason. */
    request({ command, args }: { command: string; args?: unknown }) {
      if (closedBecause !== null) {
        return Promise.reject(new DebugAdapterError(closedBecause));
      }

      const { promise, resolve, reject } = Promise.withResolvers<unknown>();
      waiting.set(sequence, {
        resolve,
        reject
      });
      send({
        type: DapMessageType.REQUEST,
        command,
        arguments: args
      });
      return promise;
    },
    close(reason: string) {
      closedBecause = reason;
      for (const { reject } of waiting.values()) {
        reject(new DebugAdapterError(reason));
      }

      waiting.clear();
    }
  };
}
