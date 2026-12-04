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
    parameters: ref => seq(ref.parameter, repeat(seq(",", ref.parameter))),
    parameter: ref => seq(ref.name),
    block: ref => seq("{", cut, repeat(ref.statement), "}"),
    let: ref => seq("let", cut, ref.name, "=", ref.expression, ";"),
    expressionStatement: ref => seq(ref.expression, cut, ";"),
    expression: ref => choice(ref.binary, ref.primary),
    binary: ref =>
      operators({
        operand: ref.primary,
        levels: [{ left: ["+", "-"] }, { left: ["*", "/"] }, { right: ["^"] }]
      }),
    primary: ref => choice(ref.call, ref.number, ref.string, ref.variable, ref.group),
    variable: ref => seq(ref.name),
    call: ref => seq(ref.name, "(", cut, optional(ref.arguments), ")"),
    arguments: ref => seq(ref.expression, repeat(seq(",", ref.expression))),
    group: ref => seq("(", cut, ref.expression, ")")
  },
  hidden: ["statement", "expression", "primary"],
  folds: ["block"],
  structure: {
    function: "name",
    let: "name"
  },
  // Ctrl+click, Rename and Find Usages: a name is seen inside the function that declares it, and a function or
  // a let at the top of a file from every other .calc file
  declarations: {
    function: "name",
    parameter: "name",
    let: "name"
  },
  references: {
    call: "name",
    variable: "name"
  },
  scopes: ["function", "block"],
  exports: ["function", "let"],
  format: {
    indent: ["block"],
    spaceAround: ["=", "+", "-", "*", "/", "^"],
    spaceAfter: [",", "fn", "let"],
    spaceBefore: ["{"],
    noSpaceBefore: [",", ";", ")"],
    noSpaceAfter: ["("]
  },
  quotes: ['"'],
  sample: `# The colors of Calc
fn area(width, height) {
  print("area", width * height);
}
let total = area(2, 3) + 4;`
});
