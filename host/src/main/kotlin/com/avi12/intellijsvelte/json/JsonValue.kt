package com.avi12.intellijsvelte.json

internal sealed interface JsonValue

internal data object JsonNull : JsonValue

internal data class JsonBoolean(
  val isTrue: Boolean
) : JsonValue

internal data class JsonNumber(
  val value: Double
) : JsonValue

internal data class JsonString(
  val value: String
) : JsonValue

internal data class JsonArray(
  val items: List<JsonValue>
) : JsonValue

internal data class JsonObject(
  val members: Map<String, JsonValue>
) : JsonValue

internal class JsonParseException(
  message: String
) : IllegalArgumentException(message)

internal class JsonShapeException(
  message: String
) : IllegalArgumentException(message)
