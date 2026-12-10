// A component's versions, over a pretend Svelte wrapper: all of them are the first one.
import assert from "node:assert/strict";
import test from "node:test";

import { applyComponents, keepComponent } from "./components.js";

const key = Symbol("hmr");

function createModule() {
  const data = {};
  const rendered = [];
  let accepted;
  /** Runs one version of the module, as the compiled component does. */
  function run(version) {
    const hot = {
      data,
      accept(callback) {
        accepted = callback;
      }
    };
    const component = keepComponent({
      hot,
      wrapper: {
        [key]: {
          fn: version
        }
      },
      key
    });
    hot.accept(module => rendered.push(module.default[key].fn));
    return component;
  }

  return {
    rendered,
    run,
    update: () => accepted()
  };
}

test("every version exports the first, which an update points at the newest", () => {
  const { rendered, run, update } = createModule();
  const first = run("one");
  assert.equal(run("two"), first);
  assert.equal(run("three"), first);
  update();
  update();
  assert.deepEqual(rendered, ["three"]);
});

test("a version that ran without an update is shown when the page mounts again", () => {
  const { rendered, run } = createModule();
  run("one");
  applyComponents();
  run("two");
  applyComponents();
  applyComponents();
  assert.deepEqual(rendered, ["two"]);
});
