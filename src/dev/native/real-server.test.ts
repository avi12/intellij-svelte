import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { mkdtempSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { z } from "zod";

import { MODULE_FORMAT_ENV, ModuleFormat } from "./module-format.ts";

// The real `svelte-hot` and the real runtime, linked as `host.ts` links them, over a project in a temporary folder:
// an edit of each kind of file must run the new code, stop the old version's timers and report no failure. Each test
// runs once per module format whatever the environment says, so the function format is proved by the same run that
// proves the default.

const readingSchema = z.object({
  heap: z.number(),
  alive: z.number(),
  total: z.number()
});
const CHILD = path.join(import.meta.dirname, "fixtures", "real-server-child.ts");
const FRAMEWORK_ROOT = path.resolve(import.meta.dirname, "..", "..", "..");
const START_MS = 60_000;
const EDIT_MS = 20_000;
const QUIET_MS = 600;
const TICK_MS = 50;
const EDIT_LOOP = 50;
const PAYLOAD_ITEMS = 20_000;
const MAX_LIVE_FUNCTION_VERSIONS = 3;

function project() {
  const root = mkdtempSync(path.join(tmpdir(), "real-server-"));
  // The project's Svelte is the framework's own, as in a linked checkout
  symlinkSync(path.join(FRAMEWORK_ROOT, "node_modules"), path.join(root, "node_modules"), "junction");
  writeFileSync(
    path.join(root, "package.json"),
    JSON.stringify({
      name: "real-server",
      type: "module"
    })
  );
  return {
    root,
    file: (name: string) => path.join(root, name),
    write: (name: string, text: string) => writeFileSync(path.join(root, name), text),
    remove() {
      // The junction goes alone: what it points at is the framework's own
      unlinkSync(path.join(root, "node_modules"));
      rmSync(root, {
        recursive: true,
        force: true
      });
    }
  };
}

function runtime({ root, entry, format }: { root: string; entry: string; format: string }) {
  const lines: string[] = [];
  const child: ChildProcess = spawn(process.execPath, ["--expose-gc", CHILD, root, entry], {
    cwd: FRAMEWORK_ROOT,
    env: {
      ...process.env,
      [MODULE_FORMAT_ENV]: format,
      FORCE_COLOR: "0",
      NO_COLOR: "1"
    },
    stdio: ["pipe", "pipe", "pipe"]
  });
  let pending = "";
  function collect(chunk: Buffer) {
    const parts = `${pending}${chunk.toString()}`.split(/\r?\n/u);
    pending = parts.pop() ?? "";
    lines.push(...parts);
  }

  child.stdout?.on("data", collect);
  child.stderr?.on("data", collect);
  async function waitFor({
    pattern,
    from = 0,
    timeout = EDIT_MS
  }: {
    pattern: RegExp;
    from?: number;
    timeout?: number;
  }) {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      const found = lines.slice(from).find(line => pattern.test(line));
      if (found !== undefined) {
        return found;
      }

      await delay(25);
    }

    assert.fail(`no line matched ${pattern} in ${timeout} ms; the log:\n${lines.slice(from).join("\n")}`);
  }

  return {
    lines,
    waitFor,
    mark: () => lines.length,
    async probe() {
      const from = lines.length;
      child.stdin?.write("probe\n");
      const line = await waitFor({
        pattern: /^\[probe\] /u,
        from
      });
      return readingSchema.parse(JSON.parse(line.slice("[probe] ".length)));
    },
    stop() {
      child.kill();
    }
  };
}

const SCENARIO_FILES = {
  main: (version: number) => `import { createCounter } from "./counter.svelte.ts";
import { format } from "./format.ts";
import Panel from "./Panel.svelte";
const counter = createCounter();
counter.increment();
console.log("main-v${version}", format(counter.count), typeof Panel);
const timer = setInterval(() => console.log("tick-main-v${version}"), ${TICK_MS});
import.meta.hot?.dispose(() => clearInterval(timer));
`,
  // No dispose: the runtime must end the timer and the listener of a replaced version on its own
  format: (version: number) => `export function format(count: number) {
  return \`v${version} count: \${count}\`;
}
console.log("format-v${version}");
setInterval(() => console.log("tick-format-v${version}"), ${TICK_MS});
import.meta.hot?.accept();
`,
  counter: (step: number) => `export function createCounter() {
  let count = $state(0);
  return {
    get count() {
      return count;
    },
    increment() {
      count += ${step};
    }
  };
}
`,
  panel: (version: number) => `<script module lang="ts">
  console.log("panel-v${version}");
</script>
<script lang="ts">
  const { title = "" }: { title?: string } = $props();
</script>

<label>{title}</label>
`
};

function writeScenario(files: ReturnType<typeof project>) {
  files.write("main.ts", SCENARIO_FILES.main(1));
  files.write("format.ts", SCENARIO_FILES.format(1));
  files.write("counter.svelte.ts", SCENARIO_FILES.counter(1));
  files.write("Panel.svelte", SCENARIO_FILES.panel(1));
}

