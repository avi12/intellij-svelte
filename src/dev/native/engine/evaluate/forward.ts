import type { GraphState } from "#src/dev/native/engine/graph-state.js";

// A module's own top-level functions, as `__vite_ssr_forward__` of the function format binds them (`hot-core`'s
// `function_format/forward.rs`): a continuation of an older version (a fetch's answer, a stream's data, a timer) that
// calls one by name runs the version that ran last, as one that calls an imported function does through the live
// namespace. One forwarder per module and name; it holds only the newest version's function.

type Callable = (...given: unknown[]) => unknown;

function isCallable(value: unknown): value is Callable {
  return typeof value === "function";
}

interface Forward {
  latest: Callable;
  forwarder: Callable;
}

const forwards = new WeakMap<GraphState, Map<string, Forward>>();

/**
 * The function that calls the newest version of a module's top-level function `name`, made the newest by this call.
 *
 * @example
 *   onDone = forwardFunction({ state, id, name: "onDone", latest: onDone });
 */
export function forwardFunction({
  state,
  id,
  name,
  latest
}: {
  state: GraphState;
  id: string;
  name: string;
  latest: unknown;
}) {
  if (!isCallable(latest)) {
    return latest;
  }

  const ofState = forwards.get(state) ?? new Map<string, Forward>();
  forwards.set(state, ofState);
  const key = `${id}\0${name}`;
  const known = ofState.get(key);
  const callable = latest;
  if (known) {
    known.latest = callable;
    return known.forwarder;
  }

  const forward: Forward = {
    latest: callable,
    forwarder: callable
  };
  // A top-level function is called plainly, never on an object, so no `this` is carried
  function forwarder(...given: unknown[]) {
    return forward.latest(...given);
  }

  Object.defineProperty(forwarder, "name", { value: name });
  forward.forwarder = forwarder;
  ofState.set(key, forward);
  return forwarder;
}
