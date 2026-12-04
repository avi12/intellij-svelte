// What a rule is written with. The names are tree-sitter's, so a grammar reads as one; a string is a literal.

import { type RuleExpression, RuleType } from "./schema.ts";

/** What a rule helper takes: a literal as a string, a `ref.name` reference, or another helper's result. */
export type RuleInput = string | RuleExpression;

/** One precedence level of {@link operators}: the operators and the way a chain of them groups. */
export type Precedence = { readonly left: readonly string[] } | { readonly right: readonly string[] };

/**
 * The rule an input stands for.
 *
 * @example
 *   toRule("let"); // { type: "literal", value: "let" }
 */
export function toRule(input: RuleInput) {
  const literal = {
    type: RuleType.LITERAL,
    value: String(input)
  } satisfies RuleExpression;
  return typeof input === "string" ? literal : input;
}

/**
 * Each part, one after the other.
 *
 * @example
 *   seq("let", cut, ref.identifier, "=", ref.expression, ";");
 */
export function seq(...members: readonly RuleInput[]) {
  return {
    type: RuleType.SEQ,
    members: members.map(toRule)
  } satisfies RuleExpression;
}

/**
 * The first alternative that matches, tried in the order written, so write the longer of two that start alike first.
 *
 * @example
 *   choice(ref.call, ref.identifier);
 */
export function choice(...members: readonly RuleInput[]) {
  return {
    type: RuleType.CHOICE,
    members: members.map(toRule)
  } satisfies RuleExpression;
}

/**
 * The content any number of times, none included. A repeat of rules, such as statements, also recovers: text that
 * starts none of them is marked as an error and parsing goes on after it.
 *
 * @example
 *   seq("{", repeat(ref.statement), "}");
 */
export function repeat(content: RuleInput) {
  return {
    type: RuleType.REPEAT,
    content: toRule(content),
    min: 0
  } satisfies RuleExpression;
}

/**
 * The content one time or more.
 *
 * @example
 *   repeat1(ref.digit);
 */
export function repeat1(content: RuleInput) {
  return {
    type: RuleType.REPEAT,
    content: toRule(content),
    min: 1
  } satisfies RuleExpression;
}

/**
 * The content or nothing.
 *
 * @example
 *   seq("return", optional(ref.expression), ";");
 */
export function optional(content: RuleInput) {
  return {
    type: RuleType.OPTIONAL,
    content: toRule(content)
  } satisfies RuleExpression;
}

/**
 * Inside `seq`: what came before is enough to know this is the construct. From here on a missing part is reported
 * as an error on this node, instead of giving up on it, so write it after a keyword or an opening bracket.
 *
 * @example
 *   seq("if", cut, "(", ref.expression, ")", ref.block);
 */
export const cut: RuleExpression = { type: RuleType.CUT };

/**
 * Binary operators over an operand, loosest level first. It is a whole rule, and makes a node named after the rule
 * for each operator applied: `1 + 2 * 3` is a `binary` of `1` and a `binary` of `2 * 3`.
 *
 * @example
 *   binary: ref => operators({ operand: ref.primary, levels: [{ left: ["+", "-"] }, { right: ["**"] }] })
 */
export function operators({ operand, levels }: { operand: RuleInput; levels: readonly Precedence[] }) {
  return {
    type: RuleType.OPERATORS,
    operand: toRule(operand),
    levels: levels.map(level =>
      "left" in level
        ? {
            operators: level.left,
            isRightAssociative: false
          }
        : {
            operators: level.right,
            isRightAssociative: true
          }
    )
  } satisfies RuleExpression;
}
