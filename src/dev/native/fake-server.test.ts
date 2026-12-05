import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import path from "node:path";
import { createInterface } from "node:readline";
import { after, describe, it } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";

import { createStdioTransport } from "#src/transport/stdio.js";

import { NativeMessageType, type RuntimeMessage, runtimeMessageSchema } from "./protocol.ts";

// A fake of the Rust server: it drives the runtime over its pipes.

const ROOT = path.join(import.meta.dirname, "..", "..", "..").replaceAll(path.sep, "/");
const FIXTURE = `${ROOT}/tooling/fixture`;
const MAIN = `${FIXTURE}/main.ts`;
const FORMAT = `${FIXTURE}/format.ts`;
const COUNTER = `${FIXTURE}/counter.svelte.ts`;
const PANEL = `${FIXTURE}/Panel.svelte`;
const LOG_ATTEMPTS = 100;
const LOG_WAIT_MS = 10;

function external(file: string) {
  return `external:${pathToFileURL(`${ROOT}/node_modules/svelte/src/${file}`).href}`;
}

const SVELTE_EXTERNALS = {
  "svelte/internal/client": external("internal/client/index.js"),
  "svelte/internal/disclose-version": external("internal/disclose-version.js")
};

function startRuntime() {
  const child = spawn(process.execPath, [path.join(import.meta.dirname, "fixtures/runtime-child.ts")], {
    cwd: FIXTURE
  });
  const inbox: RuntimeMessage[] = [];
  const waiting: ((message: RuntimeMessage) => void)[] = [];
  const logs: string[] = [];
  createInterface({ input: child.stderr }).on("line", line => logs.push(line));
  const transport = createStdioTransport<object>({
    input: child.stdout,
    output: child.stdin
  });
  transport.listen({
    message(json) {
      const message = runtimeMessageSchema.parse(json);
      const take = waiting.shift();
      if (take) {
        take(message);
      } else {
        inbox.push(message);
      }
    },
    malformed(reason) {
      assert.fail(`the runtime wrote a line that is not a message: ${reason}`);
    },
    closed() {}
  });
  return {
    logs,
    send: transport.send,
    async next() {
      const queued = inbox.shift();
      if (queued !== undefined) {
        return queued;
      }

      const { promise, resolve } = Promise.withResolvers<RuntimeMessage>();
      waiting.push(resolve);
      return promise;
    },
    async stop() {
      const { promise, resolve } = Promise.withResolvers();
      child.once("close", resolve);
      child.stdin.end();
      await promise;
    }
  };
}

/** What the server does to a module before it sends it: types stripped, specifiers rewritten. */
function rewrite({ code, specifiers }: { code: string; specifiers: Record<string, string> }) {
  let rewritten = code;
  for (const [from, to] of Object.entries(specifiers)) {
    rewritten = rewritten.replaceAll(`"${from}"`, JSON.stringify(to)).replaceAll(`'${from}'`, JSON.stringify(to));
  }

  return rewritten;
}

function javascriptOf(file: string) {
  return stripTypeScriptTypes(readFileSync(file, "utf8"));
}

