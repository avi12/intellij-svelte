import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";

import { findRiskyAny, findRiskyAnyIn } from "#scripts/lint/modality-any.ts";

/** A file that may keep a risky-looking `ModalityState.any()`, and why. Empty: every use runs paint or cleanup only. */
const ALLOWED = new Map<string, string>();

test("a completion or model edit under ModalityState.any() is found", () => {
  const found = findRiskyAny(
    "a()\nApplicationManager.getApplication().invokeLater({ LookupManager.get() }, ModalityState.any())"
  );
  assert.deepEqual(found, [
    {
      line: 2,
      call: "LookupManager"
    }
  ]);
});

test("a paint-only use is not", () => {
  assert.deepEqual(findRiskyAny("invokeLater({ redraw(windows) }, ModalityState.any())"), []);
});

test("a withContext body that writes is found", () => {
  const source = "withContext(Dispatchers.EDT + ModalityState.any().asContextElement()) { WriteCommandAction.run() }";
  assert.equal(findRiskyAny(source).length, 1);
});

test("no host file schedules completion or model edits with ModalityState.any()", () => {
  const files = execFileSync("git", ["ls-files", "host/src/main/kotlin/*.kt"], { encoding: "utf8" })
    .split("\n")
    .filter(file => file !== "" && !ALLOWED.has(file));
  const risky = files.flatMap(file => findRiskyAnyIn(file).map(hit => `${file}:${hit.line} ${hit.call}`));
  assert.deepEqual(
    risky,
    [],
    "use ModalityState.nonModal(): any() is for painting only, or add the file to ALLOWED with the reason"
  );
});
