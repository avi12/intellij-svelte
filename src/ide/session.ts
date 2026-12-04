import { AsyncLocalStorage } from "node:async_hooks";

import type { PluginFeatureContext } from "#src/app/feature.js";

import { IdeNotConnectedError } from "./connection.ts";

// The one place that knows what undoes what the plugin set up: a feature attached at the start, or something made
// in the IDE that the IDE would keep (highlighters, embeds, the host's reports). Each is held here with what
// undoes it, so a run that ends, or is run again by the development server, leaves nothing behind.

interface Scope {
  readonly held: Set<() => void>;
  isReleased: boolean;
}

let running: PluginFeatureContext | null = null;
const releases = new Set<() => void>();
/** The scope the code that runs now belongs to, followed through its awaits and callbacks. */
const scopes = new AsyncLocalStorage<Scope>();

/**
 * Holds what undoes something the plugin made in the IDE until the plugin stops.
 *
 * @param release - What runs when the plugin stops, unless it was let go of first.
 * @returns What lets go of it: call it once the thing was undone by hand.
 */
export function holdUntilStop(release: () => void) {
  const scope = scopes.getStore();
  // A scope already released holds nothing more: what its late callbacks make lasts until the stop
  const held = scope && !scope.isReleased ? scope.held : releases;
  held.add(release);
  return () => {
    held.delete(release);
  };
}

/**
 * A part of the running plugin that can be undone on its own: what its code holds until the stop, also after an await,
 * is released with it. The development server gives one to each part an edit may replace.
 *
 * @example
 *   const scope = createReleaseScope();
 *   scope.run(() => onStop(() => child.kill()));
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
      for (const release of scope.held) {
        release();
      }

      scope.held.clear();
    }
  };
}

/**
 * Runs a function when the plugin stops (the IDE closed, or the development server ran it again): for what the plugin
 * started itself, like a process or a timer.
 *
 * @example
 * const child = spawn("server");
 * onStop(() => child.kill());
 *
 * @param callback - What runs at the stop, unless it was let go of first.
 * @returns What lets go of it.
 */
export function onStop(callback: () => void) {
  return holdUntilStop(callback);
}

/** The running plugin's renderer and surfaces; throws `IdeNotConnectedError` outside `runPlugin`. */
export function runningPlugin() {
  if (!running) {
    throw new IdeNotConnectedError();
  }

  return running;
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
  running = context;
  return () => {
    for (const release of releases) {
      release();
    }

    releases.clear();
    running = null;
  };
}
