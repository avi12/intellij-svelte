import path from "node:path";

import { createModuleGraph } from "#src/dev/native/loading/module-graph.js";

// Reloads one module many times and says how many of its versions are still alive after a collection. Runs in a child
// Node with `--expose-gc`, since a version that is still referenced by anything would show here. With the argument
// `through-reexport`, the module imports one that is never reloaded and re-exports another (`export *`), so the
// versions that imported it first are what its getters could keep.

const RELOADS = 200;
const COLLECTIONS = 3;
const PAUSE_MS = 20;
const THROUGH_REEXPORT = "through-reexport";
const MODULE_ID = path.resolve("retained.ts");
const STABLE_ID = path.resolve("stable.ts");
const LEAF_ID = path.resolve("leaf.ts");
const BIG = `const big = new Array(2000).fill(0).map((_, index) => ({ index, text: "x".repeat(50) }));
__vite_ssr_exportName__("big", () => big);`;
const IS_THROUGH_REEXPORT = process.argv.includes(THROUGH_REEXPORT);
const CODE = IS_THROUGH_REEXPORT ? `${BIG}\nawait __vite_ssr_import__(${JSON.stringify(STABLE_ID)});` : BIG;
const STABLE_MODULES = IS_THROUGH_REEXPORT
  ? [
      {
        id: STABLE_ID,
        code: `__vite_ssr_exportAll__(await __vite_ssr_import__(${JSON.stringify(LEAF_ID)}));`
      },
      {
        id: LEAF_ID,
        code: `__vite_ssr_exportName__("leaf", () => 1);`
      }
    ]
  : [];

async function reloadMany() {
  const graph = await createModuleGraph({
    fetchCode: async id => STABLE_MODULES.find(module => module.id === id)?.code ?? CODE,
    send() {}
  });
  graph.supply(STABLE_MODULES);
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

  return {
    alive: refs.filter(ref => ref.deref() !== undefined).length,
    isFirstAlive: refs[0]?.deref() !== undefined
  };
}

console.log(
  JSON.stringify({
    reloads: RELOADS,
    ...(await reloadMany())
  })
);
