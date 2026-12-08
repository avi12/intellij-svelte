import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";

import { parseEngine } from "#src/dev/native/loading/engine-module.js";
import { createModuleGraph } from "#src/dev/native/loading/module-graph.js";
import { reloadable } from "#src/dev/native/loading/reload-modules.js";

import * as bundled from "./engine.ts";

const MODULE = {
  id: "/project/a.ts",
  code: "export const a = 1;"
};

async function newGraph(engine: () => typeof bundled) {
  return createModuleGraph({
    fetchCode: async () => "",
    send() {},
    engine
  });
}

test("a replaced engine works on the state the graph already holds", async () => {
  let engine = bundled;
  const graph = await newGraph(() => engine);
  graph.supply([MODULE]);
  assert.deepEqual(
    graph.held().map(({ id }) => id),
    [MODULE.id]
  );

  engine = {
    ...bundled,
    graphEngine: {
      ...bundled.graphEngine,
      held: context =>
        bundled.graphEngine.held(context).map(module => ({
          ...module,
          code: "replaced"
        }))
    }
  };
  assert.equal(graph.held()[0]?.code, "replaced");
  assert.equal(graph.current(MODULE.id)?.id, MODULE.id);
});

test("an engine imported again is another copy of the code that serves the same state", async () => {
  const loaded = await reloadable({
    file: path.join(import.meta.dirname, "engine.ts"),
    make: async module => parseEngine(module),
    isWatched: false
  });
  const fresh = loaded.current();
  assert.notEqual(fresh.graphEngine, bundled.graphEngine);
  const graph = await newGraph(() => bundled);
  graph.supply([MODULE]);
  const again = await newGraph(() => fresh);
  again.supply([MODULE]);
  assert.deepEqual(again.held(), graph.held());
  loaded.close();
});

test("an engine built for another shape of the graph's state is refused", () => {
  assert.throws(
    () =>
      parseEngine({
        ...bundled,
        GRAPH_STATE_SHAPE: 99
      }),
    /next `dev` run/u
  );
  assert.throws(() => parseEngine({}), /Invalid input/u);
});
