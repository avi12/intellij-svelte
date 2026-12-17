import assert from "node:assert/strict";
import path from "node:path";
import { after, before, test } from "node:test";

import { swapModules } from "#src/dev/native/engine/swap.js";
import { createModuleGraph } from "#src/dev/native/loading/module-graph.js";
import { MODULE_FORMAT_ENV, ModuleFormat } from "#src/dev/native/module-format.js";

const previous = process.env[MODULE_FORMAT_ENV];
before(() => {
  process.env[MODULE_FORMAT_ENV] = ModuleFormat.FUNCTION;
});
after(() => {
  if (previous === undefined) {
    delete process.env[MODULE_FORMAT_ENV];
  } else {
    process.env[MODULE_FORMAT_ENV] = previous;
  }
});

const HANDLER = path.resolve("in-flight-handler.ts").replaceAll("\\", "/");
const REQUEST = path.resolve("in-flight-request.ts").replaceAll("\\", "/");

/** A handler module of one version: it writes what it was handed, under its version. */
function handlerOf(version: string) {
  return `__vite_ssr_exportName__("onDone", () => onDone);function onDone(value) { globalThis.inFlightBox.seen.push("${version}:" + value); }`;
}

/** Starts a request whose answer comes later, as a fetch does, and hands it to the imported handler. */
const REQUEST_CODE = `const h = await __vite_ssr_import__(${JSON.stringify(HANDLER)}, {"importedNames":["onDone"]});
new Promise(resolve => { globalThis.inFlightBox.answer = resolve; }).then(value => (0, h.onDone)(value));`;

interface InFlight {
  seen: string[];
  answer?: (value: string) => void;
}

test("a request in flight while its handler is swapped answers into the new handler", async () => {
  const box: InFlight = { seen: [] };
  Object.assign(globalThis, { inFlightBox: box });
  const modules: Record<string, string> = {
    [HANDLER]: handlerOf("old"),
    [REQUEST]: REQUEST_CODE
  };
  const graph = await createModuleGraph({
    async fetchCode(id) {
      return modules[id] ?? "";
    },
    send() {}
  });
  graph.supply(
    Object.entries(modules).map(([id, code]) => ({
      id,
      code
    }))
  );
  await graph.load(REQUEST);

  modules[HANDLER] = handlerOf("new");
  await swapModules({
    graph,
    roots: [HANDLER],
    invalidated: [HANDLER],
    modules: [
      {
        id: HANDLER,
        code: handlerOf("new")
      }
    ]
  });
  box.answer?.("answer");
  await new Promise(resolve => setImmediate(resolve));

  assert.deepEqual(box.seen, ["new:answer"]);
});
