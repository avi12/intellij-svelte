package com.avi12.intellijsvelte.indexes

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.language.FileGlob
import com.avi12.intellijsvelte.wire.Field
import java.util.regex.Pattern

/** The group of a pattern whose text is the key (KEY_GROUP of `src/pipeline/kinds/navigation/index-pattern.ts`). */
private const val KEY_GROUP = "key"
private const val ID = "id"
private const val VERSION = "version"
private const val PATTERNS = "patterns"

/** One `<name>.index.ts`, as the build writes it into the settings. */
internal class IndexDefinition(
  val name: String,
  val id: String,
  val version: Int,
  filePatterns: List<String>,
  patterns: List<String>
) {
  private val globs = filePatterns.map(FileGlob::of)
  private val patterns = patterns.map(Pattern::compile)

  fun covers(fileName: String): Boolean = globs.any { it.matches(fileName) }

  /**
   * Every match of every pattern, by the text of its key group: the start and end offset of each occurrence, one after
   * the other. A match whose key is empty is none.
   *
   * @param checkCanceled Called before each match, so indexing stops when the IDE says so.
   */
  fun entriesOf(
    text: CharSequence,
    checkCanceled: () -> Unit
  ): Map<String, List<Int>> {
    val found = HashMap<String, MutableList<Int>>()
    for (pattern in patterns) {
      val matcher = pattern.matcher(text)
      while (matcher.find()) {
        checkCanceled()
        val key = matcher.group(KEY_GROUP)
        if (key.isNullOrEmpty()) {
          continue
        }
        val offsets = found.getOrPut(key) { mutableListOf() }
        offsets.add(matcher.start(KEY_GROUP))
        offsets.add(matcher.end(KEY_GROUP))
      }
    }
    return found
  }
}

/** The definitions of the `indexes` setting; none for a plugin with no index. */
internal fun readIndexDefinitions(setting: String?): List<IndexDefinition> {
  val document = setting?.let { JsonReader(it).readDocument() } ?: return emptyList()
  return document.itemsOrEmpty().map { item ->
    IndexDefinition(
      name = item.requireString(Field.NAME),
      id = item.requireString(ID),
      version = item.member(VERSION).doubleOrNull()?.toInt() ?: 0,
      filePatterns = item.member(Field.FILE_PATTERNS).stringsOrEmpty(),
      patterns = item.member(PATTERNS).stringsOrEmpty()
    )
  }
}
