// One debug session as the IDE drives it, over the Debug Adapter Protocol:
// https://microsoft.github.io/debug-adapter-protocol/overview

import { setTimeout as delay } from "node:timers/promises";

import { debugConfigurationSchema, DebugRequest } from "#src/pipeline/kinds/execution/debug-definition.js";
import type { DebugConfiguration } from "#src/pipeline/kinds/execution/debug-definition.js";
import { DebugCommand, DebugOutputCategory } from "#src/protocol/areas/execution/debug.js";
import type { DebugStop, SourceBreakpoint, VerifiedBreakpoint } from "#src/protocol/areas/execution/debug.js";

import {
  breakpointsBodySchema,
  capabilitiesSchema,
  evaluateBodySchema,
  exitedBodySchema,
  framesOf,
  outputBodySchema,
  scopesBodySchema,
  sourceBreakpointsOf,
  stoppedBodySchema,
  threadsBodySchema,
  variablesOf
} from "./bodies.ts";
import { connectDebugAdapter } from "./connection.ts";
import { openAdapter } from "./transport.ts";
import type { AdapterTransport } from "./transport.ts";

const DISCONNECT_TIMEOUT_MS = 2000;
const CLIENT_ID = "intellij-svelte";
const TELEMETRY_CATEGORY = "telemetry";

const STEPS: ReadonlyMap<DebugCommand, string> = new Map([
  [DebugCommand.RESUME, "continue"],
  [DebugCommand.STEP_OVER, "next"],
  [DebugCommand.STEP_INTO, "stepIn"],
  [DebugCommand.STEP_OUT, "stepOut"],
  [DebugCommand.PAUSE, "pause"]
]);

/** What a session tells the IDE. */
export interface DebugListener {
  output(output: { category: DebugOutputCategory; text: string }): void;
  stopped(stop: DebugStop): void;
  continued(): void;
  /** Once, when the session is over for any reason. */
  ended(exitCode: number): void;
}

/** The adapter events a session acts on. */
const DapEvent = {
  INITIALIZED: "initialized",
  STOPPED: "stopped",
  CONTINUED: "continued",
  OUTPUT: "output",
  EXITED: "exited",
  TERMINATED: "terminated"
} as const;

/** The output categories the protocol names that are not plain console text. */
const DapOutputCategory = {
  STDOUT: "stdout",
  STDERR: "stderr",
  IMPORTANT: "important"
} as const;

function categoryOf(category: string | undefined) {
  const isError = category === DapOutputCategory.STDERR || category === DapOutputCategory.IMPORTANT;
  if (isError) {
    return DebugOutputCategory.STDERR;
  }

  return category === DapOutputCategory.STDOUT ? DebugOutputCategory.STDOUT : DebugOutputCategory.CONSOLE;
}

/**
 * A session that has not reached its adapter yet: `setBreakpoints` is remembered until `start` configures them.
 *
 * @param listener - What hears the program's output, stops and end.
 * @returns The session.
 * @example
 *   const session = createDebugSession(listener);
 *   await session.setBreakpoints({ path: "/a.py", breakpoints: [{ line: 3 }] });
 *   await session.start({ adapter: { command: "my-adapter" } });
 */
