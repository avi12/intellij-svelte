import { isProviderRunning } from "#src/ide/media/file-reads.js";

/** How long a call waits for what the project lacks now, and what ends it early. Nothing is required. */
export interface CapabilityWaitOptions {
  /**
   * How long to wait for it, in milliseconds: `0` takes what there is now, `Infinity` waits for as long as it takes.
   * `60_000` when left out, and `0` inside a provider (a completion, a hover), which answers while the user types. Only
   * the waiting is cut off: work that has what it takes is finished, however long that is.
   */
  timeoutMs?: number | undefined;
  /** Ends the call when it aborts, in the IDE too: it rejects with the signal's reason, as an aborted `fetch` does. */
  signal?: AbortSignal | undefined;
}

const DEFAULT_TIMEOUT_MS = 60_000;

/**
 * The limit of a call as its request carries it: JSON has no `Infinity`, so null is no limit.
 *
 * @param options - What the call was given.
 * @returns The member of the request that says how long the host may wait.
 */
export function waitLimit({ timeoutMs = isProviderRunning() ? 0 : DEFAULT_TIMEOUT_MS }: CapabilityWaitOptions) {
  const isDuration = timeoutMs >= 0;
  if (!isDuration) {
    throw new RangeError(`timeoutMs is ${timeoutMs}: give 0 or more milliseconds, or Infinity to wait with no limit`);
  }

  return { timeoutMs: timeoutMs === Infinity ? null : Math.ceil(timeoutMs) };
}
