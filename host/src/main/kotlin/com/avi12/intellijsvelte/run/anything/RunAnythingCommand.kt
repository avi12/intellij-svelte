package com.avi12.intellijsvelte.run.anything

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** A provider's prefix: what Run Anything text must start with to be the provider's. */
internal data class RunAnythingPrefix(
  val provider: String,
  val prefix: String
) {
  /** What follows the prefix and its space, or null when [text] is not this provider's. */
  fun restOf(text: String): String? {
    val trimmed = text.trimStart()
    val isExact = trimmed == prefix
    val isPrefixed = trimmed.startsWith("$prefix ")
    return when {
      isExact -> ""
      isPrefixed -> trimmed.removePrefix("$prefix ").trimStart()
      else -> null
    }
  }

  /** Whether the user is still typing the prefix itself, so the bare prefix is worth offering. */
  fun isBeingTyped(text: String): Boolean {
    val trimmed = text.trimStart()
    return trimmed.isNotEmpty() && prefix.startsWith(trimmed) && trimmed != prefix
  }
}

/** A command Run Anything shows or runs: the provider's, the text after its prefix, and a grey description. */
data class RunAnythingCommand(
  val provider: String,
  val prefix: String,
  val command: String,
  val description: String? = null
) {
  /** The whole line, as the list shows it and the history keeps it. */
  val line: String get() = listOf(prefix, command).filter { it.isNotEmpty() }.joinToString(" ")

  /** Reads the answers of the app. */
  companion object {
    /** Reads the answer to `runAnythingSuggest`; a suggestion with no command is dropped. */
    internal fun parseAll(
      answer: JsonValue,
      prefix: RunAnythingPrefix
    ): List<RunAnythingCommand> =
      answer.itemsOrEmpty().mapNotNull { value ->
        val command = value.member(Field.COMMAND).stringOrNull()?.takeIf { it.isNotBlank() } ?: return@mapNotNull null
        RunAnythingCommand(prefix.provider, prefix.prefix, command, value.member(Field.DESCRIPTION).stringOrNull())
      }
  }
}
