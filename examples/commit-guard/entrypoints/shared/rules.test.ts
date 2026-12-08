import assert from "node:assert/strict";
import { test } from "node:test";

import { leftoversIn, messageProblem, typeOf } from "./rules.ts";

test("typeOf reads the type of a Conventional Commit", () => {
  assert.equal(typeOf("feat(table)!: sort by column"), "feat!");
  assert.equal(typeOf("fix: stop the loop"), "fix");
  assert.equal(typeOf("wip: stuff"), undefined);
  assert.equal(typeOf("Update files"), undefined);
});

test("messageProblem accepts a short typed subject", () => {
  assert.equal(messageProblem("docs: explain the rules\n\nA long body is fine"), null);
  assert.match(messageProblem("oops") ?? "", /type/u);
  assert.match(messageProblem(`fix: ${"a".repeat(80)}`) ?? "", /72/u);
});

test("leftoversIn finds debugger lines and focused tests", () => {
  const text = "test.only('a', () => {\n  debugger;\n});\nconst debuggerName = 1;\n";
  assert.deepEqual(
    leftoversIn(text).map(({ label }) => label),
    [".only", "debugger"]
  );
});
