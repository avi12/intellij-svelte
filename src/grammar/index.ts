// `intellij-svelte/grammar`: a language's own lexer, parser and syntax tree, described as data.

export { defineGrammar } from "./define-grammar.ts";
export type { References, TokenDefinition } from "./define-grammar.ts";
export { choice, cut, operators, optional, repeat, repeat1, seq } from "./rules.ts";
export type { Precedence, RuleInput } from "./rules.ts";
export type { Grammar, GrammarFormat, RuleExpression } from "./schema.ts";
export { WrapStyle } from "./schema.ts";
export { TokenColor } from "./token-color.ts";
