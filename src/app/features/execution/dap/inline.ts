// A `defineDebugger` debugger behind the Debug Adapter Protocol, in this process, so a session treats it as any
// adapter. The handles the protocol numbers (frames, values with children) are made here and dropped at each stop.

import { PassThrough } from "node:stream";

import { z } from "zod";

import { assertNever, failed, ok, type Outcome, OutcomeKind } from "#src/outcome/outcome.js";
import type {
  Debugger,
  DebuggerFactory,
  DebuggerFrame,
  DebuggerValue
} from "#src/pipeline/kinds/execution/debugger-definition.js";
import { DebugOutputCategory } from "#src/protocol/areas/execution/debug.js";

import { readFrames, writeFrame } from "./framing.ts";
import { DapEvent, DapMessageType } from "./names.ts";
import type { AdapterTransport } from "./transport.ts";

const MAIN_THREAD = {
  id: 1,
  name: "main"
} as const;

const requestSchema = z.object({
  seq: z.int(),
  command: z.string(),
  arguments: z.record(z.string(), z.unknown()).default({})
});

const breakpointsSchema = z.object({
  source: z.object({ path: z.string() }),
  breakpoints: z.array(
    z.object({
      line: z.int(),
      condition: z.string().optional(),
      logMessage: z.string().optional()
    })
  )
});

const threadSchema = z.object({ threadId: z.int() });
const frameSchema = z.object({ frameId: z.int() });
const referenceSchema = z.object({ variablesReference: z.int() });
const evaluateSchema = z.object({
  expression: z.string(),
  frameId: z.int().optional()
});

type Step = "resume" | "pause" | "stepOver" | "stepInto" | "stepOut";

const STEPS: ReadonlyMap<string, Step> = new Map([
  ["continue", "resume"],
  ["pause", "pause"],
  ["next", "stepOver"],
  ["stepIn", "stepInto"],
  ["stepOut", "stepOut"]
]);

/** The `success` and `body` or `message` of a response, from how the request ended. */
function responseFields(outcome: Outcome<unknown>) {
  switch (outcome.kind) {
    case OutcomeKind.OK:
      return {
        success: true,
        body: outcome.value
      };
    case OutcomeKind.FAILED:
      return {
        success: false,
        message: outcome.reason
      };
    default:
      return assertNever(outcome);
  }
}

function handles<Value>() {
  const values = new Map<number, Value>();
  let next = 1;
  return {
    add(value: Value) {
      values.set(next, value);
      return next++;
    },
    get: (id: number) => values.get(id),
    clear: () => values.clear()
  };
}

