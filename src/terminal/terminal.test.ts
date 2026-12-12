import assert from "node:assert/strict";
import { test } from "node:test";

import { createTerminal } from "./terminal.ts";

test("createTerminal names the option that is wrong and how to fix it, before asking the IDE", async () => {
  await assert.rejects(createTerminal({ name: "" }), /a terminal needs a name/u);
  await assert.rejects(
    createTerminal({
      name: "x",
      args: ["a"]
    }),
    /add command/u
  );
});
