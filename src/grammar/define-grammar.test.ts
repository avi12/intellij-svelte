import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { compileGrammar } from "#src/toolchain/grammar.js";

import { defineGrammar } from "./define-grammar.ts";
import { cut, operators, repeat, seq } from "./rules.ts";
import { TokenColor } from "./token-color.ts";

const TOY = defineGrammar({
  tokens: {
    space: {
      pattern: /\s+/,
      isSkipped: true
    },
    number: /\d+/
  },
  rules: {
    file: ref => repeat(ref.set),
    set: ref => seq("set", cut, ref.sum, ";"),
    sum: ref =>
      operators({
        operand: ref.number,
        levels: [{ left: ["+"] }]
      })
  }
});

function compile(grammar: typeof TOY) {
  return compileGrammar({
    key: "grammar",
    grammar,
    bracePairs: []
  });
}

test("a grammar is data: tokens in order, the start rule first, strings as literals", () => {
  assert.deepEqual(TOY.tokens[1], {
    name: "number",
    pattern: {
      source: String.raw`\d+`,
      flags: ""
    },
    isSkipped: false,
    color: null
  });
  assert.deepEqual(
    TOY.rules.map(({ name }) => name),
    ["file", "set", "sum"]
  );
  assert.deepEqual(TOY.rules[1]?.body, {
    type: "seq",
    members: [
      {
        type: "literal",
        value: "set"
      },
      { type: "cut" },
      {
        type: "ref",
        name: "sum"
      },
      {
        type: "literal",
        value: ";"
      }
    ]
  });
});

test("a rule refers only to what the grammar has", () => {
  assert.throws(() =>
    defineGrammar({
      tokens: {
        number: /\d+/
      },
      rules: {
        // @ts-expect-error: no token or rule is called "nothing"
        file: ref => ref.nothing
      }
    })
  );
  const misnamed = defineGrammar({
    tokens: {
      number: /\d+/
    },
    rules: {
      file: ref => ref.number
    },
    // @ts-expect-error: no rule is called "block"
    folds: ["block"]
  });
  assert.throws(() => compile(misnamed), /folds: "block" makes no node/u);
});

test("the build refuses what it cannot compile, naming the place", () => {
  const recursive = defineGrammar({
    tokens: {
      number: /\d+/
    },
    rules: {
      file: ref => seq(ref.file, ref.number)
    }
  });
  assert.throws(() => compile(recursive), /grammar: rules\.file: left recursion/u);
  const anchored = defineGrammar({
    tokens: {
      number: /^\d+/
    },
    rules: {
      file: ref => ref.number
    }
  });
  assert.throws(() => compile(anchored), /grammar: tokens\.number: anchors/u);
});

test("the colors are the same set in TypeScript, the toolchain and the host", () => {
  function namesIn({ file, pattern }: { file: string; pattern: RegExp }) {
    const text = readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), "utf8");
    return pattern.exec(text)?.[1]?.match(/[A-Za-z_]+/gu) ?? [];
  }

  const expected = Object.values(TokenColor).toSorted();
  const kotlin = namesIn({
    file: "host/src/main/kotlin/com/avi12/intellijsvelte/language/grammar/GrammarTables.kt",
    pattern: /enum class TokenColor \{([^}]*)\}/u
  });
  const rust = namesIn({
    file: "tooling/crates/toolchain/src/grammar/input.rs",
    pattern: /pub enum TokenColor \{([^}]*)\}/u
  });
  assert.deepEqual(kotlin.toSorted(), expected);
  assert.deepEqual(rust.map(name => name.replaceAll(/(?<=[a-z])(?=[A-Z])/gu, "_").toUpperCase()).toSorted(), expected);
});
