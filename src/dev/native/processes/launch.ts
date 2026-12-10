// `dev`, and the server of web view pages, run under a native supervisor (`tooling/crates/intellij-dev`): it starts the
// server, and builds and replaces it, and itself, as the crates are edited. This only starts it.

import type { ChildProcess } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";

import { Binary, BINARY_VARIABLES, ensureServerBinary, WORKSPACE } from "./binary.ts";
import { runningCopy } from "./running-copy.ts";

/** What the supervisor runs, as its first argument names it, and the server that is. */
const SupervisedServer = {
  dev: Binary.LOOP,
  pages: Binary.PAGES
} as const;

/**
 * The supervisor's command line. Only a linked framework is built again, and never a binary the environment names.
 *
 * @example
 *   supervisorArguments({ mode: "pages", server: "web-hot", args: [], env: process.env, workspace: WORKSPACE });
 */
export function supervisorArguments({
  mode,
  server,
  args,
  env,
  workspace
}: {
  mode: keyof typeof SupervisedServer;
  server: string;
  args: readonly string[];
  env: NodeJS.ProcessEnv;
  workspace: string;
}) {
  const isLinked = !workspace.split(path.sep).includes("node_modules");
  function isRebuilt(binary: keyof typeof BINARY_VARIABLES) {
    return isLinked && env[BINARY_VARIABLES[binary]] === undefined;
  }

  return [
    mode,
    "--server",
    server,
    ...(isLinked ? ["--workspace", workspace] : []),
    ...(isRebuilt(SupervisedServer[mode]) ? ["--rebuild-server"] : []),
    ...(isRebuilt(Binary.SUPERVISOR) ? ["--rebuild-self"] : []),
    "--",
    ...args
  ];
}

/**
 * Starts a server under the supervisor, building either with `cargo` when it is missing. The end of the supervisor's
 * input ends both.
 *
 * @param options - What to run, the server's arguments, and how the supervisor's program is spawned.
 * @returns What `start` returned.
 * @throws {Error} When a program is missing and cannot be built.
 * @example
 *   launchSupervised({ mode: "pages", args, start: ({ file, args }) => spawn(file, args) });
 */
export function launchSupervised<Program extends ChildProcess>({
  mode,
  args,
  start
}: {
  mode: keyof typeof SupervisedServer;
  args: readonly string[];
  start: (program: { file: string; args: string[] }) => Program;
}) {
  const server = ensureServerBinary({ name: SupervisedServer[mode] });
  const copy = runningCopy(ensureServerBinary({ name: Binary.SUPERVISOR }));
  const program = start({
    file: copy,
    args: supervisorArguments({
      mode,
      server,
      args,
      env: process.env,
      workspace: WORKSPACE
    })
  });
  program.on("close", () => rmSync(copy, { force: true }));
  return program;
}
