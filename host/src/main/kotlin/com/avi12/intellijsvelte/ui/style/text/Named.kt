package com.avi12.intellijsvelte.ui.style.text

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull

/** One of a closed set of CSS keywords, by the word the style engine writes. */
internal interface Named {
  val wireName: String
}

/** The one of [all] the style names under [key], null for none and for a word this host does not know. */
internal fun <T : Named> JsonValue.named(
  key: String,
  all: Iterable<T>
): T? {
  val word = member(key).stringOrNull() ?: return null
  return all.firstOrNull { it.wireName == word }
}

/** The words the style writes under [key], apart. */
internal fun JsonValue.words(key: String): Set<String> =
  member(key)
    .stringOrNull()
    .orEmpty()
    .split(' ')
    .filter { it.isNotEmpty() }
    .toSet()
