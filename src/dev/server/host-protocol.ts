import { watch } from "node:fs";
import path from "node:path";

import { DEV_STATUS_ENV, type DevStatus, parseStatus } from "#src/dev/status.js";

/** What an app of one protocol version does, given what `dev` says of the host the IDE runs. */
export const HostProtocolStep = {
  START: "start",
  WAIT: "wait",
  BLOCKED: "blocked"
} as const;

/**
 * Whether an app that speaks `protocol` may start against the host the IDE runs: it starts when the host speaks the
 * same version, or when nothing says which one it speaks (no `dev` status, or one from before this was written). It
 * waits while `dev` builds and swaps in the new host, and is blocked, still waiting, while `dev` says why it cannot.
 *
 * @param query - The `status` `dev` wrote, and the `protocol` version the app speaks.
 * @returns The step, and for a blocked one the reason that names the real cause.
 * @example
 *   const { step } = hostProtocolStep({ status, protocol: PROTOCOL_VERSION });
 */
export function hostProtocolStep({ status, protocol }: { status: DevStatus | undefined; protocol: number }) {
  const running = status?.isAlive === true ? status.runningProtocol : undefined;
  if (running === undefined || running === null || running === String(protocol)) {
    return { step: HostProtocolStep.START } as const;
  }

  const said = `the app speaks protocol version ${protocol} and the IDE's host ${running}, so the running app stays until \`dev\` swaps in the new host`;
  const pending = status?.pending ?? null;
  if (pending === null) {
    return {
      step: HostProtocolStep.WAIT,
      reason: said
    } as const;
  }

  return {
    step: HostProtocolStep.BLOCKED,
    reason: `${said}, which waits: ${pending}`
  } as const;
}

/** The time of the status `dev` wrote last, if it wrote one. */
export function statusTimeNow() {
  const file = process.env[DEV_STATUS_ENV];
  return file === undefined ? undefined : currentStatus(file)?.time;
}

/** The status of this process's `dev` run, read now; undefined outside `dev` or before it wrote one. */
function currentStatus(file: string) {
  return parseStatus({
    file,
    now: Date.now()
  });
}

/**
 * Whether an app that speaks `protocol` may start now, against the host the IDE runs.
 *
 * @param protocol - The version the app speaks.
 * @returns What {@link hostProtocolStep} says of this run's status.
 * @example
 *   if (hostProtocolNow(PROTOCOL_VERSION).step !== HostProtocolStep.START) { ... }
 */
export function hostProtocolNow(protocol: number) {
  const file = process.env[DEV_STATUS_ENV];
  return hostProtocolStep({
    status: file === undefined ? undefined : currentStatus(file),
    protocol
  });
}

/**
 * Waits, watching `dev`'s status file, until the IDE runs a host that speaks `protocol`. Each reason it waits for is
 * said once, as it changes.
 *
 * @param options - The `protocol` the app speaks, the `signal` that ends the wait, `onWaiting`, which hears why, and `after`, a status time the status must be newer than.
 * @returns True once the host speaks it, false when the wait was aborted.
 * @example
 *   const isReady = await waitForHostProtocol({ protocol, signal, onWaiting: console.error });
 */
export async function waitForHostProtocol({
  protocol,
  signal,
  onWaiting,
  after
}: {
  protocol: number;
  /** A time of the status: only a status written after it counts, for an app the host just refused. */
  after?: string;
  signal: AbortSignal;
  onWaiting(reason: string): void;
}) {
  const file = process.env[DEV_STATUS_ENV];
  if (file === undefined) {
    return true;
  }

  const done = Promise.withResolvers<boolean>();
  let said = "";
  const statusFile = file;
  function check() {
    const status = currentStatus(statusFile);
    const found = hostProtocolStep({
      status,
      protocol
    });
    const isStale = after !== undefined && (status === undefined || status.time <= after);
    const isReady = found.step === HostProtocolStep.START && !isStale;
    if (isReady) {
      done.resolve(true);
      return;
    }

    const isNewReason = found.step !== HostProtocolStep.START && found.reason !== said;
    if (isNewReason) {
      said = found.reason;
      onWaiting(said);
    }
  }

  const name = path.basename(file);
  const watcher = watch(path.dirname(file), { signal }, (_event, changed) => {
    // A platform that does not name the file is answered by reading it again
    if (changed === null || changed === name) {
      check();
    }
  });
  // A folder that cannot be watched leaves the old behaviour: the app starts and its handshake says what is wrong
  watcher.on("error", () => done.resolve(!signal.aborted));
  signal.addEventListener("abort", () => done.resolve(false), { once: true });
  check();
  try {
    return await done.promise;
  } finally {
    watcher.close();
  }
}
