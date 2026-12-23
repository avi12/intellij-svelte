package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull

/** A value of a closed set, by the word a stylesheet has for it. */
internal interface WireWord {
  val wireName: String
}

/** The value of [T] that [key] names, or null when it is absent or a word this host does not know. */
internal inline fun <reified T> JsonValue.word(key: String): T? where T : Enum<T>, T : WireWord =
  wordOf<T>(member(key).stringOrNull())

/** The value of [T] called [name]. */
internal inline fun <reified T> wordOf(name: String?): T? where T : Enum<T>, T : WireWord =
  enumValues<T>().firstOrNull { it.wireName == name }
