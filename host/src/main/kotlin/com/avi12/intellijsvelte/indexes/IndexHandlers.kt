package com.avi12.intellijsvelte.indexes

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.indexes.presence.ProjectIndex
import com.avi12.intellijsvelte.indexes.reading.IndexReader
import com.avi12.intellijsvelte.indexes.reading.Occurrence
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.components.service
import kotlinx.coroutines.flow.dropWhile
import kotlinx.coroutines.launch
import kotlin.time.Duration
import kotlin.time.Duration.Companion.milliseconds

private fun payloadOf(occurrence: Occurrence): JsonValue =
  jsonObject(
    Field.KEY to occurrence.key.toJson(),
    Field.PATH to occurrence.path.toJson(),
    Field.START to occurrence.start.toJson(),
    Field.END to occurrence.end.toJson()
  )

/** The app names every limit; null is its word for none. */
private fun limitOf(data: JsonValue): Duration =
  data.member(Field.TIMEOUT_MS).doubleOrNull()?.milliseconds ?: Duration.INFINITE

/** [items] as the member [name] of an answer that read an index, or the answer that there was none to read. */
private fun answerOf(
  name: String,
  items: List<JsonValue>?
): JsonValue =
  when (items) {
    null -> jsonObject(Field.HAS_INDEX to false.toJson())
    else -> jsonObject(Field.HAS_INDEX to true.toJson(), name to JsonArray(items))
  }

/** Tells the app of each change after this call. One coroutine sends them all, so they leave in their order. */
private fun reportChanges(
  context: IdeContext,
  index: ProjectIndex
) {
  val first = index.current()
  context.scope.launch {
    index.state.dropWhile { it == first }.collect {
      // The handlers are made while the host still is, and asking for the service waits until it can send
      context.project.service<HostService>().send(MessageType.INDEX_STATE_CHANGED, it.toJson())
    }
  }
}

/** Whether the project has an index, for the app to ask; from here on the app also hears when that changes. */
internal fun indexHandlers(context: IdeContext): Map<String, IdeHandler> {
  val index = context.project.service<ProjectIndex>()
  reportChanges(context, index)
  return mapOf(MessageType.READ_INDEX_STATE to { index.current().toJson() })
}

/** What the plugin's indexes answer: where a key occurs, and which keys there are. Each waits for an index up to its limit. */
internal fun indexQueryHandlers(context: IdeContext): Map<String, IdeHandler> {
  val reader = IndexReader(context.project)
  return mapOf(
    MessageType.QUERY_INDEX to { data ->
      val key = data.member(Field.KEY).stringOrNull()
      val found = reader.occurrences(data.requireString(Field.NAME), key, limitOf(data))
      answerOf(Field.OCCURRENCES, found?.map(::payloadOf))
    },
    MessageType.ALL_INDEX_KEYS to { data ->
      val found = reader.keys(data.requireString(Field.NAME), limitOf(data))
      answerOf(Field.KEYS, found?.map { it.toJson() })
    }
  )
}
