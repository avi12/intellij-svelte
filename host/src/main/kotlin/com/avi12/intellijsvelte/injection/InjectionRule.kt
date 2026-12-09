package com.avi12.intellijsvelte.injection

import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import java.util.regex.Pattern

/** One `<name>.injection.ts` as the build described it. */
internal class InjectionRule(
  private val spec: ProviderSpec,
  val language: String,
  private val pattern: Pattern,
  val prefix: String?,
  val suffix: String?
) {
  fun covers(fileName: String): Boolean = spec.covers(fileName)

  /** Where the `code` group of each match stands in [text], leaving out empty ones. */
  fun codeIn(text: CharSequence): List<CodeSpan> {
    val matcher = pattern.matcher(text)
    return generateSequence { matcher.takeIf { it.find() }?.let { it.start(CODE_GROUP) to it.end(CODE_GROUP) } }
      .filter { (start, end) -> start in 0..<end }
      .map { (start, end) -> CodeSpan(start, end, this) }
      .toList()
  }

  companion object {
    private const val CODE_GROUP = "code"

    /** Reads the `injections` setting; a rule without a language or a pattern Java reads is left out. */
    fun parseAll(json: String?): List<InjectionRule> = ProviderSpec.parseAll(json).mapNotNull(::parse)

    private fun parse(spec: ProviderSpec): InjectionRule? {
      val settings = spec.settings
      val language = settings.member(Field.LANGUAGE).stringOrNull() ?: return null
      val source = settings.member(Field.PATTERN).stringOrNull() ?: return null
      val pattern = runCatching { Pattern.compile(source) }.getOrNull() ?: return null
      val prefix = settings.member(Field.PREFIX).stringOrNull()
      return InjectionRule(spec, language, pattern, prefix, settings.member(Field.SUFFIX).stringOrNull())
    }
  }
}

/** A stretch of a file that is another language, by offsets in the file. */
internal class CodeSpan(
  val start: Int,
  val end: Int,
  val rule: InjectionRule
)

/** The spans of every rule in file order; where two overlap, the one that starts first stands. */
internal fun codeSpans(
  rules: List<InjectionRule>,
  text: CharSequence
): List<CodeSpan> {
  val kept = mutableListOf<CodeSpan>()
  for (span in rules.flatMap { it.codeIn(text) }.sortedBy { it.start }) {
    val isClear = kept.isEmpty() || kept.last().end <= span.start
    if (isClear) {
      kept.add(span)
    }
  }
  return kept
}
