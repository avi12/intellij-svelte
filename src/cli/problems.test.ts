import assert from "node:assert/strict";
import { test } from "node:test";

import { fixOf } from "#src/cli/problems.js";
import { type Problem, ProblemCause, ProblemSeverity, ProblemSource, ProblemState } from "#src/dev/problems/schema.js";

const DETAIL =
  "B.kt:7:1\nIllegalStateException: Write-unsafe context!\nHint: use nonModal\nFix: Replace any() with nonModal()\nStack:";

function problemOf({ source, state, detail }: Pick<Problem, "source" | "state" | "detail">) {
  return {
    time: "2026-01-01T00:00:00.000Z",
    plugin: "plugin",
    severity: ProblemSeverity.ERROR,
    cause: ProblemCause.TRANSIENT,
    title: "title",
    source,
    state,
    detail
  } satisfies Problem;
}

test("an ide error with a Fix line names the edit", () => {
  const problem = problemOf({
    source: ProblemSource.IDE_ERROR,
    state: ProblemState.RAISED,
    detail: DETAIL
  });
  assert.equal(fixOf(problem), "Replace any() with nonModal()");
});

test("other sources, recovered lines and details without a Fix line have no fix", () => {
  const other = problemOf({
    source: ProblemSource.APP,
    state: ProblemState.RAISED,
    detail: DETAIL
  });
  const recovered = problemOf({
    source: ProblemSource.IDE_ERROR,
    state: ProblemState.RECOVERED,
    detail: DETAIL
  });
  const plain = problemOf({
    source: ProblemSource.IDE_ERROR,
    state: ProblemState.RAISED,
    detail: "no fix here"
  });
  assert.equal(fixOf(other), undefined);
  assert.equal(fixOf(recovered), undefined);
  assert.equal(fixOf(plain), undefined);
});
