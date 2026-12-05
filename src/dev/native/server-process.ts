// The `svelte-hot` of a run, replaced without ending the run: it is started from a copy, so cargo can write a new
// build over the binary, and an edit of its crates builds one and hands the running modules over to it.

import { type ChildProcessByStdio, spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, watch } from "node:fs";
import path from "node:path";
import type { Readable, Writable } from "node:stream";

import { Binary, CargoLayout, serverBinary, WORKSPACE } from "./binary.ts";

const QUIET_MILLISECONDS = 500;
/** The flag that has a server take over the modules that run instead of starting the entry. */
const ADOPT = "--adopt";

/** A running server, talking over its own pipes. */
export type Server = ChildProcessByStdio<Writable, Readable, null>;

function stampOf(file: string) {
  return existsSync(file) ? statSync(file).mtimeMs : 0;
}

/** Builds the server without blocking the plugin; resolves to whether cargo succeeded. */
async function cargoBuild(workspace: string) {
  const { promise, resolve } = Promise.withResolvers<boolean>();
  const cargo = spawn(
    "cargo",
    ["build", "--release", "--package", Binary.PLUGIN, "--target-dir", path.join(workspace, "target")],
    {
      cwd: workspace,
      // Its output is a report, never a message to the IDE
      stdio: ["ignore", "ignore", "inherit"]
    }
  );
  cargo.on("error", error => {
    console.error(`cargo did not start: ${error.message}`);
    resolve(false);
  });
  cargo.on("exit", code => resolve(code === 0));
  return promise;
}

/**
 * Starts the server and keeps it current with its crates.
 *
 * @param options - The server's arguments, the project, what takes over from a replaced server, what runs when the
 *   server ends on its own, and whether the crates are watched (a linked framework's; an installed one never
 *   changes).
 * @returns The first server, and `stop`, which ends the one that runs.
 * @example
 *   const servers = superviseServer({ args, root, onReplaced, onExit, isWatched: true });
 */
export function superviseServer({
  args,
  root,
  onReplaced,
  onExit,
  isWatched,
  binary = serverBinary(),
  workspace = WORKSPACE,
  build = cargoBuild
}: {
  args: readonly string[];
  root: string;
  onReplaced: (server: Server) => void;
  onExit: (code: number | null) => void;
  isWatched: boolean;
  binary?: string;
  workspace?: string;
  build?: (workspace: string) => Promise<boolean>;
}) {
  const copies = path.join(path.dirname(binary), "..", "dev-run");
  let copyCount = 0;
  let builtStamp = stampOf(binary);

  function start(extra: readonly string[]) {
    copyCount += 1;
    mkdirSync(copies, { recursive: true });
    const copy = path.join(copies, `${process.pid}-${copyCount}-${path.basename(binary)}`);
    copyFileSync(binary, copy);
    const server = spawn(copy, [...args, ...extra], {
      cwd: root,
      stdio: ["pipe", "pipe", "inherit"]
    });
    server.on("error", error => console.error(`svelte-hot did not start: ${error.message}`));
    // A write after the server has gone fails here; its exit is what gets reported.
    server.stdin.on("error", () => {});
    server.on("exit", onExit);
    server.on("close", () => rmSync(copy, { force: true }));
    return server;
  }

  /** A run that was killed leaves its copy behind; one another run still executes cannot be deleted, and stays. */
  function removeLeftovers() {
    for (const name of existsSync(copies) ? readdirSync(copies) : []) {
      try {
        rmSync(path.join(copies, name), { force: true });
      } catch {
        // Still running
      }
    }
  }

  removeLeftovers();
  let running = start([]);
  const first = running;

  /** The end of its input is what ends a server. */
  function end(server: Server) {
    server.removeListener("exit", onExit);
    server.stdin.end();
  }

  async function rebuild() {
    const isBuilt = await build(workspace);
    if (!isBuilt) {
      console.error("svelte-hot did not build: the one that runs is kept");
      return;
    }

    const stamp = stampOf(binary);
    if (stamp === builtStamp) {
      return;
    }

    builtStamp = stamp;
    end(running);
    running = start([ADOPT]);
    onReplaced(running);
    console.error("[hot] svelte-hot replaced");
  }

  let queue = Promise.resolve();
  let timer: NodeJS.Timeout | undefined;
  const crates = path.join(workspace, CargoLayout.SERVER_CRATES);
  const isWatching = isWatched && existsSync(crates);
  const watcher = isWatching
    ? watch(crates, { recursive: true }, () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          queue = queue.then(rebuild).catch((error: unknown) => console.error(error));
        }, QUIET_MILLISECONDS);
      })
    : undefined;
  return {
    first,
    stop() {
      watcher?.close();
      clearTimeout(timer);
      end(running);
    }
  };
}
