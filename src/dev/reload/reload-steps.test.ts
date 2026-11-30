import assert from "node:assert/strict";
import { mock, test } from "node:test";

import { compileErrors, createCoalescer, prepareFailure, rebuiltSinceMs, waitUntilLoaded } from "./host/host-reload.ts";

test("edits that arrive while a run is going make one more run after it", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const finish: (() => void)[] = [];
  let runs = 0;
  const coalescer = createCoalescer({
    delayMs: 100,
    run() {
      runs += 1;
      return new Promise<void>(resolve => finish.push(resolve));
    }
  });
  coalescer.trigger();
  coalescer.trigger();
  mock.timers.tick(100);
  assert.equal(runs, 1);
  coalescer.trigger();
  coalescer.trigger();
  finish[0]?.();
  await Promise.resolve();
  await Promise.resolve();
  mock.timers.tick(100);
  assert.equal(runs, 2);
  finish[1]?.();
  coalescer.dispose();
  mock.timers.reset();
});

test("a Kotlin compile error is read as file and line", () => {
  assert.deepEqual(
    compileErrors("e: file:///C:/x/host/src/main/kotlin/Foo.kt:12:5 Unresolved reference 'bar'\nBUILD FAILED"),
    ["Foo.kt:12 Unresolved reference 'bar'"]
  );
});

test("a failed prepare keeps the error message and the frame that raised it, not the rest of the stack", () => {
  const output = [
    "Using WebStorm 263.1 at C:\\WebStorm",
    "file:///C:/x/dist/theme/resolve.js:294",
    "            throw new Error(`${context.file}: ui has no key`);",
    "",
    'Error: entrypoints/dark.ts: ui has no key "A.b"',
    ...Array.from({ length: 14 }, (_, index) => `    at frame${index} (file:///C:/x/dist/f.js:${index}:1)`),
    "",
    "Node.js v26.13.1"
  ].join("\n");
  const failure = prepareFailure(output);
  assert.match(failure, /Error: entrypoints\/dark\.ts: ui has no key "A\.b"\n {4}at frame0 /u);
  assert.doesNotMatch(failure, /frame1|Node\.js/u);
});

test("an edit during the wait for the IDE to load a rebuilt plugin is built after it, not dropped", async () => {
  let clock = 0;
  const stamps: (number | undefined)[] = [undefined, 50, 120];
  const waited: number[] = [];
  const isLoaded = await waitUntilLoaded({
    readStampMs: () => stamps.shift(),
    sinceMs: 100,
    timeoutMs: 1000,
    intervalMs: 10,
    async wait(milliseconds) {
      waited.push(milliseconds);
      clock += milliseconds;
    },
    now: () => clock
  });
  assert.equal(isLoaded, true);
  assert.deepEqual(waited, [10, 10]);
});

test("a load from before the rebuilt jar was written, an IDE starting up, is not reported as a reload", async () => {
  let clock = 0;
  const startupStampMs = 150;
  const isLoaded = await waitUntilLoaded({
    readStampMs: () => startupStampMs,
    sinceMs: rebuiltSinceMs({
      startedAtMs: 100,
      jarTimesMs: [90, 200]
    }),
    timeoutMs: 30,
    intervalMs: 10,
    async wait(milliseconds) {
      clock += milliseconds;
    },
    now: () => clock
  });
  assert.equal(isLoaded, false);
});

test("a rebuild that wrote no newer jar counts loads from its start", () => {
  assert.equal(
    rebuiltSinceMs({
      startedAtMs: 100,
      jarTimesMs: [90]
    }),
    100
  );
});

test("the wait for the IDE ends at the timeout so the next reload still runs", async () => {
  let clock = 0;
  const isLoaded = await waitUntilLoaded({
    readStampMs: () => undefined,
    sinceMs: 1,
    timeoutMs: 30,
    intervalMs: 10,
    async wait(milliseconds) {
      clock += milliseconds;
    },
    now: () => clock
  });
  assert.equal(isLoaded, false);
});

test("a jar the IDE did not notice is nudged until it reports the load", async () => {
  let clock = 0;
  let nudges = 0;
  const isLoaded = await waitUntilLoaded({
    readStampMs: () => (nudges >= 2 ? 1 : undefined),
    sinceMs: 1,
    timeoutMs: 1000,
    intervalMs: 10,
    nudgeEveryMs: 100,
    nudge() {
      nudges += 1;
    },
    async wait(milliseconds) {
      clock += milliseconds;
    },
    now: () => clock
  });
  assert.equal(isLoaded, true);
  assert.equal(nudges, 2);
});
