// How an adapter is reached: a debugger of the plugin's own, a process the plugin starts, or a port it joins.

import { spawn } from "node:child_process";
import { once } from "node:events";
import { createConnection } from "node:net";
import type { Readable, Writable } from "node:stream";

import type { DebugAdapter } from "#src/pipeline/kinds/execution/debug-definition.js";

import { openInline } from "./inline.ts";

const LOCALHOST = "127.0.0.1";

/** The streams of a reached adapter, and how to be rid of it. */
export interface AdapterTransport {
  readonly input: Readable;
  readonly output: Writable;
  /** What the adapter writes beside the protocol, when it is a process. */
  readonly errors: Readable | null;
  onClosed(listener: (reason: string) => void): void;
  dispose(): void;
}

async function startProcess({ command, args = [], cwd, env = {} }: Extract<DebugAdapter, { command: string }>) {
  const child = spawn(command, args, {
    cwd,
    env: {
      ...process.env,
      ...env
    }
  });
  // Rejects with why the program did not start, which `once` takes from the `error` event
  await once(child, "spawn");
  const transport: AdapterTransport = {
    input: child.stdout,
    output: child.stdin,
    errors: child.stderr,
    onClosed(listener) {
      child.once("close", code => listener(`the debug adapter ended with exit code ${code ?? "none"}`));
    },
    dispose() {
      child.kill();
    }
  };
  return transport;
}

async function joinPort({ port, host = LOCALHOST }: Extract<DebugAdapter, { port: number }>) {
  const socket = createConnection({
    port,
    host
  });
  await once(socket, "connect");
  const transport: AdapterTransport = {
    input: socket,
    output: socket,
    errors: null,
    onClosed(listener) {
      socket.once("close", () => listener(`the debug adapter at ${host}:${port} closed the connection`));
    },
    dispose() {
      socket.destroy();
    }
  };
  return transport;
}

/** Starts or joins the adapter; rejects when it cannot be started or reached. */
export async function openAdapter(adapter: DebugAdapter) {
  if (typeof adapter === "function") {
    return openInline(adapter);
  }

  return "command" in adapter ? startProcess(adapter) : joinPort(adapter);
}
