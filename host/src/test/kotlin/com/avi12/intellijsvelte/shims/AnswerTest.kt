package com.avi12.intellijsvelte.shims

import com.avi12.intellijsvelte.bridge.values.HandleTable
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.wire.Field
import org.junit.jupiter.api.Assertions.assertArrayEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Test

class AnswerTest {
  private val handles = HandleTable()
  private val made = StringBuilder("made")

  private fun handleOf(value: Any) = jsonObject(Field.HANDLE_TAG to JsonNumber(handles.put(value).toDouble()))

  @Test
  fun `an object answered by handle is still there after the app lets go of it`() {
    val json = handleOf(made)
    val answer = Answer(json, handles.keeping(json))
    handles.clear()
    assertSame(made, ValueKind.jvm<CharSequence>().resolve(answer))
  }

  @Test
  fun `arrays of objects are built, and no answer is nothing`() {
    val json = JsonArray(listOf(handleOf(made)))
    val array = ValueKind.jvm<Array<StringBuilder>>().resolve(Answer(json, handles.keeping(json)))
    assertArrayEquals(arrayOf(made), array)
    assertNull(ValueKind.jvm<StringBuilder>().resolve(Answer(JsonNull, handles)))
  }

  @Test
  fun `a collection the method fills crosses by handle`() {
    val result = mutableListOf<String>()
    val encoded = ExtensionMarshal(handles).encode(listOf(ByHandle(result))) as JsonArray
    assertSame(result, ValueKind.jvm<MutableList<*>>().resolve(Answer(encoded.items.single(), handles)))
  }
}
