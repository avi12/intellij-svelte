// The parts of a CSS value definition (`none | <dashed-ident>#{1,4} | fit-content( <length> )`): the keywords, the
// functions and the types and properties it refers to. Multipliers, brackets and ranges say how many, not what.

/** What a part of a value definition is. */
export const PartKind = {
  KEYWORD: "keyword",
  FUNCTION: "function",
  TYPE: "type",
  PROPERTY: "property"
} as const;

/** One of the kinds of part a value definition is made of. */
export type PartKind = (typeof PartKind)[keyof typeof PartKind];

/** One part of a value definition, and whether it is written in the arguments of a function. */
export interface GrammarPart {
  kind: PartKind;
  name: string;
  isArgument: boolean;
}

const RANGE = String.raw`(?:\s*\[[^\]]*\])?`;
const NAME = String.raw`-?[a-zA-Z][\w-]*`;
const TOKEN = new RegExp(
  [
    `<'(?<property>[^']+)'${RANGE}>`,
    String.raw`<(?<type>[^>\s[]+)${RANGE}>`,
    "'(?<literal>[^']*)'",
    // A word joined to a symbol, such as a descriptor's `U+`, is no keyword
    String.raw`(?<call>${NAME})\(`,
    `(?<word>${NAME})`,
    String.raw`(?<open>\()`,
    String.raw`(?<close>\))`
  ].join("|"),
  "gu"
);

/** The parts of a value definition, in the order written. */
export function grammarParts(syntax: string) {
  const parts: GrammarPart[] = [];
  let depth = 0;
  for (const { groups = {} } of syntax.matchAll(TOKEN)) {
    const found = Object.values(PartKind).flatMap(kind => {
      const name = groups[GROUP_OF_KIND[kind]];
      return name === undefined
        ? []
        : [
            {
              kind,
              name,
              isArgument: depth > 0
            }
          ];
    });
    parts.push(...found);
    const isOpening = groups["call"] !== undefined || groups["open"] !== undefined;
    if (isOpening) {
      depth++;
    }

    if (groups["close"] !== undefined) {
      depth--;
    }
  }

  return parts;
}

const GROUP_OF_KIND = {
  [PartKind.KEYWORD]: "word",
  [PartKind.FUNCTION]: "call",
  [PartKind.TYPE]: "type",
  [PartKind.PROPERTY]: "property"
} as const;
