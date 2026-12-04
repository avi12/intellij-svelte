import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { compileGrammar } from "#src/toolchain/grammar.js";

import { calc } from "./grammars/calc.ts";

// The host's tests lex and parse with these tables, so what the toolchain writes and what Kotlin reads are held to
// each other. `UPDATE_FIXTURES=1 bun run test` writes the file anew after a change of the tables.
const FIXTURE = fileURLToPath(new URL("../../host/src/test/resources/grammars/calc.json", import.meta.url));

test("the example grammar compiles into the tables the host's tests read", () => {
  const tables = compileGrammar({
    key: "grammar",
    grammar: calc,
    bracePairs: [
      ["(", ")"],
      ["{", "}"]
    ]
  });
  if (process.env["UPDATE_FIXTURES"] === "1") {
    writeFileSync(FIXTURE, `${tables}\n`);
  }

  // Compared as data: the formatter lays the file out its own way
  assert.deepEqual(JSON.parse(tables), JSON.parse(readFileSync(FIXTURE, "utf8")));
});
