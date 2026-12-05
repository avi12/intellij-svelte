// A native program of a run, replaced without ending the run: it is started from a copy, so cargo can write a new
// build over the binary, and an edit of its crates builds one and starts it in place of the one that runs.

import { type ChildProcess, spawn } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, watch } from "node:fs";
import path from "node:path";

import { CargoLayout, WORKSPACE } from "./binary.ts";

const QUIET_MILLISECONDS = 500;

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
 * @param options - The package and its binary, how a copy of it is started and ended, whether the one that runs has
 *   to be gone before the next starts, what takes over from a replaced one, what runs when it ends on its own, and
 *   whether the crates are watched (a linked framework's; an installed one never changes).
 * @returns The first process, and `stop`, which ends the one that runs.
 * @example
 *   const programs = superviseBinary({ name, binary, start, retire, onExit, isWatched: true });
 */
export function superviseBinary<Program extends ChildProcess>({
  name,
  binary,
  start,
  retire,
  isExclusive = false,
  onReplaced = () => {},
  onExit,
  isWatched,
  workspace = WORKSPACE,
  build = cargoBuild
}: {
  name: string;
  binary: string;
  start: (run: { copy: string; isReplacement: boolean }) => Program;
  /** Asks a program to end; its `exit` says when it has. */
  retire: (program: Program) => void;
  isExclusive?: boolean;
  onReplaced?: (program: Program) => void;
  onExit: (code: number | null) => void;
  isWatched: boolean;
  workspace?: string;
  build?: (target: { workspace: string; name: string }) => Promise<boolean>;
}) {
  const copies = path.join(path.dirname(binary), "..", "dev-run");
  let copyCount = 0;
  let builtStamp = stampOf(binary);
  let isStopped = false;

  function run(isReplacement: boolean) {
    copyCount += 1;
    mkdirSync(copies, { recursive: true });
    const copy = path.join(copies, `${process.pid}-${copyCount}-${path.basename(binary)}`);
    copyFileSync(binary, copy);
    const program = start({
      copy,
      isReplacement
    });
    program.on("error", error => console.error(`${name} did not start: ${error.message}`));
    program.on("exit", onExit);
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

  async function end(program: Program) {
    program.removeListener("exit", onExit);
    const gone = new Promise(resolve => program.once("exit", resolve));
    retire(program);

    if (isExclusive) {
      await gone;
    }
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
    await end(running);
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

  /** Ends the watching of the crates. */
  function close() {
    isStopped = true;
    watcher?.close();
    clearTimeout(timer);
  }

  return {
    first,
    close,
    stop() {
      close();
      return end(running);
    }
  };
}
