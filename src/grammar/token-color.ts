/**
 * The color of a token in the editor: the key of the same name in the IDE's default language colors, so a theme
 * colors a custom language as it colors the others. A comment color also marks a skipped token as a comment.
 *
 * @example
 *   const number = token(/\d+/, { color: TokenColor.NUMBER });
 */
export const TokenColor = {
  BLOCK_COMMENT: "BLOCK_COMMENT",
  BRACES: "BRACES",
  BRACKETS: "BRACKETS",
  CLASS_NAME: "CLASS_NAME",
  COMMA: "COMMA",
  CONSTANT: "CONSTANT",
  DOC_COMMENT: "DOC_COMMENT",
  DOT: "DOT",
  FUNCTION_CALL: "FUNCTION_CALL",
  FUNCTION_DECLARATION: "FUNCTION_DECLARATION",
  IDENTIFIER: "IDENTIFIER",
  KEYWORD: "KEYWORD",
  LABEL: "LABEL",
  LINE_COMMENT: "LINE_COMMENT",
  LOCAL_VARIABLE: "LOCAL_VARIABLE",
  MARKUP_ATTRIBUTE: "MARKUP_ATTRIBUTE",
  MARKUP_TAG: "MARKUP_TAG",
  METADATA: "METADATA",
  NUMBER: "NUMBER",
  OPERATION_SIGN: "OPERATION_SIGN",
  PARAMETER: "PARAMETER",
  PARENTHESES: "PARENTHESES",
  PREDEFINED_SYMBOL: "PREDEFINED_SYMBOL",
  SEMICOLON: "SEMICOLON",
  STRING: "STRING",
  VALID_STRING_ESCAPE: "VALID_STRING_ESCAPE"
} as const;
/** One color of {@link TokenColor}. */
export type TokenColor = (typeof TokenColor)[keyof typeof TokenColor];
