import type { ModuleVersion } from "#src/dev/native/engine/graph-state.js";

// How modules imported side by side wait for a top-level `await`, as in ES modules: one that waits lets the next one
// start, and the module that imports them runs once all of them have. The server's code says when the imports of a
// module are done and whether its own code waits (`tooling/crates/hot-core/.../function_format.rs`); the code of an
// older server says neither, and is waited for to its end.

interface Waiting {
  /** Fulfilled once the module waits, or waits for one that does. */
  isOnHold: Promise<void>;
  hold: () => void;
  /** The runs of the modules it imports that have not ended. */
  pending: Promise<unknown>[];
}

const waitings = new WeakMap<ModuleVersion, Waiting>();

function waitingOf(version: ModuleVersion) {
  const known = waitings.get(version);
  if (known) {
    return known;
  }

  const { promise, resolve } = Promise.withResolvers<void>();
  const waiting: Waiting = {
    isOnHold: promise,
    hold: () => resolve(),
    pending: []
  };
  waitings.set(version, waiting);
  return waiting;
}

/** Whether the server's code of a module says when its imports are done. */
export function isTellingOfImports(code: string) {
  return code.includes("__vite_ssr_ready__(");
}

/**
 * Waits for an imported module until its importer may go on with its next import.
 *
 * @throws {Error} When the module throws before it waits for anything; what it throws later is `ready`'s to throw.
 * @example
 *   await startedOf({ version, evaluation, importer });
 */
export async function startedOf({
  version,
  evaluation,
  importer
}: {
  version: ModuleVersion;
  evaluation: Promise<unknown>;
  importer: ModuleVersion;
}) {
  await Promise.race([evaluation, waitingOf(version).isOnHold]);

  if (!version.isSettled) {
    waitingOf(importer).pending.push(evaluation);
    // Heard once every import has started: until then nothing else listens
    evaluation.catch(() => undefined);
  }
}

/**
 * What a module's code calls once it has its imports.
 *
 * @param options - The module, and whether its own code has a top-level `await`.
 * @returns What it has to wait for before its own code runs; nothing when all it imports has run.
 * @example
 *   const waiting = ready({ version, isAwaiting: true });
 */
export function ready({ version, isAwaiting }: { version: ModuleVersion; isAwaiting: boolean }) {
  const { hold, pending } = waitingOf(version);
  const isHeld = pending.length > 0;
  if (isHeld || isAwaiting) {
    // Its importers go on in a later microtask, so its own code has run to its first `await` by then
    hold();
  }

  return isHeld ? Promise.all(pending.splice(0)) : undefined;
}
