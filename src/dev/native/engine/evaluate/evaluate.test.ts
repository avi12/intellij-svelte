import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";

import { drop, held, initializeEngine, loadModule, supply } from "#src/dev/native/engine/graph-engine.js";
import { createGraphState } from "#src/dev/native/engine/graph-state.js";
import { createModuleGraph } from "#src/dev/native/loading/module-graph.js";
import { MODULE_FORMAT_ENV, ModuleFormat } from "#src/dev/native/module-format.js";

import { importsOfFunctionModule } from "./evaluate.ts";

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

function idOf(name: string) {
  return path.resolve(name).replaceAll("\\", "/");
}

async function graphOf(modules: Record<string, string>) {
  const graph = await createModuleGraph({
    async fetchCode(id) {
      const found = modules[id];
      if (found === undefined) {
        throw new Error(`no module ${id}`);
      }

      return found;
    },
    send() {}
  });
  graph.supply(
    Object.entries(modules).map(([id, code]) => ({
      id,
      code
    }))
  );
  return graph;
}

function exportsOf(value: unknown) {
  assert.ok(typeof value === "object" && value !== null);
  return value;
}

test("the imports of a function module are the project ids its helpers name", () => {
  const code = `const a = await __vite_ssr_import__("/p/a.ts", {"importedNames":["x"]});
const b = await __vite_ssr_import__("external:file:///n/x.js");
const c = __vite_ssr_dynamic_import__("/p/c.ts");
await __vite_ssr_import__("node:fs");`;
  assert.deepEqual(importsOfFunctionModule(code), ["/p/a.ts", "/p/c.ts"]);
});

test("a module that imports another reads its live bindings", async () => {
  const counter = idOf("counter.ts");
  const user = idOf("user.ts");
  const graph = await graphOf({
    [counter]: `__vite_ssr_exportName__("count", () => count);__vite_ssr_exportName__("bump", () => bump);let count = 1;function bump() { count += 1; }`,
    [user]: `__vite_ssr_exportName__("run", () => run);const c = await __vite_ssr_import__(${JSON.stringify(counter)}, {"importedNames":["count","bump"]});
function run() { const before = c.count; (0,c.bump)(); return [before, c.count]; }`
  });
  const exports = exportsOf(await graph.load(user));
  assert.ok("run" in exports && typeof exports.run === "function");
  assert.deepEqual(exports.run(), [1, 2]);
});

test("modules that import each other run, and one sees what the other has exported so far", async () => {
  const first = idOf("first.ts");
  const second = idOf("second.ts");
  const graph = await graphOf({
    [first]: `__vite_ssr_exportName__("early", () => early);const s = await __vite_ssr_import__(${JSON.stringify(second)});function early() { return s.seen(); }`,
    [second]: `__vite_ssr_exportName__("seen", () => seen);const f = await __vite_ssr_import__(${JSON.stringify(first)});function seen() { return typeof f.early; }`
  });
  const exports = exportsOf(await graph.load(first));
  assert.ok("early" in exports && typeof exports.early === "function");
  assert.equal(exports.early(), "function");
});

test("top level await, import.meta and a dynamic import work", async () => {
  const main = idOf("main.ts");
  const other = idOf("other.ts");
  const graph = await graphOf({
    [main]: `__vite_ssr_exportName__("result", () => result);await new Promise(done => setTimeout(done, 5));
const later = await __vite_ssr_dynamic_import__(${JSON.stringify(other)});
const result = [later.value, __vite_ssr_import_meta__.url.includes("main.ts"), typeof __vite_ssr_import_meta__.hot.accept];`,
    [other]: `__vite_ssr_exportName__("value", () => 7);`
  });
  const exports = exportsOf(await graph.load(main));
  assert.ok("result" in exports);
  assert.deepEqual(exports.result, [7, true, "function"]);
});

