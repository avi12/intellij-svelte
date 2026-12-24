import assert from "node:assert/strict";
import { test } from "node:test";

import { stripTypes } from "./strip-types.mjs";

test("types go and every place stays, with a resource opened in the head of a loop too", () => {
  for (const [source, expected] of [
    ["let count: number = 0;", "let count         = 0;"],
    ["for (using x: File = open(); x.ok; x.next()) {}", "for (using x       = open(); x.ok; x.next()) {}"],
    ["async () => { for (await using x = open(); ; ) {} };", "async () => { for (await using x = open(); ; ) {} };"]
  ]) {
    assert.equal(stripTypes(source), expected);
  }
});
