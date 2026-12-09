import assert from "node:assert/strict";
import { test } from "node:test";

import { cssModule } from "./css-module.js";

test("a CSS module keeps one object, which reads the newest names and tells who read the old", () => {
  const hot = {
    data: {}
  };
  let updates = 0;
  function createSubscriber(start) {
    start(() => {
      updates += 1;
    });
    return () => {};
  }

  const bound = [];
  const first = cssModule({
    hot,
    createSubscriber,
    bind: next => bound.push(next.title),
    names: {
      title: "a_title"
    }
  });
  const names = {
    title: "a_title",
    big: "a_big"
  };
  const second = cssModule({
    hot,
    createSubscriber,
    bind() {},
    names
  });
  assert.equal(second, first);
  // The first version's named exports are given the names of the second too
  assert.equal(bound.length, 2);
  assert.equal(first.big, "a_big");
  assert.deepEqual({ ...first }, names);
  assert.equal(updates, 2);
});
