package com.avi12.intellijsvelte.typing

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

internal data class AutoPair(
  val open: String,
  val close: String
)

internal data class Replacement(
  val typed: String,
  val insert: String
)

internal class EnterRule(
  val beforeText: Regex,
  val appendText: String
)

/** What follows a typed character: the stretch that becomes [text], and where the caret goes. */
internal data class TypedChange(
  val start: Int,
  val end: Int,
  val text: String,
  val caret: Int
)

/** The rules of `<name>.typing.ts` files, as data: nothing here asks the app, so typing never waits. */
internal class TypingRules(
  private val pairs: List<AutoPair> = emptyList(),
  private val replacements: List<Replacement> = emptyList(),
  private val enterRules: List<EnterRule> = emptyList(),
  private val triggerCharacters: String = "",
  private val hasOnTyped: Boolean = false,
  val invalidPatterns: List<String> = emptyList()
) {
  fun asksAfter(typed: Char): Boolean = hasOnTyped && (triggerCharacters.isEmpty() || typed in triggerCharacters)

  /** The pair that goes around a selection when [typed] replaces it. */
  fun surrounding(typed: Char): AutoPair? = pairs.firstOrNull { it.open.length == 1 && it.open[0] == typed }

  /** Whether the caret is inside a closing text that is already there, so [typed] only steps over its character. */
  fun stepsOver(
    typed: Char,
    text: CharSequence,
    caret: Int
  ): Boolean {
    val isNext = caret < text.length && text[caret] == typed
    return isNext &&
      pairs.any { pair ->
        pair.close.indices.any { pair.close[it] == typed && text.startsWith(pair.close, caret - it) }
      }
  }

  /** What to change once [text] holds the typed character and [caret] is after it; a replacement wins over a pair. */
  fun afterTyped(
    text: CharSequence,
    caret: Int
  ): TypedChange? = replacementAt(text, caret) ?: closingAt(text, caret)

  /** The closing character that goes with [deleted], the character before the caret, in an empty pair. */
  fun emptyPairClose(
    deleted: Char,
    text: CharSequence,
    caret: Int
  ): Char? {
    val isAtEnd = caret >= text.length
    if (isAtEnd) {
      return null
    }
    val next = text[caret]
    val isPair = pairs.any { it.open == deleted.toString() && it.close == next.toString() }
    return next.takeIf { isPair }
  }

  /** What Enter writes on the new line, unless the IDE's own continuation ([lineStart]) already wrote it. */
  fun onEnter(
    previousLine: CharSequence,
    lineStart: CharSequence
  ): String? {
    val rule = enterRules.firstOrNull { it.beforeText.containsMatchIn(previousLine) } ?: return null
    val isWritten = lineStart.trimEnd().endsWith(rule.appendText.trim())
    return rule.appendText.takeUnless { isWritten }
  }

  private fun replacementAt(
    text: CharSequence,
    caret: Int
  ): TypedChange? {
    val found = replacements.firstOrNull { endsAt(text, caret, it.typed) } ?: return null
    val start = caret - found.typed.length
    return TypedChange(start, caret, found.insert, start + found.insert.length)
  }

  private fun closingAt(
    text: CharSequence,
    caret: Int
  ): TypedChange? {
    val pair = pairs.filter { endsAt(text, caret, it.open) }.maxByOrNull { it.open.length } ?: return null
    val isClosed = text.startsWith(pair.close, caret)
    val isBeforeWord = caret < text.length && text[caret].isLetterOrDigit()
    // An apostrophe in a word, or a third quote, is not the start of a pair
    val before = text.getOrNull(caret - pair.open.length - 1)
    val isSymmetric = pair.open == pair.close
    val isAfterWord = isSymmetric && before != null && (before.isLetterOrDigit() || before == pair.open.last())
    val isLeftAlone = isClosed || isBeforeWord || isAfterWord
    return TypedChange(caret, caret, pair.close, caret).takeUnless { isLeftAlone }
  }

  private fun endsAt(
    text: CharSequence,
    caret: Int,
    typed: String
  ): Boolean = caret >= typed.length && text.startsWith(typed, caret - typed.length)

  companion object {
    /** The rules of several files that cover one name, in their order. */
    fun merge(all: List<TypingRules>): TypingRules =
      TypingRules(
        pairs = all.flatMap { it.pairs },
        replacements = all.flatMap { it.replacements },
        enterRules = all.flatMap { it.enterRules }
      )

    /** Reads one entry of the `typing` setting. */
    fun of(settings: JsonValue): TypingRules {
      val invalid = mutableListOf<String>()
      val enterRules =
        settings.member(Field.ON_ENTER_RULES).itemsOrEmpty().mapNotNull { rule ->
          val source = rule.member(Field.BEFORE_TEXT).stringOrNull() ?: return@mapNotNull null
          val pattern = runCatching { Regex(source) }.getOrNull()
          val isUnreadable = pattern == null
          if (isUnreadable) {
            invalid += source
          }
          val append = rule.member(Field.APPEND_TEXT).stringOrNull()
          pattern?.let { regex -> append?.let { EnterRule(regex, it) } }
        }
      return TypingRules(
        pairs = twoStrings(settings, Field.AUTO_CLOSING_PAIRS, Field.OPEN, Field.CLOSE, ::AutoPair),
        replacements = twoStrings(settings, Field.REPLACEMENTS, Field.TYPED, Field.INSERT, ::Replacement),
        enterRules = enterRules,
        triggerCharacters = settings.member(Field.TRIGGER_CHARACTERS).stringOrNull().orEmpty(),
        hasOnTyped = settings.member(Field.HAS_ON_TYPED).booleanOrNull() == true,
        invalidPatterns = invalid
      )
    }

    private fun <Value> twoStrings(
      settings: JsonValue,
      list: String,
      first: String,
      second: String,
      make: (String, String) -> Value
    ): List<Value> =
      settings.member(list).itemsOrEmpty().mapNotNull { entry ->
        val one = entry.member(first).stringOrNull() ?: return@mapNotNull null
        entry.member(second).stringOrNull()?.let { make(one, it) }
      }
  }
}
