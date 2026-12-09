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

/** A node type and the child type that is its name. */
internal data class NamedRule(
  val rule: String,
  val name: String
)

internal data class BracePairTokens(
  val open: Int,
  val close: Int
)

/** When the items of a node go on lines of their own, as `WrapStyle` of `intellij-svelte/grammar` spells it. */
internal enum class WrapStyle(
  val wireName: String
) {
  IF_LONG("ifLong"),
  CHOP_DOWN("chopDown"),
  ALWAYS("always")
}

/** The other language of a template language: the token whose text it is. */
internal data class TemplateRules(
  val content: Int,
  val language: String
)

/** The formatter's rules: the node types indented, wrapped and aligned, and the tokens spaced. */
internal data class FormatRules(
  val indent: Set<String>,
  val spaceBefore: Set<Int>,
  val spaceAfter: Set<Int>,
  val noSpaceBefore: Set<Int>,
  val noSpaceAfter: Set<Int>,
  val wrap: Map<String, WrapStyle> = emptyMap(),
  val align: Set<String> = emptySet()
)

/** What names are: who declares and uses them, and how far they are seen. */
internal data class NamingRules(
  val declarations: List<NamedRule> = emptyList(),
  val references: List<NamedRule> = emptyList(),
  val scopes: Set<String> = emptySet(),
  val exports: Set<String> = emptySet()
)

/** The parts of the tree the editor folds, lists and matches. */
internal data class OutlineRules(
  val folds: Set<String> = emptySet(),
  val structure: List<NamedRule> = emptyList(),
  val braces: List<BracePairTokens> = emptyList()
)

/** What typing and its settings page follow. */
internal data class EditingRules(
  val format: FormatRules? = null,
  val quotes: Set<Char> = emptySet(),
  val sample: String? = null,
  val template: TemplateRules? = null
)

internal class GrammarTables(
  val tokens: List<TokenInfo>,
  val lexer: LexerTable,
  val rules: List<GrammarRule>,
  val outline: OutlineRules = OutlineRules(),
  val naming: NamingRules = NamingRules(),
  val editing: EditingRules = EditingRules()
)
