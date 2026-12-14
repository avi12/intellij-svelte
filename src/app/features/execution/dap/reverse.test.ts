// An adapter's own requests: `runInTerminal` opens a terminal tab, `startDebugging` a child session on the same
// adapter, driven through a fake adapter that listens on a port, as a server adapter (js-debug) does.

import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:net";
import type { AddressInfo, Socket } from "node:net";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { z } from "zod";

import { runConfigurationsFeature } from "#src/app/features/execution/run-configurations.js";
import { defineRunConfiguration } from "#src/entrypoints/run.js";
import { DebugMessageType } from "#src/protocol/areas/execution/debug.js";
import { TerminalMessageType } from "#src/protocol/areas/ui/terminal.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { readFrames, writeFrame } from "./framing.ts";
import { answerReverseRequest, terminalEnvOf } from "./reverse.ts";

const WAIT_MS = 20;
const WAIT_ATTEMPTS = 250;
const PARENT = "1";
const CHILD = "2";

const messageSchema = z.object({
  seq: z.int(),
  type: z.string(),
  command: z.string().optional(),
  arguments: z.record(z.string(), z.unknown()).optional(),
  request_seq: z.int().optional(),
  success: z.boolean().optional(),
  message: z.string().optional()
});

type Message = z.infer<typeof messageSchema>;

/** A fake adapter: each connection is a session; the parent's `launch` asks for a terminal and a child session. */
async function startAdapter() {
  const launches: Record<string, unknown>[] = [];
  const answers: Message[] = [];
  const server = createServer((socket: Socket) => {
    let sequence = 1;
    function send(message: Record<string, unknown>) {
      writeFrame({
        output: socket,
        message: {
          ...message,
          seq: sequence
        }
      });
      sequence += 1;
    }

    readFrames({
      input: socket,
      onMalformed() {},
      onText(text) {
        const message = messageSchema.parse(JSON.parse(text));
        if (message.type === "response") {
          answers.push(message);
          return;
        }

        function respond(body: unknown = {}) {
          send({
            type: "response",
            request_seq: message.seq,
            command: message.command,
            success: true,
            body
          });
        }

        if (message.command === "launch" || message.command === "attach") {
          const args = message.arguments ?? {};
          launches.push(args);
          respond();

          if (args["isParent"] === true) {
            send({
              type: "request",
              command: "runInTerminal",
              arguments: {
                kind: "integrated",
                title: "Program",
                cwd: "/work",
                args: ["node", "app.js"],
                env: {
                  NODE_OPTIONS: "--inspect",
                  REMOVED: null
                }
              }
            });
            send({
              type: "request",
              command: "startDebugging",
              arguments: {
                request: "attach",
                configuration: {
                  name: "Worker",
                  target: "worker-1"
                }
              }
            });
          }

          send({
            type: "event",
            event: "initialized"
          });
          return;
        }

        if (message.command === "disconnect") {
          respond();
          socket.end();
          return;
        }

        respond();
      }
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    port: portOf(server.address()),
    launches,
    answers,
    close: () => server.close()
  };
}

function portOf(address: string | AddressInfo | null) {
  if (address === null || typeof address === "string") {
    throw new Error("the fake adapter listens on no port");
  }

  return address.port;
}

async function until<Found>(find: () => Found | undefined) {
  for (let attempt = 0; attempt < WAIT_ATTEMPTS; attempt += 1) {
    const found = find();
    if (found !== undefined) {
      return found;
    }

    await delay(WAIT_MS);
  }

  throw new Error("what the test waits for never came");
}

test("runInTerminal opens a terminal tab, and startDebugging starts a child session on the same adapter", async () => {
  const adapter = await startAdapter();
  const served = defineRunConfiguration({
    run: () => ({ command: "node" }),
    debug: {
      filePatterns: ["*.js"],
      start: () => ({
        adapter: {
          port: adapter.port
        },
        arguments: {
          isParent: true
        }
      })
    }
  });
  const ide = await createFakeIde({
    features: [runConfigurationsFeature({ served })],
    answers: {
      [DebugMessageType.DEBUG_OUTPUT]() {},
      [DebugMessageType.DEBUG_ENDED]() {},
      [TerminalMessageType.CREATE_TERMINAL]: ({ data: { name } }) => ({
        terminalId: "t1",
        name,
        isRunning: true
      }),
      // The host opens the child's tab, whose process starts the child session
      [DebugMessageType.START_CHILD_DEBUG_SESSION]({ data: { childToken } }) {
        void ide.host.sendMessage(DebugMessageType.START_DEBUG_SESSION, {
          sessionId: CHILD,
          type: "served",
          options: {},
          projectPath: null,
          breakpoints: [],
          childToken
        });
      }
    }
  });
  try {
    await ide.host.sendMessage(DebugMessageType.START_DEBUG_SESSION, {
      sessionId: PARENT,
      type: "served",
      options: {},
      projectPath: null,
      breakpoints: []
    });
    const [terminal] = await until(() => {
      const sent = ide.sent(TerminalMessageType.CREATE_TERMINAL);
      return sent.length > 0 ? sent : undefined;
    });
    assert.deepEqual(terminal, {
      name: "Program",
      commandLine: "node app.js",
      cwd: "/work",
      env: {
        NODE_OPTIONS: "--inspect"
      },
      isFocused: false
    });
    const [child] = ide.sent(DebugMessageType.START_CHILD_DEBUG_SESSION);
    assert.equal(z.object({ name: z.string() }).parse(child).name, "Worker");
    await until(() => (adapter.launches.length === 2 ? true : undefined));
    // The adapter records its answer after the launch it asked for, so the launch alone does not say it is in
    await until(() => (adapter.answers.length === 2 ? true : undefined));
    assert.deepEqual(adapter.launches[1], {
      name: "Worker",
      target: "worker-1"
    });
    assert.deepEqual(
      adapter.answers.map(({ command, success }) => ({
        command,
        success
      })),
      [
        {
          command: "runInTerminal",
          success: true
        },
        {
          command: "startDebugging",
          success: true
        }
      ]
    );

    // Stopping the parent stops the child
    await ide.host.sendMessage(DebugMessageType.CONTROL_DEBUG_SESSION, {
      sessionId: PARENT,
      command: "stop",
      threadId: null
    });
    await until(() => (ide.sent(DebugMessageType.DEBUG_ENDED).length === 2 ? true : undefined));
  } finally {
    await ide.stop();
    adapter.close();
  }
});

test("a request the IDE does not answer is refused with its name", async () => {
  await assert.rejects(
    answerReverseRequest({
      request: {
        command: "handshake",
        args: {}
      },
      handlers: {
        runInTerminal: () => Promise.resolve({}),
        startDebugging: () => Promise.resolve({})
      }
    }),
    /does not answer the handshake request/u
  );
});

test("runInTerminal's environment keeps the variables it sets and drops those it removes", () => {
  assert.deepEqual(
    terminalEnvOf({
      KEEP: "1",
      DROP: null
    }),
    {
      KEEP: "1"
    }
  );
  assert.deepEqual(terminalEnvOf(undefined), {});
});
