import { spawn } from "node:child_process";
import path from "node:path";
import { createInterface } from "node:readline";

import { readSvelteForDevelopment } from "#src/dev/native/boot.js";
import { moduleFormat } from "#src/dev/native/module-format.js";
import { serverBinary } from "#src/dev/native/processes/binary.js";
import type { RuntimeMessage } from "#src/dev/native/protocol.js";
import { createStdioTransport } from "#src/transport/stdio.js";

// The dev host without the IDE: the runtime of `host.ts` linked to the real `svelte-hot`, whose stderr is this
// process's own. Arguments: the project folder, the entry file.

const [root = "", entryFile = ""] = process.argv.slice(2);
readSvelteForDevelopment(root);
const { createCompiler } = await import("#src/dev/native/compiler/compiler.js");
const { connectRuntime } = await import("#src/dev/native/runtime.js");

const server = spawn(
  serverBinary(),
  [
    "--root",
    root,
    "--entry",
    entryFile,
    "--hold",
    path.join(path.dirname(entryFile), "held.json"),
    "--module-format",
    moduleFormat()
  ],
  {
    cwd: root,
    stdio: ["pipe", "pipe", "inherit"]
  }
);
server.on("exit", code => {
  console.error(`[child] svelte-hot exited ${code}`);
  process.exit(1);
});

// A line on stdin asks for a reading: what is alive after a full collection. The fixture's modules fill in
// `globalThis.versionRefs`, one weak reference per evaluated version.
createInterface({ input: process.stdin }).on("line", () => {
  globalThis.gc?.();
  const versionRefs: WeakRef<object>[] = Reflect.get(globalThis, "versionRefs") ?? [];
  const alive = versionRefs.filter(version => version.deref() !== undefined).length;
  const reading = {
    heap: process.memoryUsage().heapUsed,
    alive,
    total: versionRefs.length
  };
  console.error(`[probe] ${JSON.stringify(reading)}`);
});
await connectRuntime({
  root,
  compile: await createCompiler(root),
  transport: createStdioTransport<RuntimeMessage>({
    input: server.stdout,
    output: server.stdin
  }),
  onClosed: () => process.exit(0)
});
