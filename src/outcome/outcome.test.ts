import assert from "node:assert/strict";
import { test } from "node:test";

import { assertNever, failed, ok, type Outcome, OutcomeKind } from "#src/outcome/outcome.js";

function describeOutcome(outcome: Outcome<number>) {
  switch (outcome.kind) {
    case OutcomeKind.OK:
      return `ok ${outcome.value}`;
    case OutcomeKind.FAILED:
      return `failed ${outcome.reason}`;
    default:
      return assertNever(outcome);
  }
}

test("ok carries its value and failed its reason", () => {
  assert.equal(describeOutcome(ok(3)), "ok 3");
  assert.equal(describeOutcome(failed("no")), "failed no");
});
