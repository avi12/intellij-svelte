import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { planGrammars } from "#src/shims/grammar.js";
import { languagesSchema } from "#src/shims/language.js";
import { nameLanguages } from "#src/shims/names.js";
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

// A development run compiles an added or removed class and applies data live; describing names or layout must
// stay the second
test("names, layout and quotes change the tables only, never the classes", () => {
  const bare = {
    ...calc,
    declarations: [],
    references: [],
    scopes: [],
    exports: [],
    format: null,
    quotes: [],
    sample: null
  };
  const [before, after] = [bare, calc].map(grammar =>
    planGrammars(
      nameLanguages(
        languagesSchema.parse([
          {
            id: "Calc",
            fileExtensions: ["calc"],
            bracePairs: [],
            grammar
          }
        ])
      )
    )
  );

  assert.deepEqual(before?.kotlin, after?.kotlin);
  assert.deepEqual(before?.extensions, after?.extensions);
  assert.notDeepEqual(before?.files, after?.files);
});
