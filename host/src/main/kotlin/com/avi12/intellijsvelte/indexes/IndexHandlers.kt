package com.avi12.intellijsvelte.indexes

import com.avi12.intellijsvelte.capabilities.waitLimitOf
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.indexes.reading.IndexReader
import com.avi12.intellijsvelte.indexes.reading.Occurrence
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType

private fun payloadOf(occurrence: Occurrence): JsonValue =
  jsonObject(
    Field.KEY to occurrence.key.toJson(),
    Field.PATH to occurrence.path.toJson(),
    Field.START to occurrence.start.toJson(),
    Field.END to occurrence.end.toJson()
  )

/** What the plugin's indexes answer: where a key occurs, and which keys there are. Each waits for an index up to its limit. */
internal fun indexHandlers(context: IdeContext): Map<String, IdeHandler> {
  val reader = context.state.keep { IndexReader(context.project) }
  return mapOf(
    MessageType.QUERY_INDEX to { data ->
      val key = data.member(Field.KEY).stringOrNull()
      JsonArray(reader.occurrences(data.requireString(Field.NAME), key, waitLimitOf(data)).map(::payloadOf))
    },
    MessageType.ALL_INDEX_KEYS to { data ->
      JsonArray(reader.keys(data.requireString(Field.NAME), waitLimitOf(data)).map { it.toJson() })
    }
  )
}
