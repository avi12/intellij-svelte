package com.avi12.intellijsvelte.json

internal fun jsonObject(vararg members: Pair<String, JsonValue>): JsonObject = JsonObject(linkedMapOf(*members))

internal fun String?.toJson(): JsonValue = this?.let(::JsonString) ?: JsonNull

internal fun Int.toJson(): JsonValue = JsonNumber(toDouble())

internal fun Boolean.toJson(): JsonValue = JsonBoolean(this)