test("a node: module and an external: URL are imported natively", async () => {
  const main = idOf("natives.ts");
  const graph = await graphOf({
    [main]: `__vite_ssr_exportName__("sep", () => sep);const path = await __vite_ssr_import__("node:path", {"importedNames":["sep"]});const sep = path.sep;`
  });
  const exports = exportsOf(await graph.load(main));
  assert.ok("sep" in exports);
  assert.equal(exports.sep, path.sep);
});

test("a module that throws keeps the line it threw on", async () => {
  const main = idOf("throws.ts");
  const graph = await graphOf({ [main]: `\n\nthrow new Error("boom");` });
  await assert.rejects(graph.load(main), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.match(error.stack ?? "", /throws\.ts\?svelte-hot=\d+:3:/u);
    return true;
  });
});

function retentionAfterReloads(scenario?: string) {
  const child = spawnSync(
    process.execPath,
    [
      "--expose-gc",
      "--import",
      pathToFileURL(path.join(import.meta.dirname, "../../../../../scripts/test/register.ts")).href,
      path.join(import.meta.dirname, "fixtures/retention-child.ts"),
      ...(scenario === undefined ? [] : [scenario])
    ],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        [MODULE_FORMAT_ENV]: ModuleFormat.FUNCTION
      }
    }
  );
  const line = child.stdout.trim().split("\n").at(-1) ?? "";
  const result: unknown = JSON.parse(line);
  assert.ok(
    typeof result === "object" && result !== null && "alive" in result && "isFirstAlive" in result,
    child.stderr
  );
  assert.ok(typeof result.alive === "number" && typeof result.isFirstAlive === "boolean", line);
  return {
    line,
    alive: result.alive,
    isFirstAlive: result.isFirstAlive
  };
}

test("200 reloads of a module leave at most two of its versions alive", () => {
  const { line, alive } = retentionAfterReloads();
  assert.ok(alive <= 2, line);
});

test("a module that re-exports another does not keep the replaced version that first imported it", () => {
  const { line, alive, isFirstAlive } = retentionAfterReloads("through-reexport");
  assert.ok(!isFirstAlive, `the first version is still held: ${line}`);
  assert.ok(alive <= 2, line);
});

test("a module waits for a sibling that is still running its top level await", async () => {
  const slow = idOf("slow.ts");
  const fast = idOf("fast.ts");
  const main = idOf("waits.ts");
  const graph = await graphOf({
    [slow]: `__vite_ssr_exportName__("ready", () => ready);await new Promise(done => setTimeout(done, 20));const ready = "ready";`,
    [fast]: `__vite_ssr_exportName__("seen", () => seen);const slow = await __vite_ssr_import__(${JSON.stringify(slow)});const seen = slow.ready;`,
    [main]: `__vite_ssr_exportName__("both", () => both);
const started = __vite_ssr_dynamic_import__(${JSON.stringify(slow)});
const quick = await __vite_ssr_import__(${JSON.stringify(fast)});
const both = [(await started).ready, quick.seen];`
  });
  const exports = exportsOf(await graph.load(main));
  assert.ok("both" in exports);
  assert.deepEqual(exports.both, ["ready", "ready"]);
});

test("a relative import the code computes starts at the module's folder", async () => {
  const main = idOf("dir/relative.ts");
  const other = idOf("dir/neighbor.ts");
  const graph = await graphOf({
    [main]: `__vite_ssr_exportName__("value", () => value);const name = "./neighbor.ts";const value = (await __vite_ssr_dynamic_import__(name)).value;`,
    [other]: `__vite_ssr_exportName__("value", () => 5);`
  });
  const exports = exportsOf(await graph.load(main));
  assert.ok("value" in exports);
  assert.equal(exports.value, 5);
});

test("a timer belongs to the module that started it, not to the module that imported it", async () => {
  const child = idOf("timer-child.ts");
  const parent = idOf("timer-parent.ts");
  const graph = await graphOf({
    [child]: `const handle = setTimeout(() => {}, 100000);__vite_ssr_exportName__("handle", () => handle);`,
    [parent]: `await __vite_ssr_import__(${JSON.stringify(child)});`
  });
  await graph.load(parent);
  assert.equal(graph.current(child)?.timers.size, 1);
  assert.equal(graph.current(parent)?.timers.size, 0);
  for (const timer of graph.current(child)?.timers ?? []) {
    clearTimeout(timer);
  }
});

