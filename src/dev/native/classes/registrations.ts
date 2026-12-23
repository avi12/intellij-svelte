import { EventEmitter } from "node:events";
import files from "node:fs";
import { syncBuiltinESMExports } from "node:module";

import { z } from "zod";

import { observeTimers } from "#src/dev/native/loading/timers.js";

import { RELEASE_SCOPE_KEY } from "./contract.ts";

// What a part of a class's setup registers, so that running a newer version of it first takes the old one away:
// listeners, file watches, timers, and what the framework holds in the IDE.

/** What takes one thing back; `isHolding` says of a scope whether anything was held in it, and so is there to undo. */
type Undo = (() => void) & { isHolding?: () => boolean };

/** What one part of a setup registered. */
export interface Registrations {
  undos: Undo[];
  /** A replaced module's timers are cleared, so a part that started one runs again. */
  hasTimer: boolean;
}

const LISTENING = ["on", "addListener", "prependListener", "once", "prependOnceListener"] as const;
function isFunction(value: unknown) {
  return typeof value === "function";
}

const scopeSchema = z.custom<(task: () => void) => Undo>(isFunction);
const functionSchema = z.custom<(...parameters: unknown[]) => unknown>(isFunction);
const watcherSchema = z.custom<files.FSWatcher>(value => value instanceof EventEmitter);
const listenerSchema = z.custom<files.StatsListener>(isFunction);

let current: Registrations | undefined;
let isInstalled = false;

/** Replaces a function property with one that tells `heard` what each call made. */
function listenIn({
  target,
  name,
  heard
}: {
  target: object;
  name: string;
  heard: (call: { self: unknown; parameters: unknown[]; made: unknown; into: Registrations }) => void;
}) {
  const original: unknown = Reflect.get(target, name);
  if (typeof original !== "function") {
    return;
  }

  function listened(this: unknown, ...parameters: unknown[]) {
    const into = current;
    const made: unknown = Reflect.apply(functionSchema.parse(original), this, parameters);
    if (into) {
      heard({
        self: this,
        parameters,
        made,
        into
      });
    }

    return made;
  }

  Object.defineProperties(listened, Object.getOwnPropertyDescriptors(original));
  Reflect.set(target, name, listened);
}

function install() {
  if (isInstalled) {
    return;
  }

  isInstalled = true;
  for (const name of LISTENING) {
    listenIn({
      target: EventEmitter.prototype,
      name,
      heard({ self, parameters: [event, listener], into }) {
        into.undos.push(() => {
          Reflect.apply(EventEmitter.prototype.removeListener, self, [event, listener]);
        });
      }
    });
  }

  listenIn({
    target: EventTarget.prototype,
    name: "addEventListener",
    heard({ self, parameters, into }) {
      into.undos.push(() => {
        Reflect.apply(EventTarget.prototype.removeEventListener, self, parameters);
      });
    }
  });
  listenIn({
    target: files,
    name: "watch",
    heard({ made, into }) {
      into.undos.push(() => watcherSchema.parse(made).close());
    }
  });
  listenIn({
    target: files,
    name: "watchFile",
    heard({ parameters, into }) {
      const [file] = parameters;
      const listener = parameters.at(-1);
      into.undos.push(() => files.unwatchFile(z.string().parse(file), listenerSchema.parse(listener)));
    }
  });
  // So that `import { watch } from "node:fs"` calls the replaced one too
  syncBuiltinESMExports();
}

/**
 * Runs `task` and notes in `into` what it registered.
 *
 * @example
 *   const into = { undos: [], hasTimer: false };
 *   register({ into, task: () => emitter.on("change", listener) });
 */
export function register({ into, task }: { into: Registrations; task: () => void }) {
  install();
  const previous = current;
  const restoreTimers = observeTimers(timer => {
    into.hasTimer = true;
    into.undos.push(() => clearTimeout(timer));
  });
  current = into;
  try {
    const scoped = scopeSchema.safeParse(Reflect.get(globalThis, Symbol.for(RELEASE_SCOPE_KEY)));
    if (scoped.success) {
      into.undos.push(scoped.data(task));
    } else {
      task();
    }
  } finally {
    current = previous;
    restoreTimers();
  }
}
