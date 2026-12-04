package com.avi12.intellijsvelte.language.grammar

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonShapeException
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty

/** The format this host reads, `TABLES_VERSION` of the toolchain. */
private const val TABLES_VERSION = 1

private fun JsonValue.ints(name: String): IntArray =
  member(name)
    .itemsOrEmpty()
    .map { it.intOrNull() ?: throw JsonShapeException("'$name' must hold integers") }
    .toIntArray()

private fun readColor(value: JsonValue): TokenColor? {
  val name = value.stringOrNull() ?: return null
  return TokenColor.entries.firstOrNull { it.name == name } ?: throw JsonShapeException("unknown color $name")
}

private fun readToken(value: JsonValue): TokenInfo {
  val kind = value.requireString("kind")
  return TokenInfo(
    name = value.requireString("name"),
    kind = TokenKind.entries.firstOrNull { it.wireName == kind } ?: throw JsonShapeException("unknown kind $kind"),
    isLiteral = value.member("isLiteral").booleanOrNull() ?: false,
    color = readColor(value.member("color"))
  )
}

private fun readLevel(value: JsonValue): OperatorLevel =
  OperatorLevel(value.ints("tokens").toSet(), value.member("isRightAssociative").booleanOrNull() ?: false)

private fun readExpressions(value: JsonValue): List<Expression> =
  value.member("members").itemsOrEmpty().map(::readExpression)

private fun readExpression(value: JsonValue): Expression {
  fun content(): Expression = readExpression(value.member("content"))
  return when (val type = value.requireString("type")) {
    "token" -> {
      Expression.Token(value.requireInt("token"))
    }

    "rule" -> {
      Expression.Rule(value.requireInt("rule"))
    }

    "seq" -> {
      Expression.Sequence(readExpressions(value), value.member("commit").intOrNull())
    }

    "choice" -> {
      Expression.Choice(readExpressions(value))
    }

    "repeat" -> {
      val isListOfRules = (value as? JsonObject)?.members?.containsKey("follow") == true
      val follow = value.ints("follow").toSet().takeIf { isListOfRules }
      Expression.Repeat(content(), value.requireInt("min"), follow)
    }

    "optional" -> {
      Expression.Optional(content())
    }

    "operators" -> {
      val levels = value.member("levels").itemsOrEmpty().map(::readLevel)
      Expression.Operators(readExpression(value.member("operand")), levels)
    }

    else -> {
      throw JsonShapeException("unknown expression $type")
    }
  }
}

private fun readLexer(value: JsonValue): LexerTable =
  LexerTable(
    intervalStarts = value.ints("intervalStarts"),
    intervalClasses = value.ints("intervalClasses"),
    classCount = value.requireInt("classCount"),
    transitions = value.ints("transitions"),
    accepts = value.ints("accepts")
  )

/** Reads the tables the build wrote; a file of another format is refused. */
internal fun readGrammarTables(text: String): GrammarTables {
  val document = JsonReader(text).readDocument()
  val version = document.requireInt("version")
  val isOtherFormat = version != TABLES_VERSION
  if (isOtherFormat) {
    throw JsonShapeException("the grammar tables are of format $version, not $TABLES_VERSION; build the plugin again")
  }
  return GrammarTables(
    tokens = document.member("tokens").itemsOrEmpty().map(::readToken),
    lexer = readLexer(document.member("lexer")),
    rules =
      document.member("rules").itemsOrEmpty().map {
        val isNode = it.member("isNode").booleanOrNull() ?: false
        GrammarRule(it.requireString("name"), isNode, readExpression(it.member("body")))
      },
    folds = document.member("folds").stringsOrEmpty().toSet(),
    structure =
      document.member("structure").itemsOrEmpty().map {
        StructureRule(it.requireString("rule"), it.requireString("name"))
      },
    braces =
      document.member("braces").itemsOrEmpty().mapNotNull { pair ->
        val tokens = pair.itemsOrEmpty().mapNotNull { it.intOrNull() }
        tokens.takeIf { it.size == 2 }?.let { (open, close) -> BracePairTokens(open, close) }
      }
  )
}
