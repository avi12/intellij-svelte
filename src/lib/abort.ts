/**
 * What `work` resolves with, unless `signal` aborts first: then it rejects with the signal's reason, as an aborted
 * `fetch` does, and what `work` ends with goes nowhere. No listener stays on the signal once either is over.
 *
 * @example
 *   const keys = await untilAborted({ work: allKeys(), signal: AbortSignal.timeout(1_000) });
 *
 * @param options - The work, the signal, and what to do as it aborts (tell the other side to stop, say).
 * @returns What the work resolved with.
 */
export async function untilAborted<Result>({
  work,
  signal,
  onAbort
}: {
  work: Promise<Result>;
  signal: AbortSignal | undefined;
  onAbort?: () => void;
}) {
  if (!signal) {
    return work;
  }

  const { promise, reject } = Promise.withResolvers<never>();
  function abort() {
    onAbort?.();
    reject(signal?.reason);
  }

  signal.addEventListener("abort", abort, { once: true });
  try {
    return await Promise.race([work, promise]);
  } finally {
    signal.removeEventListener("abort", abort);
  }
}
