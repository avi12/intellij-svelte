// The mounts of a page, over a pretend Svelte: what an update that fails leaves on screen.
import assert from "node:assert/strict";
import test from "node:test";

import { createMounts } from "./mounts.js";

globalThis.document = { querySelectorAll: () => [] };

function createPage() {
  const shown = [];
  const svelte = {
    mount(name) {
      if (name === "broken") {
        throw new Error("broken");
      }

      shown.push(name);
      return name;
    },
    tick: () => Promise.resolve(),
    unmount(name) {
      shown.splice(shown.indexOf(name), 1);
    }
  };
  return {
    shown,
    run: () => createMounts(svelte)
  };
}

test("what is on screen stays until the new run mounts", () => {
  const { shown, run } = createPage();
  const first = run();
  first.mount("first");
  first.unmountAll();
  assert.deepEqual(shown, ["first"]);

  const second = run();
  assert.throws(() => second.mount("broken"));
  assert.deepEqual(shown, ["first"]);

  run().mount("third");
  assert.deepEqual(shown, ["third"]);
});

test("a run that mounts nothing takes the old mount down once it succeeded", () => {
  const { shown, run } = createPage();
  const first = run();
  first.mount("first");
  first.unmountAll();
  globalThis.webHotDropStale();
  assert.deepEqual(shown, []);
});

test("a run that failed leaves the old mount for the next run to replace", () => {
  const { shown, run } = createPage();
  const first = run();
  first.mount("first");
  first.unmountAll();
  globalThis.webHotKeepStale();
  // Another update that succeeds without mounting takes nothing down
  globalThis.webHotDropStale();
  assert.deepEqual(shown, ["first"]);

  first.unmountAll();
  run().mount("second");
  assert.deepEqual(shown, ["second"]);
});
