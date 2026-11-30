package com.avi12.intellijsvelte.shims

import com.avi12.intellijsvelte.bridge.values.HandleTable
import com.avi12.intellijsvelte.bridge.values.ValueEncoder
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.wire.Field

/**
 * The arguments of an extension call as the wire carries them: the bridge's encoding (values by value, everything
 * else a handle), with the few facts of a handle that [Projections] lists added so the app can read them.
 *
 * This is the one place the extension shims marshal values; it reuses the bridge's encoder and keeps its own handle
 * table, so when the bridge exposes its session table, passing that table in is the whole reconciliation.
 */
internal class ExtensionMarshal(
  handles: HandleTable = HandleTable()
) {
  private val encoder = ValueEncoder(handles)

  fun encode(arguments: List<Any?>): JsonValue = JsonArray(arguments.filterNot { it is OfProject }.map(::encodeOne))

  private fun encodeOne(value: Any?): JsonValue {
    if (value is JsonValue) {
      return value
    }

    val encoded = encoder.encode(value)
    val isPlain = value == null || encoded !is JsonObject || !encoded.members.containsKey(Field.HANDLE_TAG)
    if (isPlain) {
      return encoded
    }

    return JsonObject(encoded.members + Projections.of(value))
  }
}
