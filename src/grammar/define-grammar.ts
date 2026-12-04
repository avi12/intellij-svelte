// `defineGrammar`: a language's tokens and rules, as data the build compiles into the tables the IDE lexes and
// parses with, so typing never waits for Node.

import { z } from "zod";

import { type RuleInput, toRule } from "./rules.ts";
import { grammarSchema, type RuleExpression, RuleType } from "./schema.ts";
import type { TokenColor } from "./token-color.ts";

/** A token with more to say than its pattern. */
export interface TokenDefinition {
  readonly pattern: RegExp;
  /** The editor's color for it. A comment color also makes a skipped token a comment. */
  readonly color?: TokenColor;
  /** The rules never see it: spacing and comments. */
  readonly isSkipped?: boolean;
}

/** What a rule function gets: a reference to each token and rule, by name. */
export type References<Name extends string> = Readonly<Record<Name, RuleExpression>>;

function referencesTo<Name extends string>(names: readonly Name[]) {
  const entries = names.map(name => {
    const reference = {
      type: RuleType.REF,
      name
    } satisfies RuleExpression;
    return [name, reference] as const;
  });
  function hasEveryName(value: unknown) {
    return typeof value === "object" && value !== null && names.every(name => name in value);
  }

  return z.custom<References<Name>>(hasEveryName).parse(Object.fromEntries(entries));
}

function serializeToken([name, definition]: [string, RegExp | TokenDefinition]) {
  const { pattern, color, isSkipped = false } = definition instanceof RegExp ? { pattern: definition } : definition;
  return {
    name,
    pattern: {
      source: pattern.source,
      flags: pattern.flags
    },
    isSkipped,
    color: color ?? null
  };
}

function keysOf<Name extends string>(record: Readonly<Record<Name, unknown>>) {
  return Object.keys(record).filter((key): key is Name => key in record);
}

/**
 * A language's grammar, for `languages[].grammar`. Tokens are regular expressions: the longest match wins, a literal
 * of the rules wins a tie, then the order written. The first rule is the whole file; every other rule makes a node of
 * the syntax tree unless `hidden` lists it.
 *
 * @example
 *   export const toy = defineGrammar({
 *     tokens: { space: { pattern: /\s+/, isSkipped: true }, name: /[a-z]+/ },
 *     rules: { file: ref => repeat(ref.set), set: ref => seq(ref.name, "=", cut, ref.name, ";") }
 *   });
 * @returns The grammar as data.
 * @throws {z.ZodError} When a name or a color is not one a grammar can have.
 */
export function defineGrammar<TokenName extends string, RuleName extends string>({
  tokens,
  rules,
  hidden = [],
  folds = [],
  structure
}: {
  /** The tokens, by name: a regular expression, or one with a color or skipped. */
  tokens: Readonly<Record<TokenName, RegExp | TokenDefinition>>;
  /** The rules, by name, the whole file first. Each gets references to the others. */
  rules: Readonly<Record<RuleName, (references: References<NoInfer<TokenName | RuleName>>) => RuleInput>>;
  /** The rules that make no node of their own, such as a choice between kinds of statement. */
  hidden?: readonly NoInfer<RuleName>[];
  /** The rules whose nodes can be folded. */
  folds?: readonly NoInfer<RuleName>[];
  /** The rules the structure view lists, each with the token or rule inside it that names the entry. */
  structure?: Readonly<Partial<Record<NoInfer<RuleName>, NoInfer<TokenName | RuleName>>>>;
}) {
  const ruleNames = keysOf(rules);
  const references = referencesTo<TokenName | RuleName>([...keysOf(tokens), ...ruleNames]);
  const hiddenNames: ReadonlySet<string> = new Set(hidden);
  return grammarSchema.parse({
    tokens: Object.entries<RegExp | TokenDefinition>(tokens).map(serializeToken),
    rules: ruleNames.map(name => ({
      name,
      isHidden: hiddenNames.has(name),
      body: toRule(rules[name](references))
    })),
    folds,
    structure: Object.entries(structure ?? {}).map(([rule, name]) => ({
      rule,
      name
    }))
  });
}
