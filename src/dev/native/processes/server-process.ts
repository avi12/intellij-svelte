// The `svelte-hot` of a run: a replaced one takes over the modules that run instead of starting the entry.

import { type ChildProcessByStdio, spawn } from "node:child_process";
import type { Readable, Writable } from "node:stream";

import { Binary, serverBinary } from "./binary.ts";
import { superviseBinary } from "./supervise.ts";

/** The flag that has a server take over the modules that run. */
const ADOPT = "--adopt";

/** A running server, talking over its own pipes. */
export type Server = ChildProcessByStdio<Writable, Readable, null>;

/**
 * Starts the server and keeps it current with its crates.
 *
 * @param options - The server's arguments, the project, what takes over from a replaced server, what runs when the
 *   server ends on its own, and whether the crates are watched.
 * @returns The first server, and `stop`, which ends the one that runs.
 * @example
 *   const servers = superviseServer({ args, root, onReplaced, onExit, isWatched: true });
 */
export function superviseServer({
  args,
  root,
  onReplaced,
  onExit,
  isWatched
}: {
  args: readonly string[];
  root: string;
  onReplaced: (server: Server) => void;
  onExit: (code: number | null) => void;
  isWatched: boolean;
}) {
  return superviseBinary({
    name: Binary.PLUGIN,
    binary: serverBinary(),
    start({ copy, isReplacement }) {
      const server = spawn(copy, [...args, ...(isReplacement ? [ADOPT] : [])], {
        cwd: root,
        stdio: ["pipe", "pipe", "inherit"]
      });
      // A write after the server has gone fails here; its exit is what gets reported.
      server.stdin.on("error", () => {});
      return server;
    },
    // The end of its input is what ends a server
    retire: server => server.stdin.end(),
    onReplaced,
    onExit,
    isWatched
  });
}
