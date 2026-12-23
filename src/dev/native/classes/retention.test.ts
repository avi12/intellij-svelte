import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { setImmediate, setTimeout } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";

import { reachableClasses } from "#src/dev/native/fixtures/reachable-classes.js";
import { trackTimers } from "#src/dev/native/loading/timers.js";
import { runInOwnScope } from "#src/ide/session.js";

import { CLASSES_KEY, RELEASE_SCOPE_KEY } from "./contract.ts";
import { createClassRegistry } from "./registry.ts";

// After any number of swaps only the instances in use are alive.

setFlagsFromString("--expose-gc");
const collect: () => void = runInNewContext("gc");
const folder = mkdtempSync(path.join(tmpdir(), "hot-retention-"));
const timers = new Set<NodeJS.Timeout>();
const restoreTimers = trackTimers(url => (url.includes("hot-retention-") ? timers : undefined));
const registry = createClassRegistry();
Reflect.set(globalThis, Symbol.for(CLASSES_KEY), registry);
Reflect.set(globalThis, Symbol.for(RELEASE_SCOPE_KEY), runInOwnScope);

after(() => {
  restoreTimers();
  rmSync(folder, {
    recursive: true,
    force: true
  });
});

const DROPPED_COUNT = 1000;

interface Host {
  dispose: () => void;
}

interface Exports {
  create: () => Host;
  subscribers: Set<unknown>;
}

/** A host as a plugin writes one: its setup subscribes to something that outlives it, and `dispose` takes that back. */
function code(version: number) {
  return `export const subscribers = globalThis.retentionSubscribers ??= new Set()
export const create = () => new Host()
class Host {
  constructor() {
    const listener = () => this.version
    this.version = ${version}
    this.timer = setInterval(listener, 60_000).unref()
    subscribers.add(listener)
    setTimeout(() => this.version, 0)
    this.stop = () => { clearInterval(this.timer); subscribers.delete(listener) }
  }
  dispose() { this.stop() }
}`;
}

async function load(version: number) {
  const file = path.join(folder, `host-${version}.mjs`);
  writeFileSync(
    file,
    reachableClasses({
      code: code(version),
      id: "host"
    })
  );
  const exports: Exports = await import(pathToFileURL(file).href);
  return exports;
}

describe("swapping a class many times", () => {
  it("leaves only the current instance alive", async () => {
    const made: WeakRef<Host>[] = [];
    let host: Host | undefined;
    let subscribers = new Set<unknown>();
    for (let version = 0; version < 8; version++) {
      // As a swap does it: the old code's dispose runs, then the new modules
      host?.dispose();
      const next = await load(version);
      host = next.create();
      made.push(new WeakRef(host));
      subscribers = next.subscribers;
      await setTimeout(5);
    }

    // A `WeakRef` holds its target until the job that read it ends
    await setImmediate();
    collect();

    assert.equal(subscribers.size, 1);
    assert.equal(made.filter(reference => reference.deref()).length, 1);
    host?.dispose();
  });

  it("leaves nothing of the instances that were made and dropped", async () => {
    const { create } = await load(8);
    const releases = globalThis.intellijSvelteIdeSession?.releases;
    const heldBefore = releases?.size;
    for (let made = 0; made < DROPPED_COUNT; made++) {
      create().dispose();
    }

    assert.equal(releases?.size, heldBefore);
  });
});
