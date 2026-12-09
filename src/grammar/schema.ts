// A grammar as data: what `defineGrammar` returns, what the config carries and what the toolchain compiles
// (`tooling/crates/toolchain/src/grammar/input.rs`).

import { z } from "zod";

import { TokenColor } from "./token-color.ts";

/** The kinds of a rule expression, by the names the toolchain reads. */
export const RuleType = {
  CHOICE: "choice",
  CUT: "cut",
  LITERAL: "literal",
  OPERATORS: "operators",
  OPTIONAL: "optional",
  REF: "ref",
  REPEAT: "repeat",
  SEQ: "seq"
} as const;

/** One precedence level of `operators`. */
export interface OperatorLevel {
  readonly operators: readonly string[];
  readonly isRightAssociative: boolean;
}

/** What a rule matches. */
export type RuleExpression =
  | {
      readonly type: typeof RuleType.LITERAL;
      readonly value: string;
    }
  | {
      readonly type: typeof RuleType.REF;
      readonly name: string;
    }
  | {
      readonly type: typeof RuleType.SEQ;
      readonly members: readonly RuleExpression[];
    }
  | {
      readonly type: typeof RuleType.CHOICE;
      readonly members: readonly RuleExpression[];
    }
  | {
      readonly type: typeof RuleType.REPEAT;
      readonly content: RuleExpression;
      readonly min: 0 | 1;
    }
  | {
      readonly type: typeof RuleType.OPTIONAL;
      readonly content: RuleExpression;
    }
  | { readonly type: typeof RuleType.CUT }
  | {
      readonly type: typeof RuleType.OPERATORS;
      readonly operand: RuleExpression;
      readonly levels: readonly OperatorLevel[];
    };

const ruleExpressionSchema: z.ZodType<RuleExpression> = z.lazy(() =>
  z.discriminatedUnion("type", [
    z.strictObject({
      type: z.literal(RuleType.LITERAL),
      value: z.string().min(1)
    }),
    z.strictObject({
      type: z.literal(RuleType.REF),
      name: z.string()
    }),
    z.strictObject({
      type: z.literal(RuleType.SEQ),
      members: z.array(ruleExpressionSchema)
    }),
    z.strictObject({
      type: z.literal(RuleType.CHOICE),
      members: z.array(ruleExpressionSchema).min(1)
    }),
    z.strictObject({
      type: z.literal(RuleType.REPEAT),
      content: ruleExpressionSchema,
      min: z.union([z.literal(0), z.literal(1)])
    }),
    z.strictObject({
      type: z.literal(RuleType.OPTIONAL),
      content: ruleExpressionSchema
    }),
    z.strictObject({
      type: z.literal(RuleType.CUT)
    }),
    z.strictObject({
      type: z.literal(RuleType.OPERATORS),
      operand: ruleExpressionSchema,
      levels: z.array(
        z.strictObject({
          operators: z.array(z.string().min(1)).min(1),
          isRightAssociative: z.boolean()
        })
      )
    })
  ])
);

const nameSchema = z.string().regex(/^[A-Za-z_]\w*$/u, "a token or rule name is letters, digits and _");

/** A rule and the token of its node that is a name. */
const namedRuleSchema = z.strictObject({
  rule: z.string(),
  name: z.string()
});

const spacedSchema = z.array(z.string().min(1)).default([]);

/** When the formatter puts the items of a node on lines of their own. */
export const WrapStyle = {
  /** The items past the right margin move to new lines. */
  IF_LONG: "ifLong",
  /** Every item gets its own line once the node does not fit. */
  CHOP_DOWN: "chopDown",
  ALWAYS: "always"
} as const;
/** A value of {@link WrapStyle}. */
export type WrapStyle = (typeof WrapStyle)[keyof typeof WrapStyle];

const formatSchema = z.strictObject({
  indent: z.array(z.string()).default([]),
  spaceAround: spacedSchema,
  spaceBefore: spacedSchema,
  spaceAfter: spacedSchema,
  noSpaceBefore: spacedSchema,
  noSpaceAfter: spacedSchema,
  /** The rules whose items wrap, and when; the right margin is the code style's. */
  wrap: z.record(z.string(), z.enum(WrapStyle)).default({}),
  /** The rules whose items on lines of their own line up under the first. */
  align: z.array(z.string()).default([])
});

const templateLanguageSchema = z.strictObject({
  /** The token whose text is the other language, such as the markup between the template's tags. */
  content: z.string(),
  /** The IDE's id of that language, such as `HTML`, `XML`, `JSON` or `Markdown`. */
  language: z.string().min(1)
});

/** How the IDE's formatter lays a language out. */
export type GrammarFormat = z.input<typeof formatSchema>;

const tokenSchema = z.strictObject({
  name: nameSchema,
  pattern: z.strictObject({
    source: z.string(),
    flags: z.string()
  }),
  isSkipped: z.boolean(),
  color: z.enum(TokenColor).nullable()
});

/** A whole grammar, checked wherever it arrives from. */
export const grammarSchema = z.strictObject({
  tokens: z.array(tokenSchema),
  rules: z
    .array(
      z.strictObject({
        name: nameSchema,
        isHidden: z.boolean(),
        body: ruleExpressionSchema
      })
    )
    .min(1, "a grammar needs at least one rule; the first one is the whole file"),
  folds: z.array(z.string()),
  structure: z.array(namedRuleSchema),
  declarations: z.array(namedRuleSchema).default([]),
  references: z.array(namedRuleSchema).default([]),
  scopes: z.array(z.string()).default([]),
  exports: z.array(z.string()).default([]),
  format: formatSchema.nullable().default(null),
  quotes: z.array(z.string().length(1, "a quote is one character")).default([]),
  sample: z.string().nullable().default(null),
  template: templateLanguageSchema.nullable().default(null)
});

/** A grammar as data, as `defineGrammar` returns it. */
export type Grammar = z.infer<typeof grammarSchema>;
