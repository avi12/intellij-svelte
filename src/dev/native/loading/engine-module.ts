import { z } from "zod";

import { GRAPH_STATE_SHAPE } from "#src/dev/native/engine/graph-state.js";

import type { Engine } from "./module-graph.ts";

const ENGINE_MEMBERS = ["graphEngine", "applyUpdate", "swapModules", "GRAPH_STATE_SHAPE"];

function isEngine(value: unknown) {
  return typeof value === "object" && value !== null && ENGINE_MEMBERS.every(member => member in value);
}

/**
 * Takes a freshly imported `engine.ts` as the engine of the run, when it works on the state the run holds.
 *
 * @param module - What the import gave.
 * @returns The engine.
 * @throws {Error} When the module is not an engine, or was written for another shape of the graph's state, which
 *   only a new run can start with; the engine that runs is then kept.
 * @example
 *   const engine = await reloadable({ file, make: async module => parseEngine(module), isWatched: true });
 */
export function parseEngine(module: unknown) {
  const engine = z.custom<Engine>(isEngine).parse(module);
  if (engine.GRAPH_STATE_SHAPE !== GRAPH_STATE_SHAPE) {
    throw new Error("it changes the shape of what the module graph holds, which waits for the next `dev` run");
  }

  return engine;
}
