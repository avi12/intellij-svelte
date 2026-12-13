import type { HotRegistrations } from "./hot.ts";

// What the module graph holds while the plugin runs. This file stays loaded for the whole run: the behavior that
// works on it (`graph-engine.ts`) is replaced when its file changes, and the state carries over. A change of the
// state's own shape therefore waits for the next run, and a replaced engine that expects another shape is refused.

/** Marks the URL of a project module's version. */
export const VERSION_QUERY = "?svelte-hot=";
export const HOT_KEY = "svelte-hot";
/** Runs before the module's first statement, on its first line, so line numbers stay the server's. */
export const PREAMBLE = `globalThis[Symbol.for(${JSON.stringify(HOT_KEY)})](import.meta);`;
/** The shape of {@link GraphState}: an engine built for another one cannot work on it. */
export const GRAPH_STATE_SHAPE = 1;

/** One version of one module. */
export interface ModuleVersion extends HotRegistrations {
  id: string;
  url: string;
  /** The project modules it imports, statically or through `import("...")` with a literal. */
  imports: string[];
  /** The timers its code started, which end when it is replaced. */
  timers: Set<NodeJS.Timeout>;
  /** In the function format: what it exports, from when it starts to run. Dropped with the version, so it is freed. */
  exports?: ModuleExports;
  /** In the function format: the run, which ends with the exports or the error. */
  evaluation?: Promise<ModuleExports>;
  /** In the function format: whether the run has ended. */
  isSettled?: boolean;
  /**
   * In the function format: the compiled code, whose text is the module's once its source has left `unloaded`. Node
   * keeps that text for as long as the function lives, so holding the source as well would keep two copies.
   */
  compiled?: ModuleFunction;
}

/** A module in the function format, compiled: an async function of the helpers its code calls. */
export type ModuleFunction = (...helpers: unknown[]) => Promise<unknown>;

/** The exports of a module that runs as a function. */
export type ModuleExports = Record<string, unknown>;

/**
 * The state of a module graph.
 *
 * @returns Empty state: the versions held, the requests in flight, the code Node has not loaded yet, the versions
 *   that have not run their first statement, the data that outlives versions and the timers by URL.
 * @example
 *   const state = createGraphState();
 */
export function createGraphState() {
  return {
    shape: GRAPH_STATE_SHAPE,
    versions: new Map<string, ModuleVersion>(),
    versionCount: 0,
    requests: new Map<string, Promise<ModuleVersion>>(),
    unloaded: new Map<string, string>(),
    unevaluated: new Map<string, ModuleVersion>(),
    hotData: new Map<string, Record<string, unknown>>(),
    timersByUrl: new Map<string, Set<NodeJS.Timeout>>()
  };
}

/** What a graph holds. */
export type GraphState = ReturnType<typeof createGraphState>;
