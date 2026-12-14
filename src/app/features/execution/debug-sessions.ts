// Answers the IDE's debugger with debug sessions. A session outlives a development run of the plugin: an edit that
// runs the entry again leaves the program being debugged where it is, and the new run answers for it.

import type { PluginFeatureContext } from "#src/app/feature.js";
import type { RunConfiguration } from "#src/pipeline/kinds/execution/run-definition.js";
import { DebugMessageType } from "#src/protocol/areas/execution/debug.js";
import { TerminalMessageType } from "#src/protocol/areas/ui/terminal.js";
import type { IdeLink } from "#src/protocol/link.js";
import { commandLineOf } from "#src/terminal/command-line.js";

import { answerReverseRequest, terminalEnvOf } from "./dap/reverse.ts";
import type { ReverseHandlers } from "./dap/reverse.ts";
import { createDebugSession } from "./dap/session.ts";
import type { DebugSession } from "./dap/session.ts";

/** What a child session starts with once the host opened its tab: the parent's adapter, and what to ask of it. */
interface PendingChild {
  readonly parentSessionId: string;
  readonly configuration: Parameters<DebugSession["start"]>[0];
}

/** What outlives a run of the plugin: the sessions, the children asked for, and the link of the run that answers. */
interface Debugging {
  readonly sessions: Map<string, DebugSession>;
  readonly pendingChildren: Map<string, PendingChild>;
  /** The children of each session, stopped with it. */
  readonly children: Map<string, Set<string>>;
  link: IdeLink | null;
}

declare global {
  var intellijSvelteDebugging: Debugging | undefined;
}

function debugging() {
  if (!globalThis.intellijSvelteDebugging) {
    const made: Debugging = {
      sessions: new Map(),
      pendingChildren: new Map(),
      children: new Map(),
      link: null
    };
    globalThis.intellijSvelteDebugging = made;
    // The adapters are the plugin's own processes: none may outlive it
    process.once("exit", () => {
      for (const session of made.sessions.values()) {
        session.kill();
      }
    });
  }

  return globalThis.intellijSvelteDebugging;
}

function sessionOf(sessionId: string) {
  const session = debugging().sessions.get(sessionId);
  if (!session) {
    throw new Error("this debug session has ended: start debugging again");
  }

  return session;
}

function linkOf(state: Debugging) {
  if (!state.link) {
    throw new Error("the plugin is restarting: try again");
  }

  return state.link;
}

/** What answers the adapter of one session: a terminal tab for `runInTerminal`, a child session for `startDebugging`. */
function reverseHandlers({ state, sessionId }: { state: Debugging; sessionId: string }) {
  return {
    async runInTerminal({ title, cwd, args: [command = "", ...args], env }) {
      if ([command, ...args].some(arg => arg.includes('"'))) {
        throw new Error("an argument of runInTerminal holds a double quote, which a terminal tab cannot pass on");
      }

      await linkOf(state).sendMessage(TerminalMessageType.CREATE_TERMINAL, {
        name: title ?? command,
        commandLine: commandLineOf({
          command,
          args
        }),
        cwd,
        env: terminalEnvOf(env),
        isFocused: false
      });
      // A terminal tab runs the program in its shell, whose process id the IDE does not tell
      return {};
    },
    async startDebugging({ configuration, request }) {
      const parent = state.sessions.get(sessionId)?.adapterOf();
      if (!parent) {
        throw new Error("the parent debug session has ended");
      }

      const childToken = crypto.randomUUID();
      state.pendingChildren.set(childToken, {
        parentSessionId: sessionId,
        configuration: {
          ...parent,
          request,
          arguments: configuration
        }
      });
      const name = typeof configuration["name"] === "string" ? configuration["name"] : "Child session";
      try {
        await linkOf(state).sendMessage(DebugMessageType.START_CHILD_DEBUG_SESSION, {
          parentSessionId: sessionId,
          name,
          childToken
        });
      } catch (error) {
        state.pendingChildren.delete(childToken);
        throw error;
      }

      return {};
    }
  } satisfies ReverseHandlers;
}

