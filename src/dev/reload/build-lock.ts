import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { isNodeError } from "#src/lib/errors.js";

// One build of the framework's dist/ at a time, and nothing that reads dist/ while one writes it. The lock is a
// folder, which only one process can create, holding the id of the process that made it.

const POLL_MS = 100;
/** How long a lock may stay without an owner, which is written right after the folder is made. */
const UNOWNED_MS = 5000;
const OWNER_FILE = "owner";

function hasCode({ error, code }: { error: unknown; code: string }) {
  return isNodeError(error) && error.code === code;
}

function ownerOf(lock: string) {
  try {
    const id = Number(readFileSync(path.join(lock, OWNER_FILE), "utf8"));
    return Number.isInteger(id) && id > 0 ? id : undefined;
  } catch {
    return undefined;
  }
}

function isRunning(processId: number) {
  try {
    // Signal 0 sends nothing: it only asks whether the process is there
    process.kill(processId, 0);
    return true;
  } catch (error) {
    return !hasCode({
      error,
      code: "ESRCH"
    });
  }
}

/** Whether the process that held `lock` ended without freeing it, as a killed build does. */
function isLeftOver(lock: string) {
  const owner = ownerOf(lock);
  if (owner !== undefined) {
    return !isRunning(owner);
  }

  const made = statSync(lock, { throwIfNoEntry: false });
  return made !== undefined && Date.now() - made.mtimeMs > UNOWNED_MS;
}

function tryLock(lock: string) {
  try {
    mkdirSync(lock);
  } catch (error) {
    const isHeld = hasCode({
      error,
      code: "EEXIST"
    });
    if (isHeld) {
      return false;
    }

    throw error;
  }

  writeFileSync(path.join(lock, OWNER_FILE), String(process.pid));
  return true;
}

function free(lock: string) {
  rmSync(lock, {
    recursive: true,
    force: true
  });
}

/** Waits until `lock` is free, runs `work` holding it, and frees it. */
export async function withBuildLock<Result>({ lock, work }: { lock: string; work: () => Result | Promise<Result> }) {
  let isWaitReported = false;
  while (!tryLock(lock)) {
    if (isLeftOver(lock)) {
      free(lock);
      continue;
    }

    if (!isWaitReported) {
      isWaitReported = true;
      console.log(`Waiting for another build to free ${lock}; delete that folder if none is running`);
    }

    await delay(POLL_MS);
  }

  try {
    return await work();
  } finally {
    free(lock);
  }
}
