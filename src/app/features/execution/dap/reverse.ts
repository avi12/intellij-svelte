// The requests an adapter sends the IDE: `runInTerminal`, which runs the program in a terminal tab, and
// `startDebugging`, which starts a child session (a worker, a subprocess, a browser target) on the same adapter.
// https://microsoft.github.io/debug-adapter-protocol/specification#Reverse_Requests

import { z } from "zod";

import { DebugRequest } from "#src/pipeline/kinds/execution/debug-definition.js";

/** The requests an adapter may send the IDE. */
const ReverseRequest = {
  RUN_IN_TERMINAL: "runInTerminal",
  START_DEBUGGING: "startDebugging"
} as const;

/** The arguments of `runInTerminal`: the program and its arguments, the folder and the environment it runs in. */
const runInTerminalSchema = z.object({
  title: z.string().optional(),
  cwd: z.string(),
  args: z.array(z.string()).min(1),
  /** A `null` value removes the variable, which a terminal tab cannot do: it is left as the shell has it. */
  env: z.record(z.string(), z.string().nullable()).optional()
});

/** The arguments of `startDebugging`: the child's `launch` or `attach`, and its arguments. */
const startDebuggingSchema = z.object({
  configuration: z.record(z.string(), z.json()),
  request: z.enum(DebugRequest)
});

/** What runs a program in a terminal tab. */
export type RunInTerminal = z.infer<typeof runInTerminalSchema>;

/** What a child session starts with. */
export type StartDebugging = z.infer<typeof startDebuggingSchema>;

/** What answers each request; each resolves with the body of the response. */
export interface ReverseHandlers {
  runInTerminal(request: RunInTerminal): Promise<Record<string, unknown>>;
  startDebugging(request: StartDebugging): Promise<Record<string, unknown>>;
}

/**
 * Answers one request of the adapter's own with the handler of its command.
 *
 * @param options - The request, and the handlers.
 * @returns The response's body; rejects for a command the IDE does not answer, or arguments it cannot read.
 * @example
 *   const body = await answerReverseRequest({ request: { command: "runInTerminal", args }, handlers });
 */
export function answerReverseRequest({
  request: { command, args },
  handlers
}: {
  request: {
    command: string;
    args: unknown;
  };
  handlers: ReverseHandlers;
}) {
  if (command === ReverseRequest.RUN_IN_TERMINAL) {
    return handlers.runInTerminal(runInTerminalSchema.parse(args));
  }

  if (command === ReverseRequest.START_DEBUGGING) {
    return handlers.startDebugging(startDebuggingSchema.parse(args));
  }

  return Promise.reject(new Error(`intellij-svelte does not answer the ${command} request`));
}

/**
 * The environment a terminal tab gets from `runInTerminal`: the variables it sets, without those it removes.
 *
 * @example
 *   terminalEnvOf({ NODE_OPTIONS: "--inspect", DEBUG: null }); // { NODE_OPTIONS: "--inspect" }
 *
 * @param env - The request's `env`.
 * @returns The variables to add.
 */
export function terminalEnvOf(env: RunInTerminal["env"]) {
  return Object.fromEntries(Object.entries(env ?? {}).filter((entry): entry is [string, string] => entry[1] !== null));
}