function openSession(sessionId: string) {
  const state = debugging();
  const handlers = reverseHandlers({
    state,
    sessionId
  });
  const session = createDebugSession({
    output: output =>
      state.link?.notify(DebugMessageType.DEBUG_OUTPUT, {
        sessionId,
        ...output
      }),
    stopped: stop =>
      state.link?.notify(DebugMessageType.DEBUG_STOPPED, {
        sessionId,
        ...stop
      }),
    continued: () => state.link?.notify(DebugMessageType.DEBUG_CONTINUED, { sessionId }),
    answer: request =>
      answerReverseRequest({
        request,
        handlers
      }),
    ended(exitCode) {
      state.sessions.delete(sessionId);
      for (const child of state.children.get(sessionId) ?? []) {
        void state.sessions.get(child)?.stop();
      }

      state.children.delete(sessionId);
      state.link?.notify(DebugMessageType.DEBUG_ENDED, {
        sessionId,
        exitCode
      });
    }
  });
  state.sessions.set(sessionId, session);
  return session;
}

/**
 * Attaches the debugger's messages to a running plugin.
 *
 * @param options - The feature's context, and the definition of a run type, read as each session starts so that an
 *   edited `debug` is what the next session uses.
 * @returns What detaches them; the sessions stay.
 * @example
 *   const detach = attachDebugging({ context, definitionOf: type => registry.get(type) });
 */
export function attachDebugging({
  context: { link, connected },
  definitionOf
}: {
  context: PluginFeatureContext;
  definitionOf(type: string): RunConfiguration;
}) {
  const state = debugging();
  state.link = link;
  const listeners = [
    link.onMessage(DebugMessageType.START_DEBUG_SESSION, async ({ data }) => {
      await connected;
      const { sessionId, type, options: stored, projectPath, breakpoints, childToken } = data;
      const child = childToken === undefined ? undefined : state.pendingChildren.get(childToken);
      const { debug, options: schema } = definitionOf(type);
      if (!child && !debug) {
        throw new Error(`${type}.run: add \`debug\` to debug these configurations`);
      }

      /** What the session starts with: a child's from its parent, any other from the run type's `debug`. */
      async function configure() {
        if (child) {
          return child.configuration;
        }

        if (!debug) {
          throw new Error(`${type}.run: add \`debug\` to debug these configurations`);
        }

        return debug.start({
          options: schema.parse(stored),
          projectPath
        });
      }

      const session = openSession(sessionId);
      try {
        for (const file of breakpoints) {
          await session.setBreakpoints(file);
        }

        if (child && childToken !== undefined) {
          state.pendingChildren.delete(childToken);
          state.children.set(
            child.parentSessionId,
            (state.children.get(child.parentSessionId) ?? new Set()).add(sessionId)
          );
        }

        return await session.start(await configure());
      } catch (error) {
        session.kill();
        throw error;
      }
    }),
    link.onMessage(DebugMessageType.SET_DEBUG_BREAKPOINTS, async ({ data: { sessionId, ...file } }) => ({
      breakpoints: await sessionOf(sessionId).setBreakpoints(file)
    })),
    link.onMessage(DebugMessageType.CONTROL_DEBUG_SESSION, async ({ data: { sessionId, ...control } }) => {
      // A stop of a session that already ended is what was asked for
      await debugging().sessions.get(sessionId)?.control(control);
    }),
    link.onMessage(DebugMessageType.READ_DEBUG_FRAMES, async ({ data: { sessionId, threadId } }) => ({
      frames: await sessionOf(sessionId).frames(threadId)
    })),
    link.onMessage(DebugMessageType.READ_DEBUG_SCOPES, async ({ data: { sessionId, frameId } }) => ({
      scopes: await sessionOf(sessionId).scopes(frameId)
    })),
    link.onMessage(DebugMessageType.READ_DEBUG_VARIABLES, async ({ data: { sessionId, reference } }) => ({
      variables: await sessionOf(sessionId).variables(reference)
    })),
    link.onMessage(DebugMessageType.EVALUATE_IN_DEBUG_SESSION, ({ data: { sessionId, ...evaluation } }) =>
      sessionOf(sessionId).evaluate(evaluation)
    ),
    link.onMessage(DebugMessageType.SET_DEBUG_VARIABLE, ({ data: { sessionId, ...change } }) =>
      sessionOf(sessionId).setVariable(change)
    )
  ];
  return () => {
    if (state.link === link) {
      state.link = null;
    }

    for (const stop of listeners) {
      stop();
    }
  };
}
