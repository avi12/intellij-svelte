import type { GraphState, ModuleExports } from "#src/dev/native/engine/graph-state.js";

// What a module imports from another reads the version that is current at each access, not the one that was current
// when it imported: work the old code started (a fetch, a stream, a child process, a timer) that is still in flight
// when the other module is swapped hands its result to the new code, and nothing is aborted or started again.

const namespaces = new WeakMap<GraphState, Map<string, ModuleExports>>();

function emptyNamespace() {
  const target: ModuleExports = Object.create(null);
  Object.defineProperty(target, Symbol.toStringTag, { value: "Module" });
  return target;
}

/**
 * The namespace of a project module that follows its versions: one object per module, whose bindings are those of
 * the version that runs now.
 *
 * @example
 *   const namespace = liveNamespace({ state, id, first: version.exports });
 */
export function liveNamespace({
  state,
  id,
  first
}: {
  state: GraphState;
  id: string;
  first: ModuleExports | undefined;
}) {
  const ofState = namespaces.get(state) ?? new Map<string, ModuleExports>();
  namespaces.set(state, ofState);
  const known = ofState.get(id);
  if (known) {
    return known;
  }

  // Between the drop of a version and the run of the next, the last one that ran answers; it is let go of once the
  // next one runs, so the namespace keeps no replaced version alive
  const target = emptyNamespace();
  let last = first;
  function read() {
    last = state.versions.get(id)?.exports ?? last;
    return last ?? target;
  }

  const namespace = new Proxy(target, {
    get: (_, key) => (typeof key === "string" ? read()[key] : undefined),
    has: (_, key) => key in read(),
    ownKeys: () => [...Object.getOwnPropertyNames(read()), ...Object.getOwnPropertySymbols(read())],
    getOwnPropertyDescriptor: (_, key) => Object.getOwnPropertyDescriptor(read(), key)
  });
  ofState.set(id, namespace);
  return namespace;
}
