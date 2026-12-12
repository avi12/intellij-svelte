import { registerHooks } from "node:module";

import { errorMessage, errorText } from "#src/lib/errors.js";
import type { Transport } from "#src/transport/transport.js";

import { CLASSES_KEY } from "./classes/contract.ts";
import { createClassRegistry } from "./classes/registry.ts";
import type { createCompiler } from "./compiler/compiler.ts";
import * as bundled from "./engine/engine.ts";
import { dependencyHooks } from "./loading/dependency-hooks.ts";
import { trackDependencies } from "./loading/dependency-versions.ts";
import { createModuleGraph, type Engine } from "./loading/module-graph.ts";
import { NativeMessageType, type RuntimeMessage, type ServerMessage, serverMessageSchema } from "./protocol.ts";

// The runtime of `tooling/PROTOCOL.md`: the Node process that runs the modules the server sends.

type Command = Extract<ServerMessage, { type: "start" | "update" | "restart" }>;

/**
 * Runs the project's modules as the server at the other end of `transport` commands, and registers the Node hooks
 * that load them. Call it once in a process.
 *
 * @param options - The link to the server, what answers its compile requests, what runs when it closes the
 *   link, the project folder, what hears of packages installed again, and the engine that is current (the one bundled with the runtime when none is given).
 * @returns `sync`, which waits for the edits made so far, `reportBroken`, which has the server start the
 *   modules afresh on the next change, and `adopt`, which moves the link to a server that replaced the first.
 * @example
 *   const runtime = await connectRuntime({ transport, compile, onClosed: () => process.exit(0) });
 */
export async function connectRuntime({
  transport,
  compile,
  onClosed,
  engine = () => bundled,
  root = process.cwd(),
  onDependencies = () => {}
}: {
  transport: Transport<RuntimeMessage>;
  compile: Awaited<ReturnType<typeof createCompiler>>;
  onClosed: () => void;
  engine?: () => Engine;
  root?: string;
  onDependencies?: (packages: ReadonlySet<string>) => void;
}) {
  const fetches = new Map<number, PromiseWithResolvers<string> & { id: string }>();
  let link = transport;
  let fetchCount = 0;
  const syncs = new Map<number, () => void>();
  let syncCount = 0;
  let isServerGone = false;
  let entry: string | undefined;

  function send(message: RuntimeMessage) {
    link.send(message);
  }

  function fetchCode(id: string) {
    fetchCount += 1;
    const pending = Promise.withResolvers<string>();
    fetches.set(fetchCount, {
      ...pending,
      id
    });
    send({
      type: NativeMessageType.FETCH,
      requestId: fetchCount,
      id
    });
    return pending.promise;
  }

  process.setSourceMapsEnabled(true);
  Object.assign(globalThis, { [Symbol.for(CLASSES_KEY)]: createClassRegistry() });
  const graph = await createModuleGraph({
    fetchCode,
    send,
    engine
  });
  // The hooks registered last run first: the graph's pass what is not a project module on to the others, and last to
  // Svelte's, which `boot.ts` registered before this module was loaded.
  registerHooks(dependencyHooks());
  registerHooks(graph.hooks);
  const dependencies = trackDependencies({
    root,
    onChange({ importers, packages }) {
      onDependencies(packages);
      const ids = graph.held().flatMap(({ id }) => (importers.has(graph.current(id)?.url ?? "") ? [id] : []));
      console.error(
        `[hot] installed again: ${[...packages].map(folder => folder.split("/node_modules/").at(-1)).join(", ")}`
      );
      send({
        type: NativeMessageType.CHANGED,
        ids
      });
    }
  });
  registerHooks(dependencies.hooks);

  async function apply(command: Command) {
    if (command.type === NativeMessageType.UPDATE) {
      await engine().applyUpdate({
        graph,
        boundaries: command.boundaries,
        invalidated: command.invalidated,
        modules: command.modules
      });
      return;
    }

    // A restart runs the entry again; the plugin it describes updates the one that runs
    const isStart = command.type === NativeMessageType.START;
    if (isStart) {
      entry = command.entry;
    }

    if (entry === undefined) {
      throw new Error("svelte-hot: restart came before start");
    }

    await engine().swapModules({
      graph,
      roots: [entry],
      invalidated: isStart ? [] : command.invalidated,
      modules: isStart ? [] : command.modules
    });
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

    if (message.type === NativeMessageType.SYNCED) {
      syncs.get(message.requestId)?.();
      syncs.delete(message.requestId);
      return;
    }

    // A compile is answered at once, ahead of the queue: the command that runs may be waiting for it.
    if (message.type === NativeMessageType.COMPILE) {
      // A compiler that fails to load still answers, or the server waits out its limit for nothing
      void Promise.resolve(compile(message))
        .catch((error: unknown) => ({
          type: NativeMessageType.COMPILE_FAILED,
          requestId: message.requestId,
          message: errorMessage(error),
          inputs: []
        }))
        .then(send);
      return;
    }

    queue = queue.then(() => run(message));
  }

  function releaseSyncs() {
    for (const resolve of syncs.values()) {
      resolve();
    }

    syncs.clear();
  }

  function listen(next: Transport<RuntimeMessage>) {
    next.listen({
      message(json) {
        const message = serverMessageSchema.safeParse(json);
        if (message.success) {
          receive(message.data);
        } else {
          console.error(`svelte-hot runtime: unknown message: ${message.error.message}`);
        }
      },
      malformed: reason => console.error(`svelte-hot runtime: unreadable line: ${reason}`),
      closed() {
        // The end of a replaced server's link says nothing about the one that runs
        if (next !== link) {
          return;
        }

        // A server that is gone has no edits left to send
        releaseSyncs();
        isServerGone = true;
        onClosed();
      }
    });
  }

  listen(transport);
  return {
    /** Takes the link to a server that replaced the one before, and tells it what runs. */
    adopt(next: Transport<RuntimeMessage>) {
      link = next;
      isServerGone = false;
      listen(next);
      // After the commands the old server sent, so the new one hears what then runs
      queue = queue.then(() => {
        releaseSyncs();
        send({
          type: NativeMessageType.ADOPT,
          modules: graph.held()
        });
        // What the old server never answered is asked again
        for (const [requestId, { id }] of fetches) {
          send({
            type: NativeMessageType.FETCH,
            requestId,
            id
          });
        }
      });
    },
    /** Settles once every edit made before the call is applied, or has failed to. */
    async sync() {
      if (isServerGone) {
        return;
      }

      const { promise, resolve } = Promise.withResolvers<undefined>();
      syncCount += 1;
      syncs.set(syncCount, () => resolve(undefined));
      send({
        type: NativeMessageType.SYNC,
        requestId: syncCount
      });
      await promise;
      // The server sent what the edits call for ahead of its answer, so those commands are in the queue
      await queue;
    },
    reportBroken() {
      send({ type: NativeMessageType.BROKEN });
    }
  };
}
