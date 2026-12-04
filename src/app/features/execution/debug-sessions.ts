// Answers the IDE's debugger with debug sessions. A session outlives a development run of the plugin: an edit that
// runs the entry again leaves the program being debugged where it is, and the new run answers for it.

import type { PluginFeatureContext } from "#src/app/feature.js";
import type { RunConfiguration } from "#src/pipeline/kinds/execution/run-definition.js";
import type { IdeLink } from "#src/protocol/link.js";
import { MessageType } from "#src/protocol/names/message-type.js";

import { createDebugSession } from "./dap/session.ts";
import type { DebugSession } from "./dap/session.ts";

/** What outlives a run of the plugin: the sessions, and the link of the run that answers now. */
interface Debugging {
  readonly sessions: Map<string, DebugSession>;
  link: IdeLink | null;
}

declare global {
  var intellijSvelteDebugging: Debugging | undefined;
}

function debugging() {
  if (!globalThis.intellijSvelteDebugging) {
    const made: Debugging = {
      sessions: new Map(),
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

function openSession(sessionId: string) {
  const state = debugging();
  const session = createDebugSession({
    output: output =>
      state.link?.notify(MessageType.DEBUG_OUTPUT, {
        sessionId,
        ...output
      }),
    stopped: stop =>
      state.link?.notify(MessageType.DEBUG_STOPPED, {
        sessionId,
        ...stop
      }),
    continued: () => state.link?.notify(MessageType.DEBUG_CONTINUED, { sessionId }),
    ended(exitCode) {
      state.sessions.delete(sessionId);
      state.link?.notify(MessageType.DEBUG_ENDED, {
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
    link.onMessage(MessageType.START_DEBUG_SESSION, async ({ data }) => {
      await connected;
      const { sessionId, type, options: stored, projectPath, breakpoints } = data;
      const { debug, options: schema } = definitionOf(type);
      if (!debug) {
        throw new Error(`${type}.run: add \`debug\` to debug these configurations`);
      }

      const session = openSession(sessionId);
      try {
        for (const file of breakpoints) {
          await session.setBreakpoints(file);
        }

        const configuration = await debug.start({
          options: schema.parse(stored),
          projectPath
        });
        return { files: await session.start(configuration) };
      } catch (error) {
        session.kill();
        throw error;
      }
    }),
    link.onMessage(MessageType.SET_DEBUG_BREAKPOINTS, async ({ data: { sessionId, ...file } }) => ({
      breakpoints: await sessionOf(sessionId).setBreakpoints(file)
    })),
    link.onMessage(MessageType.CONTROL_DEBUG_SESSION, async ({ data: { sessionId, ...control } }) => {
      // A stop of a session that already ended is what was asked for
      await debugging().sessions.get(sessionId)?.control(control);
    }),
    link.onMessage(MessageType.READ_DEBUG_FRAMES, async ({ data: { sessionId, threadId } }) => ({
      frames: await sessionOf(sessionId).frames(threadId)
    })),
    link.onMessage(MessageType.READ_DEBUG_SCOPES, async ({ data: { sessionId, frameId } }) => ({
      scopes: await sessionOf(sessionId).scopes(frameId)
    })),
    link.onMessage(MessageType.READ_DEBUG_VARIABLES, async ({ data: { sessionId, reference } }) => ({
      variables: await sessionOf(sessionId).variables(reference)
    })),
    link.onMessage(MessageType.EVALUATE_IN_DEBUG_SESSION, ({ data: { sessionId, ...evaluation } }) =>
      sessionOf(sessionId).evaluate(evaluation)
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
