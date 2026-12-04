package com.avi12.intellijsvelte.language.grammar

// A compiled grammar, as the toolchain's `grammar/tables.rs` writes it.

/** The platform's default language colors a token can have, by `TokenColor` of `intellij-svelte/grammar`. */
internal enum class TokenColor {
  BLOCK_COMMENT,
  BRACES,
  BRACKETS,
  CLASS_NAME,
  COMMA,
  CONSTANT,
  DOC_COMMENT,
  DOT,
  FUNCTION_CALL,
  FUNCTION_DECLARATION,
  IDENTIFIER,
  KEYWORD,
  LABEL,
  LINE_COMMENT,
  LOCAL_VARIABLE,
  MARKUP_ATTRIBUTE,
  MARKUP_TAG,
  METADATA,
  NUMBER,
  OPERATION_SIGN,
  PARAMETER,
  PARENTHESES,
  PREDEFINED_SYMBOL,
  SEMICOLON,
  STRING,
  VALID_STRING_ESCAPE
}

internal enum class TokenKind(
  val wireName: String
) {
  TOKEN("token"),
  WHITESPACE("whitespace"),
  COMMENT("comment")
}

internal data class TokenInfo(
  val name: String,
  val kind: TokenKind,
  val isLiteral: Boolean,
  val color: TokenColor?
)

/** The tokens' automaton over code points; state 0 starts every token. */
internal class LexerTable(
  val intervalStarts: IntArray,
  val intervalClasses: IntArray,
  val classCount: Int,
  val transitions: IntArray,
  val accepts: IntArray
)

internal data class OperatorLevel(
  val tokens: Set<Int>,
  val isRightAssociative: Boolean
)

/** What a rule matches. */
internal sealed interface Expression {
  data class Token(
    val token: Int
  ) : Expression

  data class Rule(
    val rule: Int
  ) : Expression

  /** [commit] members match before the sequence is committed; null when it never is. */
  data class Sequence(
    val members: List<Expression>,
    val commit: Int?
  ) : Expression

  data class Choice(
    val members: List<Expression>
  ) : Expression

  /** [follow] is set for a list of rules: what may come after it, which recovery never skips. */
  data class Repeat(
    val content: Expression,
    val minimum: Int,
    val follow: Set<Int>?
  ) : Expression

  data class Optional(
    val content: Expression
  ) : Expression

  data class Operators(
    val operand: Expression,
    val levels: List<OperatorLevel>
  ) : Expression
}

internal data class GrammarRule(
  val name: String,
  val isNode: Boolean,
  val body: Expression
)

internal data class StructureRule(
  val rule: String,
  val name: String
)

internal data class BracePairTokens(
  val open: Int,
  val close: Int
)

internal class GrammarTables(
  val tokens: List<TokenInfo>,
  val lexer: LexerTable,
  val rules: List<GrammarRule>,
  val folds: Set<String>,
  val structure: List<StructureRule>,
  val braces: List<BracePairTokens>
)
