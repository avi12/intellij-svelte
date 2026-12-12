import path from "node:path";

import { createModuleGraph } from "#src/dev/native/loading/module-graph.js";

// Reloads one module many times and says how many of its versions are still alive after a collection. Runs in a child
// Node with `--expose-gc`, since a version that is still referenced by anything would show here.

const RELOADS = 200;
const COLLECTIONS = 3;
const PAUSE_MS = 20;
const MODULE_ID = path.resolve("retained.ts");
const CODE = `const big = new Array(2000).fill(0).map((_, index) => ({ index, text: "x".repeat(50) }));
__vite_ssr_exportName__("big", () => big);`;

async function reloadMany() {
  const graph = await createModuleGraph({
    fetchCode: async () => CODE,
    send() {}
  });
  const refs: WeakRef<object>[] = [];
  for (let reload = 0; reload < RELOADS; reload += 1) {
    graph.supply([
      {
        id: MODULE_ID,
        code: CODE
      }
    ]);
    const exports = await graph.load(MODULE_ID);
    const big: unknown = typeof exports === "object" && exports !== null && "big" in exports ? exports.big : undefined;
    if (typeof big === "object" && big !== null) {
      refs.push(new WeakRef(big));
    }

    const { retire } = graph.drop([MODULE_ID]);
    retire();
  }

  for (let round = 0; round < COLLECTIONS; round += 1) {
    await new Promise(resolve => setTimeout(resolve, PAUSE_MS));
    globalThis.gc?.();
  }

  return refs.filter(ref => ref.deref() !== undefined).length;
}

console.log(
  JSON.stringify({
    reloads: RELOADS,
    alive: await reloadMany()
  })
);
