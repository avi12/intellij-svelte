// Loaded before a project's code: what its sources report goes to stdout, one line of JSON each.

import { DONE_KEY, type Report, REPORT_PREFIX } from "./wire.ts";

let queue = Promise.resolve();

function write(report: Report) {
  process.stdout.write(`${REPORT_PREFIX}${JSON.stringify(report)}\n`);
}

function messageOf(error: unknown) {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

/** Runs one after another, since the runs of one source share what its module holds. */
function report(...[key, version, run]: [string, number, () => unknown]) {
  queue = queue.then(async () => {
    try {
      write({
        key,
        version,
        value: await run()
      });
    } catch (error) {
      write({
        key,
        version,
        error: messageOf(error)
      });
    }
  });
  return "";
}

function fail(...[keys, error]: [readonly string[], unknown]) {
  for (const key of keys) {
    write({
      key,
      version: 1,
      error: messageOf(error)
    });
  }
}

function finish() {
  queue = queue.then(() =>
    write({
      key: DONE_KEY,
      version: 1
    })
  );
}

async function surface() {
  // Imported late: Svelte's runtime is read through hooks that the program registers first
  const { createSurface } = await import("./surface.ts");
  return createSurface();
}

Object.assign(globalThis, {
  report,
  fail,
  finish,
  surface
});
