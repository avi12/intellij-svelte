package com.avi12.intellijsvelte.search

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.windows.PanelsField

/** What choosing a result opens. */
internal sealed interface SearchTarget {
  data class Place(
    val path: String,
    val start: Int
  ) : SearchTarget

  data class Page(
    val url: String
  ) : SearchTarget

  /** An `omnibox` suggestion, which the app is told of. */
  data class Suggestion(
    val content: String
  ) : SearchTarget
}

/** One result of the app's search. */
internal data class SearchHit(
  val label: String,
  val target: SearchTarget,
  val detail: String? = null,
  val icon: JsonValue? = null
) {
  companion object {
    private val WEB_ADDRESS = Regex("https?://\\S+", RegexOption.IGNORE_CASE)

    /** Reads the answer to `search`; a result with no label, or that does nothing, is dropped. */
    fun parseAll(answer: JsonValue): List<SearchHit> = answer.itemsOrEmpty().mapNotNull(::parse)

    private fun parse(value: JsonValue): SearchHit? {
      val label = value.member(Field.LABEL).stringOrNull()?.takeIf { it.isNotEmpty() } ?: return null
      val target = targetOf(value) ?: return null
      return SearchHit(label, target, value.member(Field.DETAIL).stringOrNull(), value.member(Field.ICON))
    }

    private fun targetOf(value: JsonValue): SearchTarget? {
      val path = value.member(Field.PATH).stringOrNull()?.takeIf { it.isNotEmpty() }
      val isPlace = path != null
      if (isPlace) {
        return SearchTarget.Place(path, value.member(Field.START).intOrNull()?.coerceAtLeast(0) ?: 0)
      }
      val content = value.member(PanelsField.CONTENT).stringOrNull()
      val isSuggestion = content != null
      if (isSuggestion) {
        return SearchTarget.Suggestion(content)
      }
      return value
        .member(Field.URL)
        .stringOrNull()
        ?.takeIf(WEB_ADDRESS::matches)
        ?.let(SearchTarget::Page)
    }
  }
}
