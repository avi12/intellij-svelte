// What the runtime does with the graph and the server's commands: the one module a development run imports again
// when any file of this folder changes. It holds nothing; the state lives in `graph-state.ts`.

export { GRAPH_STATE_SHAPE } from "./graph-state.ts";
export * as graphEngine from "./graph-engine.ts";
export { applyUpdate, swapModules } from "./swap.ts";
