import { setTimeout as delay } from "node:timers/promises";

import { errorMessage } from "#src/lib/errors.js";

/** How long to wait before each retry of an import that failed: the files it reads may still be being written. */
const RETRY_DELAYS_MS = [250, 750, 2000] as const;

function reasonOf(error: unknown) {
  const message = errorMessage(error);
  return message.split("\n")[0] ?? message;
}

/**
 * Runs `load`, which brings in the new version of the plugin, and tries again
 * a few times with a growing wait when it fails. It is meant for the part of a
 * reload that only reads modules: the running plugin is not touched until
 * `load` succeeds, and when it never does, one line says so and the previous
 * version keeps running.
 *
 * @param options - The import to run, what to do before a retry (drop cached modules), the waits, and where the line goes.
 * @returns Whether the new version was loaded.
 */
export async function reloadKeepingPrevious({
  load,
  beforeRetry = () => {},
  delaysMs = RETRY_DELAYS_MS,
  wait = delay,
  log
}: {
  load: () => Promise<void>;
  beforeRetry?: () => void;
  delaysMs?: readonly number[];
  wait?: (milliseconds: number) => Promise<unknown>;
  log: (line: string) => void;
}) {
  let lastError: unknown;
  for (const waitMs of [0, ...delaysMs]) {
    if (waitMs > 0) {
      await wait(waitMs);
      beforeRetry();
    }

    try {
      await load();
      return true;
    } catch (error) {
      lastError = error;
    }
  }

  log(`Reload failed: ${reasonOf(lastError)}; keeping the previous version, will retry on the next change`);
  return false;
}