const EDITS = 50;

test(`${EDITS} edits of a module that has run leave none of its source beside the compiled code`, async () => {
  await initializeEngine();
  const id = idOf("kept-once.ts");
  function codeOf(edit: number) {
    return `__vite_ssr_exportName__("edit", () => ${edit});\nconst text = "${"x".repeat(1000)}";`;
  }

  const state = createGraphState();
  const context = {
    state,
    fetchCode: async () => codeOf(0),
    send() {}
  };
  for (let edit = 1; edit <= EDITS; edit += 1) {
    const { retire } = drop({
      context,
      ids: [id]
    });
    supply({
      context,
      modules: [
        {
          id,
          code: codeOf(edit)
        }
      ]
    });
    await loadModule({
      context,
      id
    });
    retire();
  }

  assert.equal(state.unloaded.size, 0, "a version that has run still holds its source");
  // A server that takes over is still told the code of what runs
  assert.deepEqual(
    held(context).map(({ code }) => code),
    [codeOf(EDITS)]
  );
});

/** What the server puts between the imports of a module and its own code. */
function readyCall(isAwaiting: boolean) {
  return `if(typeof __vite_ssr_ready__==="function"){const waiting=__vite_ssr_ready__(${isAwaiting});if(waiting)await waiting;}`;
}

function importing(...names: string[]) {
  return names.map(name => `await __vite_ssr_import__(${JSON.stringify(idOf(name))});`).join("");
}

test("modules side by side wait at the same time, and what imports them runs after both", async () => {
  const log: string[] = [];
  Object.assign(globalThis, { waitingLog: log });
  function waiting(name: string) {
    return `${readyCall(true)}waitingLog.push("${name} start"); await new Promise(resolve => setTimeout(resolve, 5)); waitingLog.push("${name} end");`;
  }

  const graph = await graphOf({
    [idOf("deep.ts")]: waiting("deep"),
    [idOf("first.ts")]: `${importing("deep.ts")}${readyCall(false)}waitingLog.push("first");`,
    [idOf("second.ts")]: waiting("second"),
    [idOf("plain.ts")]: `waitingLog.push("plain");`,
    [idOf("top.ts")]: `${importing("first.ts", "second.ts", "plain.ts")}${readyCall(false)}waitingLog.push("top");`
  });
  await graph.load(idOf("top.ts"));
  assert.deepEqual(log, ["deep start", "second start", "plain", "deep end", "first", "second end", "top"]);
});

test("a module may wait for what one beside it does", async () => {
  const log: string[] = [];
  Object.assign(globalThis, { gateLog: log });
  const gate = idOf("gate.ts");
  const taking = `const g = await __vite_ssr_import__(${JSON.stringify(gate)});`;
  const graph = await graphOf({
    [gate]: `__vite_ssr_exportName__("gate", () => gate);const gate = Promise.withResolvers();`,
    [idOf("client.ts")]: `${taking}${readyCall(true)}gateLog.push(await g.gate.promise);`,
    [idOf("server.ts")]: `${taking}${readyCall(false)}g.gate.resolve("up");`,
    [idOf("both.ts")]: `${importing("client.ts", "server.ts")}${readyCall(false)}`
  });
  await graph.load(idOf("both.ts"));
  assert.deepEqual(log, ["up"]);
});

test("an error after an `await` is that of the module that imports it", async () => {
  const log: string[] = [];
  Object.assign(globalThis, { errorLog: log });
  const graph = await graphOf({
    [idOf("late.ts")]: `${readyCall(true)}await null; throw new Error("late");`,
    [idOf("beside.ts")]: `errorLog.push("beside");`,
    [idOf("above.ts")]: `${importing("late.ts", "beside.ts")}${readyCall(false)}errorLog.push("above");`
  });
  await assert.rejects(graph.load(idOf("above.ts")), /late/u);
  assert.deepEqual(log, ["beside"]);
});
