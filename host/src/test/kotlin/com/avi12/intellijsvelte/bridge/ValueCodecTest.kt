package com.avi12.intellijsvelte.bridge

import com.avi12.intellijsvelte.bridge.values.HandleTable
import com.avi12.intellijsvelte.bridge.values.ValueDecoder
import com.avi12.intellijsvelte.bridge.values.ValueEncoder
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonBoolean
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import org.junit.jupiter.api.Assertions.assertArrayEquals
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import java.util.concurrent.TimeUnit

class ValueCodecTest {
  private val handles = HandleTable()
  private val encoder = ValueEncoder(handles)

  private fun decode(
    json: JsonValue,
    type: Class<*>,
    results: List<Any?> = emptyList()
  ) = ValueDecoder(handles, results).decode(json, type)

  @Test
  fun `scalars and strings cross by value`() {
    assertEquals(JsonBoolean(true), encoder.encode(true))
    assertEquals(3.toJson(), encoder.encode(3))
    assertEquals(JsonString("x"), encoder.encode("x"))
    assertEquals(JsonNull, encoder.encode(null))
    assertEquals(JsonNull, encoder.encode(Unit))
  }

  @Test
  fun `an enum travels by name and comes back from its name`() {
    val encoded = encoder.encode(TimeUnit.SECONDS)
    assertEquals(JsonString("SECONDS"), encoded.member(Field.ENUM_TAG))
    assertEquals(TimeUnit.SECONDS, decode(encoded, TimeUnit::class.java))
    assertEquals(TimeUnit.DAYS, decode(JsonString("DAYS"), TimeUnit::class.java))
  }

  @Test
  fun `an unknown enum name lists the constants`() {
    val failure = assertThrows(BridgeFailure::class.java) { decode(JsonString("WEEKS"), TimeUnit::class.java) }
    assertEquals(true, failure.message?.contains("DAYS"))
  }

  @Test
  fun `lists, arrays and maps cross by value and an object becomes a handle`() {
    val encoded = encoder.encode(listOf(1, "a", mapOf("k" to 2)))
    assertEquals(3, (encoded as JsonArray).items.size)
    assertEquals(true, (encoded.items[2] as JsonObject).members.containsKey(Field.MAP_TAG))
    assertEquals(JsonArray(listOf(1.toJson(), 2.toJson())), encoder.encode(intArrayOf(1, 2)))
    val builder = StringBuilder("hello")
    val handle = encoder.encode(builder)
    assertSame(builder, decode(handle, CharSequence::class.java))
    assertEquals(JsonString("java.lang.StringBuilder"), handle.member(Field.CLASS))
  }

  @Test
  fun `a number narrows to the parameter type and must fit`() {
    assertEquals(5, decode(5.toJson(), Integer.TYPE))
    assertEquals(5L, decode(5.toJson(), Long::class.javaObjectType))
    assertEquals(2.5, decode(JsonNumber(2.5), java.lang.Double.TYPE))
    assertThrows(BridgeFailure::class.java) { decode(JsonNumber(2.5), Integer.TYPE) }
    assertThrows(BridgeFailure::class.java) { decode(JsonNumber(3e10), Integer.TYPE) }
  }

  @Test
  fun `null is refused for a primitive and accepted for an object`() {
    assertNull(decode(JsonNull, String::class.java))
    assertThrows(BridgeFailure::class.java) { decode(JsonNull, Integer.TYPE) }
  }

  @Test
  fun `an array parameter is built from its elements`() {
    val strings = decode(JsonArray(listOf(JsonString("a"), JsonString("b"))), Array<String>::class.java)
    assertArrayEquals(arrayOf("a", "b"), strings as Array<*>)
  }

  @Test
  fun `a ref names an earlier result and a missing one is an error`() {
    val ref = jsonObject(Field.REF_TAG to 0.toJson())
    assertEquals("first", decode(ref, String::class.java, listOf("first")))
    assertThrows(BridgeFailure::class.java) { decode(ref, String::class.java) }
  }

  @Test
  fun `a handle of the wrong type names both types`() {
    val handle = encoder.encode(StringBuilder())
    val failure = assertThrows(BridgeFailure::class.java) { decode(handle, String::class.java) }
    assertEquals(true, failure.message?.contains("java.lang.StringBuilder"))
  }

  @Test
  fun `a released handle is refused`() {
    val id = handles.put("kept")
    handles.release(listOf(id))
    assertThrows(BridgeFailure::class.java) { decode(jsonObject(Field.HANDLE_TAG to id.toJson()), String::class.java) }
  }
}
