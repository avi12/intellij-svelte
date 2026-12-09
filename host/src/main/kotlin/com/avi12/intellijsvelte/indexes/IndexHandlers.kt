package com.avi12.intellijsvelte.indexes

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.naming.declarationIndexName
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.smartReadAction
import com.intellij.openapi.project.Project
import com.intellij.util.indexing.ID

/** `declarations:<language id>` asks a grammar language's own index. */
private const val DECLARATIONS_PREFIX = "declarations:"

private fun indexIdOf(name: String): String {
  val isDeclarations = name.startsWith(DECLARATIONS_PREFIX)
  if (isDeclarations) {
    return declarationIndexName(name.removePrefix(DECLARATIONS_PREFIX))
  }
  val definition =
    requireNotNull(IndexSettings.definitions.firstOrNull { it.name == name }) {
      "This plugin has no index named $name: add entrypoints/$name.index.ts"
    }
  return definition.id
}

// What runs in the read action, rather than a suspend function that runs it: detekt resolves only the stdlib, so it
// calls the modifier of such a function redundant
private fun <Answer> querying(
  project: Project,
  data: JsonValue,
  query: IndexQueries.() -> Answer
): () -> Answer {
  val name = data.requireString(Field.NAME)
  val indexId = indexIdOf(name)
  return {
    val id =
      checkNotNull(ID.findByName<String, List<Int>>(indexId)) {
        "The IDE has not registered the index $name yet"
      }
    IndexQueries(project, id).query()
  }
}

private fun payloadOf(occurrence: Occurrence): JsonValue =
  jsonObject(
    Field.KEY to occurrence.key.toJson(),
    Field.PATH to occurrence.path.toJson(),
    Field.START to JsonNumber(occurrence.start.toDouble()),
    Field.END to JsonNumber(occurrence.end.toDouble())
  )

/** What the plugin's indexes answer: where a key occurs, and which keys there are. */
internal fun indexHandlers(context: IdeContext): Map<String, IdeHandler> =
  mapOf(
    MessageType.QUERY_INDEX to { data ->
      val key = data.member(Field.KEY).stringOrNull()
      val query =
        querying(context.project, data) {
          val wanted = key?.let(::listOf) ?: keys()
          wanted.flatMap(::occurrences)
        }
      val found = smartReadAction(context.project, query)
      JsonArray(found.map(::payloadOf))
    },
    MessageType.ALL_INDEX_KEYS to { data ->
      val keys = smartReadAction(context.project, querying(context.project, data) { keys() })
      JsonArray(keys.map { it.toJson() })
    }
  )
