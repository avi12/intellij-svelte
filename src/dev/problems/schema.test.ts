import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { ProblemCause, ProblemSeverity, ProblemSource, ProblemState } from "#src/dev/problems/schema.js";

/** A file of the repository, with Unix line ends. */
function readSource(path: string) {
  return readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8").replaceAll("\r", "");
}

const RUST_SCHEMA = readSource("tooling/crates/problem-feed/src/schema.rs");
const KOTLIN_PROBLEMS = readSource("host/src/main/kotlin/com/avi12/intellijsvelte/dev/exchange/DevProblems.kt");

/** The kebab-case names of a Rust enum's variants. */
function rustVariants(name: string) {
  const body = new RegExp(String.raw`pub enum ${name} \{([\s\S]*?)\n\}`).exec(RUST_SCHEMA)?.[1] ?? "";
  return [...body.matchAll(/^\s{4}([A-Z]\w*),/gm)].map(match =>
    (match[1] ?? "").replace(/(?<=[a-z])(?=[A-Z])/g, "-").toLowerCase()
  );
}

test("the zod enums name what the Rust problem feed writes", () => {
  assert.deepEqual(Object.values(ProblemSource).toSorted(), rustVariants("Source").toSorted());
  assert.deepEqual(Object.values(ProblemSeverity).toSorted(), rustVariants("Severity").toSorted());
  assert.deepEqual(Object.values(ProblemCause).toSorted(), rustVariants("Cause").toSorted());
  assert.deepEqual(Object.values(ProblemState).toSorted(), rustVariants("State").toSorted());
});

test("the host raises only sources the feed knows", () => {
  const wireNames = [...KOTLIN_PROBLEMS.matchAll(/^\s+[A-Z]+\("([\w-]+)"/gm)].map(match => match[1]);
  assert.ok(wireNames.length > 0);
  const sources = new Set<string | undefined>(Object.values(ProblemSource));
  for (const name of wireNames) {
    assert.ok(sources.has(name), `${name} is not a problem source`);
  }
});
