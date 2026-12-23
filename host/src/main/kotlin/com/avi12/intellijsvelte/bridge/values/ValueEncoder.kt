package com.avi12.intellijsvelte.bridge.values

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonBoolean
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import java.lang.reflect.Array as ReflectArray

/**
 * Java to the wire: primitives, strings, enums by name, collections, maps and arrays by value (their elements the
 * same way), everything else as a handle the app can call into.
 */
internal class ValueEncoder(
  private val handles: HandleKeeper
) {
  fun encode(
    value: Any?,
    depth: Int = 0
  ): JsonValue =
    when {
      value == null || value is Unit -> JsonNull
      value is Boolean -> JsonBoolean(value)
      value is Number -> JsonNumber(value.toDouble())
      value is String -> JsonString(value)
      value is Char -> JsonString(value.toString())
      value is Enum<*> -> encodeEnum(value)
      depth > MAX_DEPTH -> handle(value)
      value is Map<*, *> -> encodeMap(value, depth)
      value is Collection<*> -> JsonArray(value.map { encode(it, depth + 1) })
      value.javaClass.isArray -> encodeArray(value, depth)
      else -> handle(value)
    }

  private fun encodeEnum(value: Enum<*>): JsonValue {
    val enumClass =
      when {
        value.javaClass.isEnum -> value.javaClass
        else -> value.javaClass.superclass
      }
    return jsonObject(Field.ENUM_TAG to value.name.toJson(), Field.CLASS to enumClass.name.toJson())
  }

  private fun encodeArray(
    array: Any,
    depth: Int
  ): JsonValue = JsonArray(List(ReflectArray.getLength(array)) { encode(ReflectArray.get(array, it), depth + 1) })

  private fun encodeMap(
    map: Map<*, *>,
    depth: Int
  ): JsonValue {
    val entries = map.entries.map { JsonArray(listOf(encode(it.key, depth + 1), encode(it.value, depth + 1))) }
    return jsonObject(Field.MAP_TAG to JsonArray(entries))
  }

  /** [value] by handle whatever its kind, for a collection the app must fill. */
  fun handle(value: Any): JsonValue =
    jsonObject(Field.HANDLE_TAG to handles.put(value).toJson(), Field.CLASS to value.javaClass.name.toJson())

  private companion object {
    const val MAX_DEPTH = 8
  }
}
