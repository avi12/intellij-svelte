// A conversation over the Debug Adapter Protocol: requests answered by responses, and events of the adapter's own.

import type { Readable, Writable } from "node:stream";

import { z } from "zod";

import { assertNever, failed, ok, type Outcome, OutcomeKind } from "#src/outcome/outcome.js";

import { readFrames, writeFrame } from "./framing.ts";
import { DapMessageType } from "./names.ts";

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
    command: z.string(),
    arguments: z.unknown().optional()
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
 * @param options - Where to read and write, what hears each event and each message that is not the protocol's, and
 *   what answers a request of the adapter's own (`runInTerminal`, `startDebugging`): its body, or a rejection the
 *   adapter is told the reason of.
 * @returns `request`, and `close`, which fails what still waits.
 * @example
 *   const connection = connectDebugAdapter({ input: child.stdout, output: child.stdin, onEvent, onRequest, onMalformed });
 */
export function connectDebugAdapter({
  input,
  output,
  onEvent,
  onRequest,
  onMalformed
}: {
  input: Readable;
  output: Writable;
  onEvent(event: { event: string; body: unknown }): void;
  onRequest(request: { command: string; args: unknown }): Promise<unknown>;
  onMalformed(reason: string): void;
}) {
  const waiting = new Map<number, Waiting>();
  let sequence = 1;
  let closedBecause: string | null = null;

  function send(message: Record<string, unknown>) {
    const seq = sequence;
    // Counted first: an adapter in this process answers within the write, and what hears it may send
    sequence += 1;
    writeFrame({
      output,
      message: {
        ...message,
        seq
      }
    });
  }

  /** Answers a request of the adapter's own, unless the conversation ended while it was being answered. */
  function answer({ seq, command, arguments: args }: { seq: number; command: string; arguments?: unknown }) {
    function reply(fields: Record<string, unknown>) {
      if (closedBecause === null) {
        send({
          type: DapMessageType.RESPONSE,
          request_seq: seq,
          command,
          ...fields
        });
      }
    }

    onRequest({
      command,
      args
    }).then(
      body =>
        reply({
          success: true,
          body
        }),
      (error: unknown) =>
        reply({
          success: false,
          message: error instanceof Error ? error.message : String(error)
        })
    );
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

    if (message.type === DapMessageType.REQUEST) {
      answer(message);
      return;
    }

    const asked = waiting.get(message.request_seq);
    waiting.delete(message.request_seq);

    const outcome: Outcome<unknown> = message.success
      ? ok(message.body)
      : failed(message.message ?? "the debug adapter failed a request");
    switch (outcome.kind) {
      case OutcomeKind.OK:
        asked?.resolve(outcome.value);
        return;
      case OutcomeKind.FAILED:
        asked?.reject(new DebugAdapterError(outcome.reason));
        return;
      default:
        assertNever(outcome);
    }
  }

  readFrames({
    input,
    onText: receive,
    onMalformed: reason => onMalformed(`the adapter sent ${reason}`)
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