describe("the runtime", () => {
  const runtime = startRuntime();
  after(() => runtime.stop());

  async function compile({ id, source }: { id: string; source: string }) {
    runtime.send({
      type: NativeMessageType.COMPILE,
      requestId: 7,
      id,
      source
    });
    return runtime.next();
  }

  async function compiled(id: string) {
    const reply = await compile({
      id,
      source: readFileSync(id, "utf8")
    });
    assert.equal(reply.type, NativeMessageType.COMPILED);
    return rewrite({
      code: reply.code,
      specifiers: SVELTE_EXTERNALS
    });
  }

  const rewrittenMain = rewrite({
    code: javascriptOf(MAIN),
    specifiers: {
      "./counter.svelte.ts": COUNTER,
      "./format.ts": FORMAT,
      "./Panel.svelte": PANEL
    }
  });
  const modules = new Map([
    [MAIN, rewrittenMain],
    [FORMAT, javascriptOf(FORMAT)]
  ]);

  /** Serves fetches until the runtime reports how a command went; returns that and the other messages. */
  async function untilApplied() {
    const others: string[] = [];
    for (;;) {
      const message = await runtime.next();
      if (message.type === NativeMessageType.APPLIED) {
        return {
          applied: message,
          others
        };
      }

      if (message.type !== NativeMessageType.FETCH) {
        others.push("id" in message ? `${message.type} ${message.id}` : message.type);
        continue;
      }

      const { requestId, id } = message;
      const code = modules.get(id);
      runtime.send(
        code === undefined
          ? {
              type: NativeMessageType.FAILED,
              requestId,
              message: "no such module"
            }
          : {
              type: NativeMessageType.MODULE,
              requestId,
              id,
              code
            }
      );
    }
  }

  async function update(id: string) {
    runtime.send({
      type: NativeMessageType.UPDATE,
      boundaries: [
        {
          id,
          acceptedBy: id
        }
      ],
      invalidated: [id],
      modules: []
    });
    return untilApplied();
  }

  async function logged(line: string) {
    // The log and the protocol are two pipes: a line may land a moment after the reply.
    for (let attempt = 0; attempt < LOG_ATTEMPTS && !runtime.logs.includes(line); attempt += 1) {
      await delay(LOG_WAIT_MS);
    }

    assert.ok(runtime.logs.includes(line), `no "${line}" in:\n${runtime.logs.join("\n")}`);
  }

  it("compiles a component with hot updates on", async () => {
    assert.match(await compiled(PANEL), /import\.meta\.hot\.accept/u);
  });

  it("maps a rune module's lines back to its TypeScript", async () => {
    assert.match(await compiled(COUNTER), /\n\/\/# sourceMappingURL=data:[^\n]+$/u);
  });

  it("answers a source that does not compile with the reason", async () => {
    const reply = await compile({
      id: PANEL,
      source: "<label>"
    });
    assert.equal(reply.type, NativeMessageType.COMPILE_FAILED);
    assert.match(reply.message, /label/u);
    assert.ok(reply.message.startsWith(`${PANEL}: `), "a compile error names its file");
  });

  it("runs the fixture", async () => {
    modules.set(COUNTER, await compiled(COUNTER));
    modules.set(PANEL, await compiled(PANEL));
    runtime.send({
      type: NativeMessageType.START,
      entry: MAIN
    });
    const { applied, others } = await untilApplied();
    assert.deepEqual(applied, {
      type: NativeMessageType.APPLIED,
      isOk: true
    });
    assert.deepEqual(others.toSorted(), [`accepts ${PANEL}`, `accepts ${FORMAT}`].toSorted());
    await logged("format loaded, swaps: 0, count: 0");
    await logged("count: 1");
    await logged("Panel is a function");
  });

  it("swaps a self-accepting module and keeps its data", async () => {
    modules.set(FORMAT, javascriptOf(FORMAT).replace("count: ", "total: "));
    const { applied } = await update(FORMAT);
    assert.equal(applied.isOk, true);
    await logged("format loaded, swaps: 1, total: 0");
  });

  it("keeps the previous modules when new code cannot run", async () => {
    const working = javascriptOf(FORMAT).replace("count: ", "sum: ");
    modules.set(FORMAT, "export const broken = ;");
    const unparsable = await update(FORMAT);
    assert.equal(unparsable.applied.isOk, false);
    modules.set(FORMAT, 'throw new Error("boom");');
    const throwing = await update(FORMAT);
    assert.deepEqual(throwing.applied, {
      type: NativeMessageType.APPLIED,
      isOk: false,
      message: "boom"
    });
    modules.set(FORMAT, working);
    const fixed = await update(FORMAT);
    assert.equal(fixed.applied.isOk, true);
    await logged("format loaded, swaps: 2, sum: 0");
  });

  it("swaps a component through its own accept callback", async () => {
    const { applied } = await update(PANEL);
    assert.equal(applied.isOk, true);
  });

  it("hands a dependency's new module to the importer that accepted it", async () => {
    const dependency = `${FIXTURE}/dependency.ts`;
    modules.set(
      MAIN,
      [
        `import { value } from ${JSON.stringify(dependency)};`,
        "console.log(value);",
        `import.meta.hot.accept(${JSON.stringify(dependency)}, next => console.log("accepted " + next.value));`
      ].join("\n")
    );
    modules.set(dependency, 'export const value = "first";');
    runtime.send({
      type: NativeMessageType.UPDATE,
      boundaries: [
        {
          id: MAIN,
          acceptedBy: MAIN
        }
      ],
      invalidated: [MAIN],
      modules: []
    });
    const { others } = await untilApplied();
    assert.deepEqual(others, [`accepts ${MAIN}`]);
    modules.set(dependency, 'export const value = "second";');
    runtime.send({
      type: NativeMessageType.UPDATE,
      boundaries: [
        {
          id: dependency,
          acceptedBy: MAIN
        }
      ],
      invalidated: [dependency],
      modules: []
    });
    const { applied } = await untilApplied();
    assert.equal(applied.isOk, true);
    await logged("accepted second");
    modules.set(MAIN, rewrittenMain);
  });

  it("runs the entry again on a restart, keeping the modules that did not change", async () => {
    runtime.logs.length = 0;
    runtime.send({
      type: NativeMessageType.RESTART,
      invalidated: [MAIN],
      modules: []
    });
    const { applied } = await untilApplied();
    assert.equal(applied.isOk, true);
    await logged("Panel is a function");
    assert.ok(!runtime.logs.some(line => line.startsWith("format loaded")));
  });

  async function restart(invalidated: readonly string[]) {
    runtime.send({
      type: NativeMessageType.RESTART,
      invalidated,
      modules: []
    });
    const { applied } = await untilApplied();
    return applied;
  }

  const watcherFile = `${FIXTURE}/watcher.ts`;
  const ownerFile = `${FIXTURE}/owner.ts`;
  const importsOwner = `import { owner } from ${JSON.stringify(ownerFile)};`;

  it("applies an edit that reaches the entry, also one that needs an export added after a refused update", async () => {
    modules.set(ownerFile, 'export const owner = "first";');
    modules.set(MAIN, [importsOwner, 'console.log("owner " + owner);'].join("\n"));
    assert.equal((await restart([MAIN, ownerFile])).isOk, true);
    await logged("owner first");
    // The importer arrives ahead of the export it names, so it does not link
    modules.set(MAIN, [importsOwner.replace("owner }", "owner, added }"), "console.log(added);"].join("\n"));
    assert.equal((await restart([MAIN])).isOk, false);
    modules.set(ownerFile, 'export const owner = "first"; export const added = "added export";');
    assert.equal((await restart([MAIN, ownerFile])).isOk, true);
    await logged("added export");
  });

  it("builds a live object again when a class it constructs changes, running the new constructor", async () => {
    function watcher(wiring: string) {
      return `export class Watcher { constructor() { ${wiring} } }`;
    }

    const owner = [
      `import { Watcher } from ${JSON.stringify(watcherFile)};`,
      "export class Owner { watcher = new Watcher(); }"
    ].join("\n");
    modules.set(watcherFile, watcher('console.log("watching files");'));
    modules.set(ownerFile, owner);
    modules.set(
      MAIN,
      [
        `import { Owner } from ${JSON.stringify(ownerFile)};`,
        "new Owner();",
        `import.meta.hot.accept(${JSON.stringify(ownerFile)}, next => new next.Owner());`
      ].join("\n")
    );
    assert.equal((await restart([MAIN, ownerFile, watcherFile])).isOk, true);
    await logged("watching files");
    modules.set(watcherFile, watcher('console.log("watching files and branches");'));
    runtime.send({
      type: NativeMessageType.UPDATE,
      boundaries: [
        {
          id: ownerFile,
          acceptedBy: MAIN
        }
      ],
      invalidated: [watcherFile, ownerFile],
      modules: []
    });
    const { applied } = await untilApplied();
    assert.equal(applied.isOk, true);
    await logged("watching files and branches");
    modules.set(MAIN, rewrittenMain);
  });

  it("runs the code sent with an update without asking for it", async () => {
    runtime.send({
      type: NativeMessageType.UPDATE,
      boundaries: [
        {
          id: FORMAT,
          acceptedBy: FORMAT
        }
      ],
      invalidated: [FORMAT],
      modules: [
        {
          id: FORMAT,
          code: 'console.log("pushed"); import.meta.hot.accept();'
        }
      ]
    });
    const messages = [await runtime.next(), await runtime.next()];
    assert.deepEqual(
      messages.map(({ type }) => type),
      [NativeMessageType.ACCEPTS, NativeMessageType.APPLIED]
    );
    await logged("pushed");
  });
});