export function createDebugSession(listener: DebugListener) {
  const breakpoints = new Map<string, readonly SourceBreakpoint[]>();
  const initialized = Promise.withResolvers<undefined>();
  let connection: ReturnType<typeof connectDebugAdapter> | null = null;
  let transport: AdapterTransport | null = null;
  let isConfigurable = false;
  let isEnded = false;
  let isLaunched = true;
  let exitCode = 0;
  /** The line a "run to cursor" stops at, taken out of the file's breakpoints at the next stop. */
  let temporary: {
    path: string;
    line: number;
  } | null = null;

  function end() {
    if (isEnded) {
      return;
    }

    isEnded = true;
    connection?.close("the debug session has ended");
    transport?.dispose();
    listener.ended(exitCode);
  }

  function request({ command, args }: { command: string; args?: unknown }) {
    if (!connection) {
      return Promise.reject(new Error("the debug session has not reached its adapter yet"));
    }

    return connection.request({
      command,
      args
    });
  }

  async function sendBreakpoints(path: string) {
    const wanted = breakpoints.get(path) ?? [];
    const extra = temporary?.path === path ? [{ line: temporary.line }] : [];
    const body = await request({
      command: "setBreakpoints",
      args: {
        source: {
          path
        },
        breakpoints: sourceBreakpointsOf([...wanted, ...extra])
      }
    });
    const answered = breakpointsBodySchema.parse(body).breakpoints;
    return wanted.map<VerifiedBreakpoint>(({ line }, i) => {
      const message = answered[i]?.message;
      return {
        line,
        isVerified: answered[i]?.verified ?? false,
        ...(message !== undefined && {
          message
        })
      };
    });
  }

  async function firstThread() {
    const [thread] = threadsBodySchema.parse(await request({ command: "threads" })).threads;
    if (!thread) {
      throw new Error("the debug adapter reports no threads");
    }

    return thread.id;
  }

  async function frames(threadId: number) {
    return framesOf(
      await request({
        command: "stackTrace",
        args: {
          threadId
        }
      })
    );
  }

  async function reportStop(body: unknown) {
    const { reason, threadId = await firstThread() } = stoppedBodySchema.parse(body);
    const ranTo = temporary;
    if (ranTo) {
      temporary = null;
      await sendBreakpoints(ranTo.path);
    }

    const { threads } = threadsBodySchema.parse(await request({ command: "threads" }));
    listener.stopped({
      reason,
      threadId,
      threads,
      frames: await frames(threadId)
    });
  }

  function complain(error: unknown) {
    if (!isEnded) {
      listener.output({
        category: DebugOutputCategory.STDERR,
        text: `${error instanceof Error ? error.message : String(error)}\n`
      });
    }
  }

  function onEvent({ event, body }: { event: string; body: unknown }) {
    if (event === DapEvent.INITIALIZED) {
      initialized.resolve(undefined);
    } else if (event === DapEvent.STOPPED) {
      reportStop(body).catch(complain);
    } else if (event === DapEvent.CONTINUED) {
      listener.continued();
    } else if (event === DapEvent.OUTPUT) {
      const parsed = outputBodySchema.safeParse(body);
      if (parsed.success && parsed.data.category !== TELEMETRY_CATEGORY) {
        listener.output({
          category: categoryOf(parsed.data.category),
          text: parsed.data.output
        });
      }
    } else if (event === DapEvent.EXITED) {
      exitCode = exitedBodySchema.safeParse(body).data?.exitCode ?? exitCode;
    } else if (event === DapEvent.TERMINATED) {
      void stop();
    }
  }

  async function stop() {
    if (isEnded) {
      return;
    }

    const disconnected = request({
      command: "disconnect",
      args: {
        terminateDebuggee: isLaunched
      }
    }).catch(() => {});
    const waited = new AbortController();
    await Promise.race([
      disconnected,
      delay(DISCONNECT_TIMEOUT_MS, undefined, { signal: waited.signal }).catch(() => {})
    ]);
    waited.abort();
    end();
  }

  return {
    /** Starts or joins the adapter and the program; resolves with what became of the breakpoints set before. */
    async start(configuration: DebugConfiguration) {
      const {
        adapter,
        request: kind = DebugRequest.LAUNCH,
        arguments: args = {},
        adapterId = CLIENT_ID
      } = debugConfigurationSchema.parse(configuration);
      isLaunched = kind === DebugRequest.LAUNCH;
      const reached = await openAdapter(adapter);
      transport = reached;
      connection = connectDebugAdapter({
        input: reached.input,
        output: reached.output,
        onEvent,
        onMalformed: complain
      });
      reached.errors?.on("data", (chunk: Buffer) =>
        listener.output({
          category: DebugOutputCategory.STDERR,
          text: chunk.toString()
        })
      );
      const closed = Promise.withResolvers<never>();
      closed.promise.catch(() => {});
      reached.onClosed(reason => {
        closed.reject(new Error(reason));
        end();
      });

      // Stopped while the adapter was starting
      if (isEnded) {
        reached.dispose();
        return [];
      }

      const capabilities = capabilitiesSchema.parse(
        await request({
          command: "initialize",
          args: {
            clientID: CLIENT_ID,
            adapterID: adapterId,
            linesStartAt1: true,
            columnsStartAt1: true,
            pathFormat: "path",
            supportsVariableType: true,
            supportsRunInTerminalRequest: false
          }
        })
      );
      // An adapter answers this only once it is configured, so it is not awaited before then
      const started = request({
        command: kind,
        args
      });
      await Promise.race([initialized.promise, started.then(() => initialized.promise), closed.promise]);
      isConfigurable = true;
      const files = await Promise.all(
        [...breakpoints.keys()].map(async path => ({
          path,
          breakpoints: await sendBreakpoints(path)
        }))
      );
      const filters = capabilities.exceptionBreakpointFilters;
      if (filters) {
        await request({
          command: "setExceptionBreakpoints",
          args: {
            filters: filters.filter(filter => filter.default).map(({ filter }) => filter)
          }
        });
      }

      if (capabilities.supportsConfigurationDoneRequest) {
        await request({ command: "configurationDone" });
      }

      await started;
      return files;
    },
    /** Replaces the breakpoints of a file. */
    async setBreakpoints({ path, breakpoints: next }: { path: string; breakpoints: readonly SourceBreakpoint[] }) {
      breakpoints.set(path, next);
      return isConfigurable
        ? sendBreakpoints(path)
        : next.map<VerifiedBreakpoint>(({ line }) => ({
            line,
            isVerified: false
          }));
    },
    async control({
      command,
      threadId,
      path,
      line
    }: {
      command: DebugCommand;
      threadId: number | null;
      path?: string | undefined;
      line?: number | undefined;
    }) {
      if (command === DebugCommand.STOP) {
        await stop();
        return;
      }

      const isRunningToLine = command === DebugCommand.RUN_TO_LINE && path !== undefined && line !== undefined;
      if (isRunningToLine) {
        temporary = {
          path,
          line
        };
        await sendBreakpoints(path);
      }

      await request({
        command: STEPS.get(command) ?? "continue",
        args: {
          threadId: threadId ?? (await firstThread())
        }
      });
    },
    frames,
    async scopes(frameId: number) {
      const { scopes } = scopesBodySchema.parse(
        await request({
          command: "scopes",
          args: {
            frameId
          }
        })
      );
      return scopes.map(({ name, variablesReference }) => ({
        name,
        reference: variablesReference
      }));
    },
    async variables(reference: number) {
      return variablesOf(
        await request({
          command: "variables",
          args: {
            variablesReference: reference
          }
        })
      );
    },
    async evaluate({ expression, frameId }: { expression: string; frameId: number | null }) {
      const body = await request({
        command: "evaluate",
        args: {
          expression,
          context: "watch",
          ...(frameId !== null && {
            frameId
          })
        }
      });
      const { result, type, variablesReference } = evaluateBodySchema.parse(body);
      return {
        name: expression,
        value: result,
        type: type ?? null,
        reference: variablesReference
      };
    },
    stop,
    /** Ends at once, without asking the adapter: for the plugin's own process ending. */
    kill: end
  };
}

/** A debug session of one run configuration. */
export type DebugSession = ReturnType<typeof createDebugSession>;
