package com.avi12.intellijsvelte.bridge.callbacks

import com.avi12.intellijsvelte.bridge.resolve.ApiPolicy
import com.avi12.intellijsvelte.bridge.values.HandleTable
import com.avi12.intellijsvelte.bridge.values.ValueEncoder
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Test
import java.util.function.Predicate

class CallbacksTest {
  private val handles = HandleTable()
  private val asked = mutableListOf<Map<String, JsonValue>>()
  private val callbacks =
    Callbacks({ Class.forName(it) }, ApiPolicy(false), ValueEncoder(handles)) { data ->
      asked += data
      CallbackAnswer(jsonObject(Field.VALUE to true.toJson()), handles)
    }

  private val wire =
    jsonObject(Field.CALLBACK_TAG to 7.toJson(), Field.CLASS to Predicate::class.java.name.toJson()) as JsonObject

  private fun predicate(): Predicate<*> = callbacks.implement(wire, Predicate::class.java) as Predicate<*>

  private fun Predicate<*>.testText(): Boolean =
    Predicate::class.java.getMethod("test", Any::class.java).invoke(this, "a") as Boolean

  @Test
  fun `the IDE's call waits for the app's answer, and one id is one object`() {
    val predicate = predicate()

    assertEquals(true, predicate.testText())
    assertEquals(1, asked.size)
    assertSame(predicate, callbacks.implement(wire, Any::class.java))
  }

  @Test
  fun `a default method keeps its body`() {
    val predicate = predicate()

    assertEquals(false, predicate.negate().testText())
  }
}
