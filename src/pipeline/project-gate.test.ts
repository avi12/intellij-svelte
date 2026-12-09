import assert from "node:assert/strict";
import { test } from "node:test";

import { projectGateSchema, renderProjectGate } from "./project-gate.ts";

test("a gate renders both parts as lists, whether written as one name or several", () => {
  const gate = projectGateSchema.parse({
    dependsOn: "winui-svelte",
    fileExists: ["svelte.config.js", "svelte.config.ts"]
  });
  assert.deepEqual(JSON.parse(renderProjectGate(gate)), {
    dependsOn: ["winui-svelte"],
    fileExists: ["svelte.config.js", "svelte.config.ts"]
  });
});

test("an empty gate is refused with the way to write one", () => {
  const parsed = projectGateSchema.safeParse({});
  assert.equal(parsed.success, false);
  assert.match(String(parsed.error), /dependsOn, fileExists or isTrusted/u);
});
