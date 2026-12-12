import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, describe, it } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import {
  COUNTER,
  FIXTURE,
  FORMAT,
  javascriptOf,
  LOG_ATTEMPTS,
  LOG_WAIT_MS,
  MAIN,
  PANEL,
  rewrite,
  startRuntime,
  SVELTE_EXTERNALS
} from "#src/dev/native/fixtures/fake-runtime.js";
import { reachableClasses } from "#src/dev/native/fixtures/reachable-classes.js";

import { ModuleFormat, moduleFormat } from "./module-format.ts";
import { NativeMessageType } from "./protocol.ts";

const FUNCTION_FORMAT_SKIP = "this fake server sends ES modules, which the function format does not run";

describe("the runtime", { skip: moduleFormat() === ModuleFormat.FUNCTION ? FUNCTION_FORMAT_SKIP : false }, () => {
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
              code: reachableClasses({
                code,
                id
              })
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

  it("hands a module that is open its new version when an edit reaches the entry", async () => {
    function view(label: string) {
      return [
        `export const label = ${JSON.stringify(label)};`,
        'import.meta.hot.accept(next => console.log("view now shows " + next.label));'
      ].join(" ");
    }

    modules.set(watcherFile, view("one"));
    modules.set(MAIN, `import ${JSON.stringify(watcherFile)};`);
    assert.equal((await restart([MAIN, watcherFile])).isOk, true);
    modules.set(watcherFile, view("two"));
    assert.equal((await restart([watcherFile, MAIN])).isOk, true);
    await logged("view now shows two");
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

  const brokenFile = `${FIXTURE}/broken.ts`;

  it("keeps the old modules whole when one import fails while another is still being fetched", async () => {
    const late = `${FIXTURE}/late.ts`;
    modules.set(late, 'export const late = "old";');
    modules.set(MAIN, `import { late } from ${JSON.stringify(late)}; console.log("main has " + late);`);
    assert.equal((await restart([MAIN, late])).isOk, true);
    await logged("main has old");
    // The first import cannot be fetched, as a file with a syntax error; the second still is
    modules.set(MAIN, `import ${JSON.stringify(brokenFile)}; import ${JSON.stringify(late)};`);
    modules.set(late, 'export const late = "new";');
    assert.equal((await restart([MAIN, late])).isOk, false);
    modules.set(brokenFile, "");
    modules.set(MAIN, `import { late } from ${JSON.stringify(late)}; console.log("main now has " + late);`);
    assert.equal((await restart([MAIN, late])).isOk, true);
    await logged("main now has new");
  });

  it("applies exports added, renamed and removed along with their importer", async () => {
    const names = `${FIXTURE}/names.ts`;
    async function edit({ declared, imported }: { declared: string; imported: string }) {
      modules.set(names, `export const ${declared} = ${JSON.stringify(declared)};`);
      modules.set(MAIN, `import { ${imported} } from ${JSON.stringify(names)}; console.log("name is " + ${imported});`);
      return (await restart([MAIN, names])).isOk;
    }

    assert.equal(
      await edit({
        declared: "first",
        imported: "first"
      }),
      true
    );
    assert.equal(
      await edit({
        declared: "second",
        imported: "first"
      }),
      false
    );
    assert.equal(
      await edit({
        declared: "second",
        imported: "second"
      }),
      true
    );
    await logged("name is second");
    modules.set(MAIN, rewrittenMain);
  });

  it("leaves the old version's timers running when the new one fails to run", async () => {
    const ticking = `${FIXTURE}/ticking.ts`;
    modules.set(ticking, 'setTimeout(() => console.log("old timer fired"), 200); import.meta.hot.accept();');
    modules.set(MAIN, `import ${JSON.stringify(ticking)};`);
    assert.equal((await restart([MAIN, ticking])).isOk, true);
    modules.set(ticking, 'throw new Error("does not run");');
    assert.equal((await update(ticking)).applied.isOk, false);
    await logged("old timer fired");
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
  const componentEdits = [
    {
      name: "template",
      source: `<script lang="ts">
  const { title }: { title: string } = $props();
</script>

<h2>{title}</h2>
`,
      marker: /h2/u
    },
    {
      name: "script",
      source: `<script lang="ts">
  const { title }: { title: string } = $props();
  const shout = title.toUpperCase();
</script>

<label>{shout}</label>
`,
      marker: /toUpperCase/u
    },
    {
      name: "style",
      source: `<script lang="ts">
  const { title }: { title: string } = $props();
</script>

<label>{title}</label>

<style>
  label { color: rebeccapurple; }
</style>
`,
      marker: /rebeccapurple/u
    }
  ];

  for (const { name, source, marker } of componentEdits) {
    it(`a ${name} edit of a component compiles and swaps through its accept callback`, async () => {
      const reply = await compile({
        id: PANEL,
        source
      });
      assert.equal(reply.type, NativeMessageType.COMPILED);
      assert.match(reply.code, marker);
      assert.match(reply.code, /import\.meta\.hot\.accept/u);
      // The stylesheet of a component is a module of the server's, which no fixture holds
      const sheet = "data:text/javascript,export const registerStylesheet = () => {}";
      const styles = [...reply.code.matchAll(/["'](intellij-svelte:[^"']+)["']/gu)].map(([, found]) => found ?? "");
      const specifiers = {
        ...SVELTE_EXTERNALS,
        ...Object.fromEntries(styles.map(found => [found, sheet]))
      };
      modules.set(
        PANEL,
        rewrite({
          code: reply.code,
          specifiers
        })
      );
      const { applied } = await update(PANEL);
      assert.deepEqual(applied, {
        type: NativeMessageType.APPLIED,
        isOk: true
      });
    });
  }

  it("makes a rune module's state again when an edit of it runs the entry again", async () => {
    const edited = readFileSync(COUNTER, "utf8").replace("$state(0)", "$state(10)");
    const reply = await compile({
      id: COUNTER,
      source: edited
    });
    assert.equal(reply.type, NativeMessageType.COMPILED);
    modules.set(
      COUNTER,
      rewrite({
        code: reply.code,
        specifiers: SVELTE_EXTERNALS
      })
    );
    // An earlier test left a module in its place that exports no `format`
    modules.set(FORMAT, javascriptOf(FORMAT));
    runtime.logs.length = 0;
    const applied = await restart([COUNTER, FORMAT, MAIN]);
    assert.deepEqual(applied, {
      type: NativeMessageType.APPLIED,
      isOk: true
    });
    await logged("count: 11");
  });
});
