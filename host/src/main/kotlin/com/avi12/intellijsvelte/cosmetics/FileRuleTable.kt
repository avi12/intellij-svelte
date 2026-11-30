package com.avi12.intellijsvelte.cosmetics

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.FileGlob
import com.avi12.intellijsvelte.wire.Field

/**
 * What the build wrote for one cosmetic kind: rules in the order the entrypoints list them, each a pattern on the
 * name of a file and what the IDE shows for it. The first rule that matches wins.
 */
internal class FileRuleTable<Value : Any>(
  private val rules: List<Pair<FileGlob, Value>>
) {
  fun firstMatch(fileName: String): Value? = rules.firstOrNull { (glob) -> glob.matches(fileName) }?.second

  companion object {
    /** Reads the JSON array a cosmetic kind writes under its key; [read] makes a rule of one entry, or null to skip it. */
    fun <Value : Any> parse(
      json: String?,
      read: (JsonValue) -> Value?
    ): FileRuleTable<Value> {
      val entries = json?.let { runCatching { JsonReader(it).readDocument() }.getOrNull() }?.itemsOrEmpty().orEmpty()
      val rules =
        entries.mapNotNull { entry ->
          val pattern = entry.member(Field.PATTERN).stringOrNull() ?: return@mapNotNull null
          read(entry)?.let { FileGlob.of(pattern) to it }
        }
      return FileRuleTable(rules)
    }
  }
}
