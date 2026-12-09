package com.avi12.intellijsvelte.shims

import com.avi12.intellijsvelte.bridge.values.HandleTable
import com.avi12.intellijsvelte.bridge.values.ValueEncoder
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field

/** An argument that crosses by handle though its kind crosses by value: a collection the method fills. */
internal class ByHandle(
  val value: Any?
)

/**
 * The arguments of an extension call as the wire carries them: the bridge's encoding (values by value, everything
 * else a handle), with the few facts of a handle that [Projections] lists added so the app can read them.
 *
 * This is the one place the extension shims marshal values; it reuses the bridge's encoder and writes into the
 * session's handle table, so the app can call into what it receives and pass it back to the bridge.
 */
internal class ExtensionMarshal(
  handles: HandleTable
) {
  private val encoder = ValueEncoder(handles)

  /** The data of one call; [invocationId] is set when the platform waits for the answer. */
  fun payload(
    extensionId: String,
    method: String,
    arguments: List<Any?>,
    invocationId: Int? = null
  ): JsonValue {
    val call =
      mapOf(
        Field.EXTENSION_ID to extensionId.toJson(),
        Field.METHOD to method.toJson(),
        Field.ARGS to encode(arguments)
      )
    val waiting = invocationId?.let { mapOf(Field.INVOCATION_ID to it.toJson()) }.orEmpty()
    return JsonObject(call + waiting)
  }

  fun encode(arguments: List<Any?>): JsonValue = JsonArray(arguments.filterNot { it is OfProject }.map(::encodeOne))

  private fun encodeOne(value: Any?): JsonValue {
    if (value is JsonValue) {
      return value
    }

    if (value is ByHandle) {
      return value.value?.let(encoder::handle) ?: JsonNull
    }

    val encoded = encoder.encode(value)
    val isPlain = value == null || encoded !is JsonObject || !encoded.members.containsKey(Field.HANDLE_TAG)
    if (isPlain) {
      return encoded
    }

    return JsonObject(encoded.members + Projections.of(value))
  }
}
