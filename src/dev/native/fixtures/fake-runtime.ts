import path from "node:path";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import type { RuntimeMessage } from "#src/dev/native/protocol.js";
import { createInterface } from "node:readline";
import { createStdioTransport } from "#src/transport/stdio.js";
import { runtimeMessageSchema } from "#src/dev/native/protocol.js";
import assert from "node:assert/strict";
import { stripTypeScriptTypes } from "node:module";
import { readFileSync } from "node:fs";

// A fake of the Rust server: it drives the runtime over its pipes.

const ROOT = path.join(import.meta.dirname, "..", "..", "..", "..").replaceAll(path.sep, "/");

export const FIXTURE = `${ROOT}/tooling/fixture`;

export const MAIN = `${FIXTURE}/main.ts`;

export const FORMAT = `${FIXTURE}/format.ts`;

export const COUNTER = `${FIXTURE}/counter.svelte.ts`;

export const PANEL = `${FIXTURE}/Panel.svelte`;

export const LOG_ATTEMPTS = 100;

export const LOG_WAIT_MS = 10;

function external(file: string) {
  return `external:${pathToFileURL(`${ROOT}/node_modules/svelte/src/${file}`).href}`;
}

export const SVELTE_EXTERNALS = {
  "svelte/internal/client": external("internal/client/index.js"),
  "svelte/internal/disclose-version": external("internal/disclose-version.js")
};

/** Starts the runtime as a child, with the test as its dev server. */
export function startRuntime() {
  const child = spawn(process.execPath, [path.join(import.meta.dirname, "runtime-child.ts")], {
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
export function rewrite({ code, specifiers }: { code: string; specifiers: Record<string, string> }) {
  let rewritten = code;
  for (const [from, to] of Object.entries(specifiers)) {
    rewritten = rewritten.replaceAll(`"${from}"`, JSON.stringify(to)).replaceAll(`'${from}'`, JSON.stringify(to));
  }

  return rewritten;
}

/** A fixture file with its types stripped. */
export function javascriptOf(file: string) {
  return stripTypeScriptTypes(readFileSync(file, "utf8"));
}
