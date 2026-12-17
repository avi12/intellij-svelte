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

const TICKER = path.resolve("in-flight-ticker.ts").replaceAll("\\", "/");

/** A module of one version that starts an interval and a timeout, each writing under its version. */
function tickerOf(version: string) {
  return `setInterval(() => globalThis.inFlightBox.seen.push("${version}:tick"), 20);
setTimeout(() => globalThis.inFlightBox.seen.push("${version}:once"), 60);`;
}

test("a swap hands the old version's timers to the new code: each fires once, into the new callback", async () => {
  const box: InFlight = { seen: [] };
  Object.assign(globalThis, { inFlightBox: box });
  const graph = await createModuleGraph({
    async fetchCode() {
      return tickerOf("old");
    },
    send() {}
  });
  graph.supply([
    {
      id: TICKER,
      code: tickerOf("old")
    }
  ]);
  await graph.load(TICKER);
  await swapModules({
    graph,
    roots: [TICKER],
    invalidated: [TICKER],
    modules: [
      {
        id: TICKER,
        code: tickerOf("new")
      }
    ]
  });
  await new Promise(resolve => setTimeout(resolve, 110));

  const timers = graph.current(TICKER)?.timers ?? new Set();
  const running = timers.size;
  for (const timer of timers) {
    clearInterval(timer);
  }

  assert.ok(!box.seen.some(entry => entry.startsWith("old")), box.seen.join());
  assert.equal(box.seen.filter(entry => entry === "new:once").length, 1, box.seen.join());
  assert.ok(box.seen.filter(entry => entry === "new:tick").length <= 6, box.seen.join());
  assert.equal(running, 1);
});

const SELF = path.resolve("in-flight-self.ts").replaceAll("\\", "/");

/** A module of one version that starts a request and answers it with a function of its own, as the server sends it. */
function selfOf(version: string) {
  return `onDone = __vite_ssr_forward__("onDone", onDone);
function onDone(value) { globalThis.inFlightBox.seen.push("${version}:" + value); }
new Promise(resolve => { globalThis.inFlightBox.answer ??= resolve; }).then(value => onDone(value));`;
}

test("a request in flight answers into the new version of a handler of its own module", async () => {
  const box: InFlight = { seen: [] };
  Object.assign(globalThis, { inFlightBox: box });
  const graph = await createModuleGraph({
    async fetchCode() {
      return selfOf("old");
    },
    send() {}
  });
  graph.supply([
    {
      id: SELF,
      code: selfOf("old")
    }
  ]);
  await graph.load(SELF);
  await swapModules({
    graph,
    roots: [SELF],
    invalidated: [SELF],
    modules: [
      {
        id: SELF,
        code: selfOf("new")
      }
    ]
  });
  box.answer?.("answer");
  await new Promise(resolve => setImmediate(resolve));

  assert.deepEqual(box.seen, ["new:answer"]);
});

const FAILING = path.resolve("in-flight-failing.ts").replaceAll("\\", "/");

test("a swap that fails leaves an older version's calls of its own functions on the code that ran", async () => {
  const box: InFlight = { seen: [] };
  Object.assign(globalThis, { inFlightBox: box });
  const broken = `${selfOf("new")}\nthrow new Error("the new version fails");`;
  const graph = await createModuleGraph({
    async fetchCode() {
      return selfOf("old");
    },
    send() {}
  });
  graph.supply([
    {
      id: FAILING,
      code: selfOf("old")
    }
  ]);
  await graph.load(FAILING);
  await assert.rejects(
    swapModules({
      graph,
      roots: [FAILING],
      invalidated: [FAILING],
      modules: [
        {
          id: FAILING,
          code: broken
        }
      ]
    })
  );
  box.answer?.("answer");
  await new Promise(resolve => setImmediate(resolve));

  assert.deepEqual(box.seen, ["old:answer"]);
});
