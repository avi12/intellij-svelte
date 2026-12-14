package com.avi12.intellijsvelte.jsonschema

import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.language.FileGlobs
import com.avi12.intellijsvelte.wire.Field

/** Where a schema comes from: the URL the IDE downloads, or the text the build wrote. */
internal sealed interface SchemaSource {
  data class Remote(
    val url: String
  ) : SchemaSource

  data class Inline(
    val text: String
  ) : SchemaSource
}

/** One `<name>.json-schema.ts`: the files it applies to, the name the schema picker shows and the schema. */
internal class JsonSchemaSpec(
  val provider: String,
  val name: String,
  private val globs: FileGlobs,
  val source: SchemaSource
) {
  /** [path] is the file's path with `/` between folders. */
  fun covers(path: String): Boolean = globs.matches(path)

  companion object {
    /** The key of `intellij-svelte.properties` the build lists the schemas under (`src/pipeline/kinds/language/json-schema.ts`). */
    private const val PROPERTY = "jsonSchemas"

    /** The plugin's schemas, read again when a development run rewrites the settings. */
    val all: List<JsonSchemaSpec> by HostSettings.derived { parseAll(HostSettings.valueOf(PROPERTY)) }

    /** Reads what the build wrote; an entry with no provider or no schema is left out, anything else is none. */
    fun parseAll(json: String?): List<JsonSchemaSpec> {
      val entries = json?.let { runCatching { JsonReader(it).readDocument() }.getOrNull() } ?: return emptyList()
      return entries.itemsOrEmpty().mapNotNull { entry ->
        val provider = entry.member(Field.PROVIDER).stringOrNull() ?: return@mapNotNull null
        val url = entry.member(Field.URL).stringOrNull()?.let(SchemaSource::Remote)
        val text = entry.member(Field.TEXT).stringOrNull()?.let(SchemaSource::Inline)
        val source = url ?: text ?: return@mapNotNull null
        val name = entry.member(Field.NAME).stringOrNull() ?: provider
        JsonSchemaSpec(provider, name, FileGlobs.of(entry.member(Field.FILE_PATTERNS).stringsOrEmpty()), source)
      }
    }
  }
}
