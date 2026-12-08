import type { createModuleGraph, ModuleVersion } from "#src/dev/native/loading/module-graph.js";
import type { Boundary, PushedModule } from "#src/dev/native/protocol.js";

type ModuleGraph = Awaited<ReturnType<typeof createModuleGraph>>;

async function disposeAll({ graph, versions }: { graph: ModuleGraph; versions: ModuleVersion[] }) {
  for (const { id, disposes, timers } of versions) {
    for (const timer of timers) {
      clearTimeout(timer);
    }

    timers.clear();
    const data = graph.dataOf(id);
    for (const dispose of disposes) {
      await dispose(data);
    }
  }
}

/**
 * Replaces the `invalidated` modules: takes the new code the server sent, fetches what else the `roots` need,
 * disposes the old versions, and imports the roots again. When any of it fails, the graph goes back to the old versions.
 *
 * @param options - The graph, the modules to import again, the ones to drop, and the code sent for them.
 * @returns The old versions, and each root's new module by id.
 * @throws {Error} When a module cannot be fetched or fails to run, or a dispose callback throws.
 * @example
 *   await swapModules({ graph, roots: [entry], invalidated, modules });
 */
export async function swapModules({
  graph,
  roots,
  invalidated,
  modules
}: {
  graph: ModuleGraph;
  roots: readonly string[];
  invalidated: readonly string[];
  modules: readonly PushedModule[];
}) {
  const { dropped, restore } = graph.drop(invalidated);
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
    const loaded = new Map<string, unknown>();
    for (const id of roots) {
      loaded.set(id, await graph.load(id));
    }

    return {
      dropped,
      loaded
    };
  } catch (error) {
    restore();
    throw error;
  }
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
  const { dropped, loaded } = await swapModules({
    graph,
    roots: [...new Set(boundaries.map(({ id }) => id))],
    invalidated,
    modules
  });
  for (const { id, acceptedBy } of boundaries) {
    const callbacks =
      id === acceptedBy
        ? dropped.find(version => version.id === id)?.accepts
        : graph.current(acceptedBy)?.dependencyAccepts.get(id);
    for (const accept of callbacks ?? []) {
      await accept(loaded.get(id));
    }
  }
}
