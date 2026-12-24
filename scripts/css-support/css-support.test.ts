import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { decide, staleClaims, Status } from "./decide.ts";
import { cssFeatures } from "./features.ts";
import { supportPage } from "./page.ts";

const decisions = cssFeatures().map(decide);

function keysOf(status: string) {
  return decisions.filter(decision => decision.status === status).map(({ key, detail }) => `${key}: ${detail}`);
}

test("every CSS feature of current browsers is decided: it works, or the engine says why it cannot", () => {
  assert.deepEqual(keysOf(Status.UNDECIDED), []);
});

test("every claim is what the engine does, and is about a feature that exists", () => {
  assert.deepEqual(keysOf(Status.WRONG), []);
  assert.deepEqual(staleClaims(cssFeatures()), []);
});

test("the support page is what the engine gives", () => {
  const page = readFileSync(new URL("../../docs/css-support.md", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  assert.equal(page, supportPage(decisions));
});
