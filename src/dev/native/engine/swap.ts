import { settleForwards } from "#src/dev/native/engine/evaluate/forward.js";
import type { createModuleGraph, ModuleVersion } from "#src/dev/native/loading/module-graph.js";
import * as timers from "#src/dev/native/loading/timers.js";
import type { Boundary, PushedModule } from "#src/dev/native/protocol.js";
import * as leftBehind from "#src/ide/editor/embeds/left-behind.js";
import * as settleKey from "#src/vite/settle-key.js";

type ModuleGraph = Awaited<ReturnType<typeof createModuleGraph>>;

const DISPOSE_LIMIT_MS = 5000;

// The engine is imported again after a rebuild, but what it imports from outside its folder is not: the runtime keeps
// the copy it started with. So those modules are reached through their namespace, which links even when the running
// copy is older than the engine, and a function the copy does not have yet is looked for before it is called.
// A runtime that started before timers were handed over clears the old version's timers, as it did then.
const CAN_HAND_OVER = typeof Object.getOwnPropertyDescriptor(timers, "offerTimers")?.value === "function";

function clearTimers({ timers: owned }: ModuleVersion) {
  for (const timer of owned) {
    clearTimeout(timer);
  }

  owned.clear();
}

// The new code is already here: an old version that fails to let go, or never finishes doing so, must not keep it
// out, on this edit and every later one
async function disposeSafely(dispose: () => unknown) {
  const limit = Promise.withResolvers<never>();
  const timer = setTimeout(() => {
    limit.reject(new Error(`svelte-hot: a dispose callback did not finish in ${DISPOSE_LIMIT_MS} ms, so it is left`));
  }, DISPOSE_LIMIT_MS);
  try {
    await Promise.race([dispose(), limit.promise]);
  } catch (error) {
    console.error(error);
  } finally {
    clearTimeout(timer);
  }
}

/** A new module, and the callbacks that take it. */
interface Delivery {
  callbacks: ModuleVersion["accepts"];
  module: unknown;
}

/**
 * Gives each new module to the callbacks that take it, then draws what they asked for. One that fails does not keep
 * the others from their new versions.
 *
 * @throws {unknown} The first failure of a callback or of a draw.
 */
async function deliver(deliveries: readonly Delivery[]) {
  const failures: unknown[] = [];
  for (const { callbacks, module } of deliveries) {
    for (const accept of callbacks) {
      try {
        await accept(module);
      } catch (error) {
        failures.push(error);
      }
    }
  }

  // Svelte draws later by itself, after the server heard that all is well
  const settle: unknown = Object.getOwnPropertyDescriptor(globalThis, Symbol.for(settleKey.SETTLE_KEY))?.value;
  const failedDraw: unknown = typeof settle === "function" ? settle() : undefined;
  if (failedDraw !== undefined) {
    failures.push(failedDraw);
  }

  if (failures.length > 0) {
    throw failures[0];
  }
}

async function disposeAll({ graph, versions }: { graph: ModuleGraph; versions: ModuleVersion[] }) {
  const isTearingDown = versions.some(({ disposes }) => disposes.length > 0);
  if (isTearingDown) {
    leftBehind.countHotTeardown();
  }

  for (const { id, disposes } of versions) {
    const data = graph.dataOf(id);
    for (const dispose of disposes) {
      await disposeSafely(() => dispose(data));
    }
  }
}

interface Swap {
  graph: ModuleGraph;
  roots: readonly string[];
  invalidated: readonly string[];
  modules: readonly PushedModule[];
}

/**
 * Takes the new code, fetches what else the `roots` need, disposes the old versions, and imports the roots again.
 * When a fetch or an import fails, the graph goes back to the old versions.
 */
async function replaceVersions({ graph, roots, invalidated, modules }: Swap) {
  const { dropped, restore, retire } = graph.drop(invalidated);
  try {
    graph.supply(modules);
    // Everything is fetched before anything is disposed, so a fetch that fails leaves the old modules untouched.
    for (const root of roots) {
      await graph.prefetch(root);
    }

    await disposeAll({
      graph,
      versions: dropped
    });
    for (const version of dropped) {
      if (CAN_HAND_OVER) {
        timers.offerTimers(version);
      } else {
        clearTimers(version);
      }
    }

    const loaded = new Map<string, unknown>();
    for (const id of roots) {
      loaded.set(id, await graph.load(id));
    }

    // Only now: older versions' calls of their own functions reach the new ones, and a swap that failed leaves them
    // calling what ran
    settleForwards(invalidated.map(id => graph.current(id)));
    // Only now: what failed to load leaves the old versions running, their timers included
    for (const { id, url } of CAN_HAND_OVER ? dropped : []) {
      timers.settleTimers({
        url,
        owner: graph.current(id)?.timers
      });
    }

    retire();
    return {
      dropped,
      loaded
    };
  } catch (error) {
    for (const { url } of CAN_HAND_OVER ? dropped : []) {
      timers.withdrawTimers(url);
    }

    restore();
    throw error;
  }
}

/**
 * Replaces the `invalidated` modules and runs the `roots` again, which is how an edit that reaches the entry applies.
 * What accepted its own updates, such as a component that is open, then takes its new version, as in an update:
 * without that, it would keep running the old code until it is opened again.
 *
 * @param options - The graph, the modules to import again, the ones to drop, and the code sent for them.
 * @throws {Error} When a module cannot be fetched or fails to run, or an accept callback throws.
 * @example
 *   await swapModules({ graph, roots: [entry], invalidated, modules });
 */
export async function swapModules(swap: Swap) {
  const { graph, roots } = swap;
  const { dropped } = await replaceVersions(swap);
  const deliveries = [];
  for (const { id, accepts } of dropped) {
    // A root has run already; a module that is gone has no new version to take
    const isReplaced = accepts.length > 0 && !roots.includes(id) && graph.current(id) !== undefined;
    if (isReplaced) {
      deliveries.push({
        callbacks: accepts,
        module: await graph.load(id)
      });
    }
  }

  await deliver(deliveries);
}

/**
 * Swaps the boundaries of an update and hands each new module to whoever takes it: the old version's own
 * callbacks, or those of the module that accepted the dependency, as in Vite.
 *
 * @param options - The graph, the boundaries the server found, the modules to drop, and the code sent for them.
 * @throws {Error} When the swap or an accept callback fails.
 * @example
 *   await applyUpdate({ graph, boundaries, invalidated, modules });
 */
export async function applyUpdate({
  graph,
  boundaries,
  invalidated,
  modules
}: {
  graph: ModuleGraph;
  boundaries: readonly Boundary[];
  invalidated: readonly string[];
  modules: readonly PushedModule[];
}) {
  const { dropped, loaded } = await replaceVersions({
    graph,
    roots: [...new Set(boundaries.map(({ id }) => id))],
    invalidated,
    modules
  });
  await deliver(
    boundaries.map(({ id, acceptedBy }) => {
      const callbacks =
        id === acceptedBy
          ? dropped.find(version => version.id === id)?.accepts
          : graph.current(acceptedBy)?.dependencyAccepts.get(id);
      return {
        callbacks: callbacks ?? [],
        module: loaded.get(id)
      };
    })
  );
}
