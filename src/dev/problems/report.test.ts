import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";

import { PROBLEM_MARKER, reportAdvice } from "#src/dev/problems/report.js";
import { problemSchema } from "#src/dev/problems/schema.js";
import { DEV_MANIFEST_ENV } from "#src/pipeline/host/host-contract.js";

afterEach(() => {
  delete process.env[DEV_MANIFEST_ENV];
  mock.restoreAll();
});

test("a development run writes one marked line per key, which host-hot reads", () => {
  process.env[DEV_MANIFEST_ENV] = "manifest.json";
  const write = mock.method(process.stderr, "write", () => true);
  const problem = {
    key: "a.png|png",
    title: "Wrong extension",
    detail: "C:/p/a.png is a WebM; rename it to .webm"
  };
  assert.equal(reportAdvice(problem), true);
  assert.equal(reportAdvice(problem), false);
  assert.equal(write.mock.callCount(), 1);
  const [line] = write.mock.calls[0]?.arguments ?? [];
  assert.ok(typeof line === "string" && line.startsWith(PROBLEM_MARKER) && line.endsWith("\n"));
  const news = JSON.parse(line.slice(PROBLEM_MARKER.length));
  assert.equal(news.cause, "advice");
  assert.equal(news.title, problem.title);
  // The fields the feed adds are what a line of the feed has besides these
  assert.equal(
    problemSchema.safeParse({
      ...news,
      time: "t",
      plugin: "p",
      source: "app",
      severity: "warning"
    }).success,
    true
  );
});

test("production writes nothing", () => {
  const write = mock.method(process.stderr, "write", () => true);
  assert.equal(
    reportAdvice({
      key: "other",
      title: "t",
      detail: "d"
    }),
    false
  );
  assert.equal(write.mock.callCount(), 0);
});
