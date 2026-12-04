import { choice, cut, defineGrammar, operators, optional, repeat, seq, TokenColor } from "intellij-svelte/grammar";

// A small language of functions and sums. The first rule is the whole file; `cut` says "from here on this is
// surely a let", so a mistake in one statement is reported there and the next ones still parse.
export const calc = defineGrammar({
  tokens: {
    space: {
      pattern: /\s+/,
      isSkipped: true
    },
    comment: {
      pattern: /#.*/,
      isSkipped: true,
      color: TokenColor.LINE_COMMENT
    },
    number: {
      pattern: /\d+(\.\d+)?/,
      color: TokenColor.NUMBER
    },
    string: {
      pattern: /"([^"\\\n]|\\.)*"/,
      color: TokenColor.STRING
    },
    name: /[A-Za-z_]\w*/
  },
  rules: {
    file: ref => repeat(ref.statement),
    statement: ref => choice(ref.function, ref.let, ref.expressionStatement),
    function: ref => seq("fn", cut, ref.name, "(", optional(ref.parameters), ")", ref.block),
    parameters: ref => seq(ref.name, repeat(seq(",", ref.name))),
    block: ref => seq("{", cut, repeat(ref.statement), "}"),
    let: ref => seq("let", cut, ref.name, "=", ref.expression, ";"),
    expressionStatement: ref => seq(ref.expression, cut, ";"),
    expression: ref => choice(ref.binary, ref.primary),
    binary: ref =>
      operators({
        operand: ref.primary,
        levels: [{ left: ["+", "-"] }, { left: ["*", "/"] }, { right: ["^"] }]
      }),
    primary: ref => choice(ref.call, ref.number, ref.string, ref.name, ref.group),
    call: ref => seq(ref.name, "(", cut, optional(ref.arguments), ")"),
    arguments: ref => seq(ref.expression, repeat(seq(",", ref.expression))),
    group: ref => seq("(", cut, ref.expression, ")")
  },
  hidden: ["statement", "expression", "primary"],
  folds: ["block"],
  structure: {
    function: "name",
    let: "name"
  }
});
