package com.avi12.intellijsvelte.language.grammar

/** A part of the parsed tree; its leaves are the tokens in order. */
internal sealed interface ParseNode {
  data object Leaf : ParseNode

  data class Branch(
    val rule: Int,
    val children: List<ParseNode>
  ) : ParseNode

  /** What could not be parsed: the tokens skipped, or none where one is missing. */
  data class Error(
    val message: String,
    val children: List<ParseNode>
  ) : ParseNode
}

private const val NAMED_ALTERNATIVES = 3

/** What an error says was expected where [expression] does not match. */
internal fun describeExpected(
  tables: GrammarTables,
  expression: Expression
): String =
  when (expression) {
    is Expression.Token -> {
      val token = tables.tokens[expression.token]
      if (token.isLiteral) {
        "'${token.name}'"
      } else {
        token.name
      }
    }

    is Expression.Rule -> {
      tables.rules[expression.rule].name
    }

    is Expression.Sequence -> {
      expression.members
        .firstOrNull()
        ?.let { describeExpected(tables, it) }
        .orEmpty()
    }

    is Expression.Choice -> {
      expression.members.take(NAMED_ALTERNATIVES).joinToString(" or ") { describeExpected(tables, it) }
    }

    is Expression.Repeat -> {
      describeExpected(tables, expression.content)
    }

    is Expression.Optional -> {
      describeExpected(tables, expression.content)
    }

    is Expression.Operators -> {
      describeExpected(tables, expression.operand)
    }
  }
