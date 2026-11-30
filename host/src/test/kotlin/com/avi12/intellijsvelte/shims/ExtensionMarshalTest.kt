package com.avi12.intellijsvelte.shims

import com.avi12.intellijsvelte.bridge.values.HandleTable
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Test

class ExtensionMarshalTest {
  private val handles = HandleTable()
  private val marshal = ExtensionMarshal(handles)

  private fun encoded(vararg arguments: Any?) = marshal.encode(arguments.toList()) as JsonArray

  @Test
  fun `plain values cross by value in the order they were given`() {
    val result = encoded("a", 2, null, true)
    assertEquals(listOf(JsonString("a"), JsonNumber(2.0), JsonNull, true.toJson()), result.items)
  }

  @Test
  fun `an object is a handle that the table gives back, and a second object gets another handle`() {
    val first = Any()
    val second = Any()
    val (firstHandle, secondHandle) = encoded(first, second).items.map { it as JsonObject }
    val firstId = (firstHandle.members.getValue(Field.HANDLE_TAG) as JsonNumber).value.toInt()
    val secondId = (secondHandle.members.getValue(Field.HANDLE_TAG) as JsonNumber).value.toInt()
    assertNotEquals(firstId, secondId)
    assertSame(first, handles.get(firstId))
    assertEquals(first.javaClass.name.toJson(), firstHandle.members.getValue(Field.CLASS))
  }

  @Test
  fun `an object no projection knows carries nothing beyond its handle and class`() {
    val handle = encoded(Any()).items.single() as JsonObject
    assertEquals(setOf(Field.HANDLE_TAG, Field.CLASS), handle.members.keys)
  }

  @Test
  fun `a value that is already json passes through untouched`() {
    val json = JsonObject(mapOf("k" to 1.toJson()))
    assertSame(json, encoded(json).items.single())
  }
}
