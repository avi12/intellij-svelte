import assert from "node:assert/strict";
import { test } from "node:test";

import { Command, USAGE } from "#src/cli/arguments.js";
import { OPTIONS } from "#src/cli/arguments/options.js";

/** The commands that still run under an older name, so the usage does not list them. */
const RENAMED = new Set<string>([Command.CREATE, Command.PUBLISH, Command.INIT]);

test("the usage lists every command", () => {
  for (const command of Object.values(Command).filter(each => !RENAMED.has(each))) {
    assert.match(USAGE, new RegExp(`^ {2}${command} `, "m"), `${command} is missing from the usage`);
  }
});

test("the usage describes every option that has a description, with its value", () => {
  for (const [name, spec] of Object.entries(OPTIONS)) {
    const isDescribed = "description" in spec;
    if (!isDescribed) {
      continue;
    }

    const placeholder = "value" in spec ? ` <${spec.value}>` : "";
    assert.ok(USAGE.includes(`--${name}${placeholder}: ${spec.description}`), `--${name} is missing from the usage`);
  }
});

test("an option the dev loop passes itself is not in the usage", () => {
  assert.ok(!USAGE.includes("--report"));
});
