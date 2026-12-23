import { AsyncLocalStorage } from "node:async_hooks";

import type { PluginFeatureContext } from "#src/app/feature.js";

import { IdeNotConnectedError } from "./connection.ts";

// The one place that knows what undoes what the plugin set up: a feature attached at the start, or something made
// in the IDE that the IDE would keep (highlighters, embeds, the host's reports). Each is held here with what
// undoes it, so a run that ends, or is run again by the development server, leaves nothing behind.

interface Scope {
  readonly held: Set<() => void>;
  isReleased: boolean;
  /** For a part inside another: tells the outer one that this one holds something now, or nothing any more. */
  readonly outer?: {
    join: () => void;
    leave: () => void;
  };
}

interface Session {
  running: PluginFeatureContext | null;
  readonly releases: Set<() => void>;
  /** The scope the code that runs now belongs to, followed through its awaits and callbacks. */
  readonly scopes: AsyncLocalStorage<Scope>;
  /** Set while `dev` stops a run for the next one; a session an older framework opened has none. */
  isHandingOver?: boolean;
}

declare global {
  /**
   * The running plugin's session. On the global object for the reason the IDE link is (`connection.ts`): a dev swap
   * loads further copies of this module, and each must find the plugin that runs and release what the others held.
   */
  var intellijSvelteIdeSession: Session | undefined;
}

const session = (globalThis.intellijSvelteIdeSession ??= {
  running: null,
  releases: new Set(),
  scopes: new AsyncLocalStorage()
});
const { releases, scopes } = session;

/**
 * Runs one thing that undoes another. A failure is reported, not thrown: a teardown that stops halfway leaves a plugin
 * that is neither running nor stopped, which under `dev` is a blank panel until the process restarts.
 *
 * @example
 *   releaseSafely(() => child.kill());
 *
 * @param release - What undoes it.
 */
export function releaseSafely(release: () => void) {
  try {
    release();
  } catch (error) {
    console.error(error);
  }
}

// The newest first, as a stack unwinds: what the plugin's own code holds (a `pagehide` listener, say) runs while the
// features it was made on are still attached
function releaseAll(held: Set<() => void>) {
  while (held.size > 0) {
    for (const release of [...held].reverse()) {
      // One that an earlier release let go of is not run
      if (held.delete(release)) {
        releaseSafely(release);
      }
    }
  }
}

/**
 * Holds what undoes something the plugin made in the IDE until the plugin stops.
 *
 * @param release - What runs when the plugin stops, unless it was let go of first.
 * @returns What lets go of it: call it once the thing was undone by hand.
 */
export function holdUntilStop(release: () => void) {
  return holdIn({
    scope: scopes.getStore(),
    release
  });
}

function holdIn({ scope, release }: { scope: Scope | undefined; release: () => void }) {
  // A scope already released holds nothing more: what its late callbacks make lasts until the stop
  if (!scope || scope.isReleased) {
    releases.add(release);
    return () => {
      releases.delete(release);
    };
  }

  scope.held.add(release);
  scope.outer?.join();
  return () => {
    scope.held.delete(release);

    if (scope.held.size === 0) {
      scope.outer?.leave();
    }
  };
}

/**
 * A part of the running plugin that can be undone on its own: what its code holds until the stop, also after an await,
 * is released with it. The development server gives one to each part an edit may replace.
 *
 * @example
 *   const scope = createReleaseScope();
 *   scope.run(() => holdUntilStop(() => child.kill()));
 *   scope.release();
 *
 * @returns `run`, which runs code in the scope, and `release`, which undoes what that code held.
 */
export function createReleaseScope() {
  const scope: Scope = {
    held: new Set(),
    isReleased: false
  };
  return {
    run<Result>(task: () => Result) {
      return scopes.run(scope, task);
    },
    release() {
      scope.isReleased = true;
      releaseAll(scope.held);
    }
  };
}

/**
 * Runs `task` as a part of its own inside the part that runs now, and is released with it. The outer part knows of it
 * only while it holds something, so the many that never do (each field of each object, under `dev`) cost it nothing.
 *
 * @example
 *   const undo = runInOwnScope(() => holdUntilStop(() => child.kill()));
 *   undo();
 *
 * @returns What undoes the part, with `isHolding`, which says whether there is anything to undo now.
 */
export function runInOwnScope(task: () => void) {
  const around = scopes.getStore();
  let letGo: (() => void) | undefined;
  const scope: Scope = {
    held: new Set(),
    isReleased: false,
    outer: {
      join() {
        letGo ??= holdIn({
          scope: around,
          release: undo
        });
      },
      leave() {
        letGo?.();
        letGo = undefined;
      }
    }
  };
  function undo() {
    scope.isReleased = true;
    releaseAll(scope.held);
    scope.outer?.leave();
  }

  scopes.run(scope, task);
  return Object.assign(undo, { isHolding: () => scope.held.size > 0 });
}

/**
 * Runs `task` outside the part that calls it, so what it holds lasts until the plugin stops. For what is made once
 * and shared, like a service started on first use: without it, the first caller owns it, and under `dev` an edit of
 * that caller (an edited `background.ts`) silently stops its watchers and listeners while the service lives on.
 *
 * The plugin may stop while the start still awaits (`dev` runs it again in the same process), so `task` gets a
 * `signal` that aborts then: check it after each `await`, or the service comes up beside the one of the next run.
 *
 * @param task - What starts the shared thing.
 * @returns What `task` returns.
 * @example
 *   let running: Promise<Service> | undefined;
 *   const ready = () => (running ??= runForPluginLifetime(({ signal }) => startService(signal)));
 */
export function runForPluginLifetime<Result>(task: (run: { signal: AbortSignal }) => Result) {
  return scopes.exit(() => {
    const controller = new AbortController();
    holdUntilStop(() => controller.abort());
    return task({ signal: controller.signal });
  });
}

/** The running plugin's renderer and surfaces; throws `IdeNotConnectedError` outside `runPlugin`. */
export function runningPlugin() {
  if (!session.running) {
    throw new IdeNotConnectedError();
  }

  return session.running;
}

/**
 * Starts the session of a running plugin: the calls that mount components reach it through `runningPlugin`, and
 * everything held until the stop (what the IDE would keep, and what each feature attached) is undone by the
 * function this returns.
 *
 * @param context - What the running plugin is made of.
 * @returns What ends the session.
 */
export function startSession(context: PluginFeatureContext) {
  session.running = context;
  return () => {
    releaseAll(releases);
    session.running = null;
  };
}

/**
 * Stops a run that the next run of the same process takes over from (`dev` after an edit of the framework): what is
 * still in flight as it stops, such as a clip that plays, finishes instead of being cut off.
 *
 * @param stop - What stops the run.
 * @example
 *   handOverRun(() => running.stop());
 */
export function handOverRun(stop: () => void) {
  session.isHandingOver = true;
  try {
    stop();
  } finally {
    session.isHandingOver = false;
  }
}

/**
 * Whether the run that stops now is handed over to the next one, so in-flight work it releases should finish first.
 *
 * @example
 *   if (isHandingOverRun()) closeWhenEnded();
 */
export function isHandingOverRun() {
  return session.isHandingOver === true;
}
