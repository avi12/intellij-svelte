import type { LoadFnOutput, LoadHookContext, ResolveFnOutput, ResolveHookContext } from "node:module";

import * as current from "#src/dev/native/engine/engine.js";
import { createGraphState, HOT_KEY } from "#src/dev/native/engine/graph-state.js";
import type { PushedModule, RuntimeMessage } from "#src/dev/native/protocol.js";

import { trackTimers } from "./timers.ts";

export type { ModuleVersion } from "#src/dev/native/engine/graph-state.js";

/** What the graph runs with: the module of `engine.ts`, which a development run replaces when its folder changes. */
export type Engine = typeof current;

/**
 * The runtime's cache of project modules: fetches their code from the server, gives Node the hooks that load it,
 * and swaps versions with a way back. It holds the state and the registrations that must outlive an edit of the
 * runtime's own code, and does each thing through the newest engine.
 *
 * @param options - How a module's code is asked for, the way to the server, and the engine that is current.
 * @returns The graph.
 * @example
 *   const graph = await createModuleGraph({ fetchCode, send });
 *   registerHooks(graph.hooks);
 */
export async function createModuleGraph({
  fetchCode,
  send,
  engine = () => current
}: {
  fetchCode: (id: string) => Promise<string>;
  send: (message: RuntimeMessage) => void;
  engine?: () => Engine;
}) {
  await engine().graphEngine.initializeEngine();
  const state = createGraphState();
  const context = {
    state,
    fetchCode,
    send
  };
  trackTimers(url => state.timersByUrl.get(url));
  Object.defineProperty(globalThis, Symbol.for(HOT_KEY), {
    configurable: true,
    value: (meta: { url: string }) =>
      engine().graphEngine.attachHot({
        context,
        meta
      })
  });

  return {
    held: () => engine().graphEngine.held(context),
    hooks: {
      resolve: (
        specifier: string,
        hook: ResolveHookContext,
        nextResolve: (specifier: string, context?: Partial<ResolveHookContext>) => ResolveFnOutput
      ) =>
        engine().graphEngine.resolveHook({
          context,
          specifier,
          hook,
          nextResolve
        }),
      load: (
        url: string,
        hook: LoadHookContext,
        nextLoad: (url: string, context?: Partial<LoadHookContext>) => LoadFnOutput
      ) =>
        engine().graphEngine.loadHook({
          context,
          url,
          hook,
          nextLoad
        })
    },
    /** The version of a module that is current, when one was fetched. */
    current: (id: string) => state.versions.get(id),
    /** The `import.meta.hot.data` of a module, the same object for all its versions. */
    dataOf: (id: string) =>
      engine().graphEngine.dataOf({
        context,
        id
      }),
    prefetch: (id: string) =>
      engine().graphEngine.prefetch({
        context,
        id
      }),
    /** Imports the current version of a module, fetching what it needs first. */
    load: (id: string) =>
      engine().graphEngine.loadModule({
        context,
        id
      }),
    /** Makes the code the server sent the current version of each module, so none of it is fetched. */
    supply: (modules: readonly PushedModule[]) =>
      engine().graphEngine.supply({
        context,
        modules
      }),
    /**
     * Forgets the current versions of `ids`.
     *
     * @returns The versions forgotten, and `restore`, which puts the graph back as it was.
     */
    drop: (ids: readonly string[]) =>
      engine().graphEngine.drop({
        context,
        ids
      })
  };
}
