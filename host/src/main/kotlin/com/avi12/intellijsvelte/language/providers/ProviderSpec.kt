package com.avi12.intellijsvelte.language.providers

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.language.FileGlob
import com.avi12.intellijsvelte.wire.Field

/**
 * One provider of the app, as the build described it: its name (the entrypoint's), the files it covers, and what
 * else its kind told the host ([settings] is the provider's whole entry).
 */
internal class ProviderSpec(
  val provider: String,
  private val globs: List<FileGlob>,
  val settings: JsonValue
) {
  fun covers(fileName: String): Boolean = globs.any { it.matches(fileName) }

  companion object {
    /** Reads the JSON a language kind writes under its key of `intellij-svelte.properties`; anything else is no providers. */
    fun parseAll(json: String?): List<ProviderSpec> {
      val entries = json?.let { runCatching { JsonReader(it).readDocument() }.getOrNull() } ?: return emptyList()
      return entries.itemsOrEmpty().mapNotNull { entry ->
        val provider = entry.member(Field.PROVIDER).stringOrNull() ?: return@mapNotNull null
        ProviderSpec(provider, entry.member(Field.FILE_PATTERNS).stringsOrEmpty().map(FileGlob::of), entry)
      }
    }
  }
}