/** A module that holds a payload and a weak reference to it, so a test can count the versions that are still alive. */
function payloadModule(version: number) {
  return `const marker = { payload: Array.from({ length: ${PAYLOAD_ITEMS} }, (_, index) => ({ index, version: ${version} })) };
(globalThis.versionRefs ??= []).push(new WeakRef(marker));
export const read = () => marker.payload.length;
console.log("format-v${version}");
import.meta.hot?.accept();
`;
}

async function assertSilence({ run, pattern }: { run: ReturnType<typeof runtime>; pattern: RegExp }) {
  const from = run.mark();
  await delay(QUIET_MS);
  assert.deepEqual(
    run.lines.slice(from).filter(line => pattern.test(line)),
    [],
    "an old version still runs"
  );
}

for (const format of Object.values(ModuleFormat)) {
  describe(`the real server, ${format} module format`, () => {
    it("runs an edit of each kind of file and ends the old version's timers", async () => {
      const files = project();
      writeScenario(files);
      const run = runtime({
        root: files.root,
        entry: files.file("main.ts"),
        format
      });
      try {
        await run.waitFor({
          pattern: /^main-v1 v1 count: 1 function$/u,
          timeout: START_MS
        });
        await run.waitFor({ pattern: /^tick-format-v1$/u });

        let from = run.mark();
        files.write("format.ts", SCENARIO_FILES.format(2));
        await run.waitFor({
          pattern: /^format-v2$/u,
          from
        });
        await run.waitFor({
          pattern: /^tick-format-v2$/u,
          from
        });
        await assertSilence({
          run,
          pattern: /^tick-format-v1$/u
        });

        from = run.mark();
        files.write("counter.svelte.ts", SCENARIO_FILES.counter(10));
        await run.waitFor({
          pattern: /^main-v1 v2 count: 10 function$/u,
          from
        });

        from = run.mark();
        files.write("Panel.svelte", SCENARIO_FILES.panel(2));
        await run.waitFor({
          pattern: /^panel-v2$/u,
          from
        });

        from = run.mark();
        files.write("main.ts", SCENARIO_FILES.main(2));
        await run.waitFor({
          pattern: /^main-v2 v2 count: 10 function$/u,
          from
        });
        await run.waitFor({
          pattern: /^tick-main-v2$/u,
          from
        });
        await assertSilence({
          run,
          pattern: /^tick-main-v1$/u
        });
        assert.deepEqual(
          run.lines.filter(line => /error|failed|broken|did not/iu.test(line) && !line.startsWith("[probe]")),
          [],
          "the server or the runtime reported a failure"
        );
      } finally {
        run.stop();
        await delay(200);
        files.remove();
      }
    });

    it("runs a rebuilt component of a linked framework, which lives outside the project", async () => {
      const files = project();
      const framework = mkdtempSync(path.join(tmpdir(), "real-server-framework-"));
      // The framework imports its own Svelte, as a checkout with its own install does
      symlinkSync(path.join(FRAMEWORK_ROOT, "node_modules"), path.join(framework, "node_modules"), "junction");
      const widget = path.join(framework, "Widget.svelte");
      // As the framework's build writes a file: beside it, then renamed over it
      function build(version: number) {
        writeFileSync(`${widget}.next`, SCENARIO_FILES.panel(version).replace("panel-v", "widget-v"));
        renameSync(`${widget}.next`, widget);
      }

      build(1);
      files.write(
        "main.ts",
        `import Widget from ${JSON.stringify(widget.replaceAll("\\", "/"))};
console.log("main", typeof Widget);
`
      );
      const run = runtime({
        root: files.root,
        entry: files.file("main.ts"),
        format
      });
      try {
        await run.waitFor({
          pattern: /^widget-v1$/u,
          timeout: START_MS
        });
        const from = run.mark();
        build(2);
        await run.waitFor({
          pattern: /^widget-v2$/u,
          from
        });
      } finally {
        run.stop();
        await delay(200);
        files.remove();
        unlinkSync(path.join(framework, "node_modules"));
        rmSync(framework, {
          recursive: true,
          force: true
        });
      }
    });

    it(`keeps no more than a few of ${EDIT_LOOP} edited versions alive`, async () => {
      const files = project();
      files.write("main.ts", `import { read } from "./format.ts";\nconsole.log("main", read());\n`);
      files.write("format.ts", payloadModule(0));
      const run = runtime({
        root: files.root,
        entry: files.file("main.ts"),
        format
      });
      try {
        await run.waitFor({
          pattern: /^main \d+$/u,
          timeout: START_MS
        });
        const before = await run.probe();
        for (let version = 1; version <= EDIT_LOOP; version += 1) {
          const from = run.mark();
          files.write("format.ts", payloadModule(version));
          await run.waitFor({
            pattern: new RegExp(`^format-v${version}$`, "u"),
            from
          });
        }

        const after = await run.probe();
        console.log(
          `[${format}] ${EDIT_LOOP} edits: ${JSON.stringify({
            before,
            after
          })}`
        );
        assert.equal(after.total, EDIT_LOOP + 1);

        if (format === ModuleFormat.FUNCTION) {
          assert.ok(after.alive <= MAX_LIVE_FUNCTION_VERSIONS, `${after.alive} versions are still alive`);
        }
      } finally {
        run.stop();
        await delay(200);
        files.remove();
      }
    });
  });
}
