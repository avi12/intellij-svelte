// A native program of a run, replaced without ending the run: it is started from a copy, so cargo can write a new
// build over the binary, and an edit of its crates builds one and starts it in place of the one that runs.

import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, readdirSync, rmSync, statSync, watch } from "node:fs";
import path from "node:path";

import { CargoLayout, WORKSPACE } from "./binary.ts";
import { copiesFolder, runningCopy } from "./running-copy.ts";

const QUIET_MILLISECONDS = 500;
/** The first wait before a program that ended on its own is started again; it doubles up to the longest. */
const FIRST_REVIVE_MILLISECONDS = 1000;
const LONGEST_REVIVE_MILLISECONDS = 30_000;

function stampOf(file: string) {
  return existsSync(file) ? statSync(file).mtimeMs : 0;
}

/** Builds a package without blocking the run; resolves to whether cargo succeeded. */
async function cargoBuild({ workspace, name }: { workspace: string; name: string }) {
  const { promise, resolve } = Promise.withResolvers<boolean>();
  const cargo = spawn(
    "cargo",
    ["build", "--release", "--package", name, "--target-dir", path.join(workspace, "target")],
    {
      cwd: workspace,
      // Its output is a report, never a message to whatever reads this process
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
 * Starts a native program and keeps it current with the crates.
 *
 * @param options - The package and its binary, how a copy of it is started and ended, what takes over from a replaced
 *   one, what runs when it ends on its own, and whether the crates are watched (a linked framework's; an installed one
 *   never changes).
 * @returns The first process, and `stop`, which ends the one that runs.
 * @example
 *   const programs = superviseBinary({ name, binary, start, retire, onExit, isWatched: true });
 */
export function superviseBinary<Program extends ChildProcess>({
  name,
  binary,
  start,
  retire,
  onReplaced = () => {},
  onExit,
  isWatched,
  workspace = WORKSPACE,
  build = cargoBuild
}: {
  name: string;
  binary: string;
  start: (run: { copy: string; isReplacement: boolean }) => Program;
  /** Asks a program to end. */
  retire: (program: Program) => void;
  onReplaced?: (program: Program) => void;
  /** The program ended on its own; a replacement that takes over from it starts after a wait. */
  onExit: (code: number | null) => void;
  isWatched: boolean;
  workspace?: string;
  build?: (target: { workspace: string; name: string }) => Promise<boolean>;
}) {
  const copies = copiesFolder(binary);
  let builtStamp = stampOf(binary);
  let isStopped = false;
  let reviveWait = FIRST_REVIVE_MILLISECONDS;
  let reviveTimer: NodeJS.Timeout | undefined;

  // A program that ends on its own is started again in its place, taking over from it: the run, and the requests and
  // sockets the app has open, go on
  function endedOnItsOwn(code: number | null) {
    onExit(code);

    if (isStopped) {
      return;
    }

    reviveTimer = setTimeout(() => {
      if (isStopped) {
        return;
      }

      running = run(true);
      onReplaced(running);
      console.error(`[hot] ${name} started again`);
    }, reviveWait);
    reviveWait = Math.min(reviveWait * 2, LONGEST_REVIVE_MILLISECONDS);
  }

  function run(isReplacement: boolean) {
    const copy = runningCopy(binary);
    const program = start({
      copy,
      isReplacement
    });
    program.on("error", error => console.error(`${name} did not start: ${error.message}`));
    program.on("exit", endedOnItsOwn);
    program.on("close", () => rmSync(copy, { force: true }));
    return program;
  }

  /** A run that was killed leaves its copy behind; one another run still executes cannot be deleted, and stays. */
  function removeLeftovers() {
    for (const file of existsSync(copies) ? readdirSync(copies) : []) {
      try {
        rmSync(path.join(copies, file), { force: true });
      } catch {
        // Still running
      }
    }
  }

  removeLeftovers();
  let running = run(false);
  const first = running;

  function end(program: Program) {
    program.removeListener("exit", endedOnItsOwn);
    retire(program);
  }

  async function rebuild() {
    const isBuilt = await build({
      workspace,
      name
    });
    if (!isBuilt) {
      console.error(`${name} did not build: the one that runs is kept`);
      return;
    }

    const stamp = stampOf(binary);
    const isNothingNew = stamp === builtStamp || isStopped;
    if (isNothingNew) {
      return;
    }

    builtStamp = stamp;
    reviveWait = FIRST_REVIVE_MILLISECONDS;
    end(running);
    running = run(true);
    onReplaced(running);
    console.error(`[hot] ${name} replaced`);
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
    /** Ends the watching of the crates, and the program that runs. */
    stop() {
      isStopped = true;
      watcher?.close();
      clearTimeout(timer);
      clearTimeout(reviveTimer);
      end(running);
    }
  };
}
