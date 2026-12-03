import { registerHooks } from "node:module";

import { errorMessage, errorText } from "#src/lib/errors.js";
import type { Transport } from "#src/transport/transport.js";
import { svelteHooks } from "#src/vite/loader.js";

import type { createCompiler } from "./compiler.ts";
import { dependencyHooks } from "./dependency-hooks.ts";
import { createModuleGraph } from "./module-graph.ts";
import { NativeMessageType, type RuntimeMessage, type ServerMessage, serverMessageSchema } from "./protocol.ts";
import { applyUpdate, swapModules } from "./swap.ts";

// The runtime of `native/PROTOCOL.md`: the Node process that runs the modules the server sends.

type Command = Extract<ServerMessage, { type: "start" | "update" | "restart" }>;

/**
 * Runs the project's modules as the server at the other end of `transport` commands, and registers the Node hooks
 * that load them. Call it once in a process.
 *
 * @param options - The link to the server, what answers its compile requests, and what runs when it closes the
 *   link.
 * @returns `reportBroken`, which has the server start the modules afresh on the next change.
 * @example
 *   const runtime = await connectRuntime({ transport, compile, onClosed: () => process.exit(0) });
 */
export async function connectRuntime({
  transport,
  compile,
  onClosed
}: {
  transport: Transport<RuntimeMessage>;
  compile: Awaited<ReturnType<typeof createCompiler>>;
  onClosed: () => void;
}) {
  const fetches = new Map<number, PromiseWithResolvers<string>>();
  let fetchCount = 0;
  let entry: string | undefined;
  let isRunning = false;

  function send(message: RuntimeMessage) {
    transport.send(message);
  }

  function fetchCode(id: string) {
    fetchCount += 1;
    const pending = Promise.withResolvers<string>();
    fetches.set(fetchCount, pending);
    send({
      type: NativeMessageType.FETCH,
      requestId: fetchCount,
      id
    });
    return pending.promise;
  }

  process.setSourceMapsEnabled(true);
  const graph = await createModuleGraph({
    fetchCode,
    send
  });
  // The hooks registered last run first: the graph's pass what is not a project module on to the others.
  registerHooks(svelteHooks());
  registerHooks(dependencyHooks());
  registerHooks(graph.hooks);

  /**
   * Leaves everything running when the server asks to start over, which would empty what the user has open. The server
   * forgot what the replaced modules accept, expecting them to run again, so it is told once more.
   */
  function hold(invalidated: readonly string[]) {
    for (const id of invalidated) {
      const version = graph.current(id);
      if (version === undefined) {
        continue;
      }

      const dependencies: (string | undefined)[] = [...version.dependencyAccepts.keys()];
      const isSelfAccepting = version.accepts.length > 0;
      for (const dependency of isSelfAccepting ? [undefined, ...dependencies] : dependencies) {
        send({
          type: NativeMessageType.ACCEPTS,
          id,
          ...(dependency !== undefined && {
            dependency
          })
        });
      }
    }

    console.error(
      "Pending until you restart the IDE: this edit reaches the entry, so applying it would start the app again"
    );
  }

  async function apply(command: Command) {
    if (command.type === NativeMessageType.UPDATE) {
      await applyUpdate({
        graph,
        boundaries: command.boundaries,
        invalidated: command.invalidated,
        modules: command.modules
      });
      return;
    }

    const isStart = command.type === NativeMessageType.START;
    if (!isStart && isRunning) {
      hold(command.invalidated);
      return;
    }

    if (isStart) {
      entry = command.entry;
    }

    if (entry === undefined) {
      throw new Error("svelte-hot: restart came before start");
    }

    await swapModules({
      graph,
      roots: [entry],
      invalidated: isStart ? [] : command.invalidated,
      modules: isStart ? [] : command.modules
    });
    isRunning = true;
  }

  async function run(command: Command) {
    try {
      await apply(command);
      send({
        type: NativeMessageType.APPLIED,
        isOk: true
      });
    } catch (error) {
      console.error(errorText(error));
      send({
        type: NativeMessageType.APPLIED,
        isOk: false,
        message: errorMessage(error)
      });
    }
  }

  /** Commands run one at a time, in the order the server sent them. */
  let queue = Promise.resolve();

  function receive(message: ServerMessage) {
    if (message.type === NativeMessageType.MODULE) {
      fetches.get(message.requestId)?.resolve(message.code);
      fetches.delete(message.requestId);
      return;
    }

    if (message.type === NativeMessageType.FAILED) {
      fetches.get(message.requestId)?.reject(new Error(message.message));
      fetches.delete(message.requestId);
      return;
    }

    // A compile is answered at once, ahead of the queue: the command that runs may be waiting for it.
    if (message.type === NativeMessageType.COMPILE) {
      send(compile(message));
      return;
    }

    queue = queue.then(() => run(message));
  }

  transport.listen({
    message(json) {
      const message = serverMessageSchema.safeParse(json);
      if (message.success) {
        receive(message.data);
      } else {
        console.error(`svelte-hot runtime: unknown message: ${message.error.message}`);
      }
    },
    malformed: reason => console.error(`svelte-hot runtime: unreadable line: ${reason}`),
    closed: onClosed
  });
  return {
    reportBroken() {
      send({ type: NativeMessageType.BROKEN });
    }
  };
}
