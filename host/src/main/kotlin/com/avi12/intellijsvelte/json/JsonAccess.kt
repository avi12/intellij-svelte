package com.avi12.intellijsvelte.json

import kotlin.math.abs

internal fun JsonValue.member(name: String): JsonValue = (this as? JsonObject)?.members?.get(name) ?: JsonNull

internal fun JsonValue.stringOrNull(): String? = (this as? JsonString)?.value

internal fun JsonValue.booleanOrNull(): Boolean? = (this as? JsonBoolean)?.isTrue

internal fun JsonValue.doubleOrNull(): Double? = (this as? JsonNumber)?.value

internal fun JsonValue.intOrNull(): Int? {
  val number = doubleOrNull() ?: return null
  val isWholeInteger = number == Math.rint(number) && abs(number) <= Int.MAX_VALUE
  return number.toInt().takeIf { isWholeInteger }
}

internal fun JsonValue.itemsOrEmpty(): List<JsonValue> = (this as? JsonArray)?.items.orEmpty()

internal fun JsonValue.stringsOrEmpty(): List<String> = itemsOrEmpty().mapNotNull { it.stringOrNull() }

internal fun JsonValue.requireString(name: String): String =
  member(name).stringOrNull() ?: throw JsonShapeException("'$name' must be a string")

internal fun JsonValue.requireInt(name: String): Int =
  member(name).intOrNull() ?: throw JsonShapeException("'$name' must be an integer")