/** The transport of a debugger written in TypeScript. */
export function openInline(create: DebuggerFactory) {
  const input = new PassThrough();
  const output = new PassThrough();
  const frames = handles<DebuggerFrame>();
  const containers = handles<() => ReturnType<NonNullable<DebuggerValue["children"]>>>();
  const configured = Promise.withResolvers<undefined>();
  let sequence = 1;
  let isStopped = false;

  function send(message: Record<string, unknown>) {
    writeFrame({
      output: input,
      message: {
        ...message,
        seq: sequence++
      }
    });
  }

  function emit({ event, body }: { event: string; body?: unknown }) {
    send({
      type: DapMessageType.EVENT,
      event,
      body
    });
  }

  function forget() {
    frames.clear();
    containers.clear();
  }

  const debug: Debugger = create({
    stopped({ reason = "breakpoint", threadId = MAIN_THREAD.id } = {}) {
      forget();
      emit({
        event: DapEvent.STOPPED,
        body: {
          reason,
          threadId
        }
      });
    },
    continued() {
      forget();
      emit({ event: DapEvent.CONTINUED });
    },
    output(text, category = DebugOutputCategory.STDOUT) {
      emit({
        event: DapEvent.OUTPUT,
        body: {
          category,
          output: text
        }
      });
    },
    terminated(exitCode = 0) {
      emit({
        event: DapEvent.EXITED,
        body: {
          exitCode
        }
      });
      emit({ event: DapEvent.TERMINATED });
    }
  });

  async function stop() {
    if (isStopped) {
      return;
    }

    isStopped = true;
    await debug.stop?.();
  }

  function variableOf({ name, value, type, children }: DebuggerValue) {
    return {
      name,
      value,
      type,
      variablesReference: children ? containers.add(() => children()) : 0
    };
  }

  async function evaluate(args: unknown) {
    const { expression, frameId } = evaluateSchema.parse(args);
    const frame = frameId === undefined ? undefined : frames.get(frameId);
    if (!frame?.evaluate) {
      throw new Error("this frame cannot evaluate expressions");
    }

    const answer = await frame.evaluate(expression);
    const found =
      typeof answer === "string"
        ? {
            name: expression,
            value: answer
          }
        : answer;
    const { value, type, variablesReference } = variableOf(found);
    return {
      result: value,
      type,
      variablesReference
    };
  }

  async function setBreakpoints(args: unknown) {
    const { source, breakpoints } = breakpointsSchema.parse(args);
    const states = await debug.setBreakpoints?.({
      path: source.path,
      breakpoints: breakpoints.map(({ line, ...rest }) => ({
        ...rest,
        line: line - 1
      }))
    });
    return {
      breakpoints: breakpoints.map((_, i) => {
        const state = states ? (states[i] ?? false) : true;
        return typeof state === "boolean"
          ? { verified: state }
          : {
              verified: state.isVerified,
              message: state.message
            };
      })
    };
  }

  async function answer({ command, args }: { command: string; args: Record<string, unknown> }) {
    const step = STEPS.get(command);
    if (step) {
      const run = debug[step];
      if (!run) {
        throw new Error(`this debugger has no ${step}`);
      }

      forget();
      await run.call(debug, threadSchema.parse(args).threadId);
      return {};
    }

    switch (command) {
      case "setBreakpoints":
        return setBreakpoints(args);
      case "threads":
        return {
          threads: (await debug.threads?.()) ?? [MAIN_THREAD]
        };
      case "stackTrace": {
        const stack = await debug.stack(threadSchema.parse(args).threadId);
        return {
          stackFrames: stack.map(frame => ({
            id: frames.add(frame),
            name: frame.name,
            line: (frame.line ?? 0) + 1,
            column: (frame.column ?? 0) + 1,
            source: frame.path === undefined ? undefined : { path: frame.path }
          }))
        };
      }

      case "scopes": {
        const frame = frames.get(frameSchema.parse(args).frameId);
        const variables = frame?.variables;
        return {
          scopes: variables
            ? [
                {
                  name: "Locals",
                  variablesReference: containers.add(() => variables.call(frame))
                }
              ]
            : []
        };
      }

      case "variables": {
        const read = containers.get(referenceSchema.parse(args).variablesReference);
        return { variables: ((await read?.()) ?? []).map(variableOf) };
      }

      case "evaluate":
        return evaluate(args);
      case "disconnect":
        await stop();
        return {};
      default:
        throw new Error(`a debugger of the plugin's own has no ${command} request`);
    }
  }

  function respond({ seq, command, body, error }: { seq: number; command: string; body?: unknown; error?: unknown }) {
    const outcome = error === undefined ? ok(body) : failed(error instanceof Error ? error.message : String(error));
    send({
      type: DapMessageType.RESPONSE,
      request_seq: seq,
      command,
      ...responseFields(outcome)
    });
  }

  async function handle(text: string) {
    const { seq, command, arguments: args } = requestSchema.parse(JSON.parse(text));
    try {
      if (command === "initialize") {
        respond({
          seq,
          command,
          body: {
            supportsConfigurationDoneRequest: true
          }
        });
        return;
      }

      // The program starts once the IDE has sent its breakpoints, so `launch` is answered after that
      if (command === "launch" || command === "attach") {
        emit({ event: DapEvent.INITIALIZED });
        await configured.promise;
        await debug.start?.(args);
        respond({
          seq,
          command
        });
        return;
      }

      if (command === "configurationDone") {
        configured.resolve(undefined);
        respond({
          seq,
          command
        });
        return;
      }

      respond({
        seq,
        command,
        body: await answer({
          command,
          args
        })
      });
    } catch (error) {
      respond({
        seq,
        command,
        error
      });
    }
  }

  readFrames({
    input: output,
    onText(text) {
      handle(text).catch(() => {});
    },
    onMalformed() {}
  });

  const transport: AdapterTransport = {
    input,
    output,
    errors: null,
    // It lives in this process, so it cannot close on its own
    onClosed() {},
    dispose() {
      stop().catch(() => {});
    }
  };
  return transport;
}
