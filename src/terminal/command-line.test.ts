import assert from "node:assert/strict";
import { test } from "node:test";

import { commandLineOf, commandSchema } from "./command-line.ts";

function lineOf(options: unknown) {
  return commandLineOf(commandSchema.parse(options));
}

test("a command and plain arguments are typed as written", () => {
  assert.equal(
    lineOf({
      command: "claude",
      args: ["--resume"]
    }),
    "claude --resume"
  );
});

test("an argument with a space, a sign of the shell or nothing at all is double-quoted", () => {
  assert.equal(
    lineOf({
      command: "git",
      args: ["commit", "-m", "two words", "", "$HOME"]
    }),
    'git commit -m "two words" "" "$HOME"'
  );
});

test("no command types nothing", () => {
  assert.equal(lineOf({}), undefined);
});

test("arguments without a command, and a double quote in one, name the key and the fix", () => {
  assert.throws(() => lineOf({ args: ["x"] }), /add command/u);
  assert.throws(
    () =>
      lineOf({
        command: "echo",
        args: ['say "hi"']
      }),
    /write it into command instead/u
  );
});
