import assert from "node:assert/strict";
import test from "node:test";

import * as enums from "#src/enums.js";

// `intellij-svelte/enums` holds closed sets only, each written as the repository writes one: an object of UPPER_CASE
// members whose values are distinct strings, so `Name.MEMBER` and the literal it stands for are interchangeable.

const MEMBER_NAME = /^[A-Z][A-Z\d]*(?:_[A-Z\d]+)*$/u;

test("every export of the enums entry is an object of upper-case members with distinct string values", () => {
  const wrong = Object.entries(enums).flatMap(([name, set]) => {
    const entries = Object.entries(set);
    const values = entries.map(([, value]) => value);
    const isClosedSet =
      entries.length > 0 &&
      entries.every(([member, value]) => MEMBER_NAME.test(member) && typeof value === "string") &&
      new Set(values).size === values.length;
    return isClosedSet ? [] : [name];
  });
  assert.deepEqual(wrong, []);
});
