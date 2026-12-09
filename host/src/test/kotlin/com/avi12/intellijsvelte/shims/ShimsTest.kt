package com.avi12.intellijsvelte.shims

import com.avi12.intellijsvelte.bridge.values.HandleTable
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonBoolean
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import org.junit.jupiter.api.Assertions.assertArrayEquals
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import java.util.concurrent.CancellationException
import java.util.concurrent.CompletableFuture

private enum class Level { LOW, HIGH }

class ShimsTest {
  private fun answerOf(text: String) = Answer(JsonString(text), HandleTable())

  @Test
  fun `a kind reads the answer it is for and nothing else`() {
    assertEquals(true, ValueKind.BOOLEAN.read(JsonBoolean(true)))
    assertNull(ValueKind.BOOLEAN.read(JsonString("true")))
    assertEquals(7, ValueKind.INT.read(JsonNumber(7.0)))
    assertEquals(7L, ValueKind.LONG.read(JsonNumber(7.0)))
    assertEquals("a", ValueKind.TEXT.read(JsonString("a")))
    assertNull(ValueKind.TEXT.read(JsonNull))
    assertEquals(Unit, ValueKind.UNIT.read(JsonNull))
  }

  @Test
  fun `a list is read whole or not at all, and a text array is its strings`() {
    val kind = ValueKind.listOf(ValueKind.INT)
    assertEquals(listOf(1, 2), kind.read(JsonArray(listOf(JsonNumber(1.0), JsonNumber(2.0)))))
    assertNull(kind.read(JsonArray(listOf(JsonNumber(1.0), JsonString("two")))))
    assertArrayEquals(arrayOf("a", "b"), ValueKind.TEXT_ARRAY.read(JsonArray(listOf(JsonString("a"), JsonString("b")))))
  }

  @Test
  fun `an enum is read by its name, plain or tagged, and an unknown name is no answer`() {
    val kind = ValueKind.enumOf(Level::valueOf)
    assertEquals(Level.HIGH, kind.read(JsonString("HIGH")))
    assertEquals(Level.LOW, kind.read(jsonObject(Field.ENUM_TAG to "LOW".toJson())))
    assertNull(kind.read(JsonString("MEDIUM")))
  }

  @Test
  fun `a failing extension is logged once, however often it fails, and a cancellation never`() {
    val lines = mutableListOf<String>()
    val failures = ExtensionFailures(lines::add)
    failures.report("clock", "getText", IllegalStateException("boom"))
    failures.report("clock", "getTooltip", IllegalStateException("boom"))
    failures.report("other", "run", IllegalStateException("bang"))
    failures.report("third", "run", CancellationException())
    assertEquals(2, lines.size)
    assertEquals(true, lines[0].contains("clock") && lines[0].contains("getText") && lines[0].contains("boom"))
  }

  @Test
  fun `a cached answer is asked again at most once per interval and never twice at once`() {
    var now = 0L
    val cache = CachedAnswers(minIntervalMs = 1000L, clock = { now })
    val key = AnswerKey("clock", "getText", "")
    val pending = CompletableFuture<Answer>()
    var asked = 0
    val fetch = {
      asked += 1
      pending
    }
    assertNull(cache.get(key))
    cache.refresh(key, fetch)
    cache.refresh(key, fetch)
    assertEquals(1, asked)
    pending.complete(answerOf("12:00"))
    assertEquals(JsonString("12:00"), cache.get(key)?.json)
    now += 500_000_000L
    cache.refresh(key, fetch)
    assertEquals(1, asked)
    now += 600_000_000L
    cache.refresh(key) { CompletableFuture.completedFuture(answerOf("12:01")) }
    assertEquals(JsonString("12:01"), cache.get(key)?.json)
  }

  @Test
  fun `the key of a call is the same for the same objects and differs for different ones`() {
    val project = Any()
    assertEquals(ArgumentKey.of(listOf(project, "a", 1)), ArgumentKey.of(listOf(project, "a", 1)))
    assertNotEquals(ArgumentKey.of(listOf(project)), ArgumentKey.of(listOf(Any())))
    assertEquals("null|x", ArgumentKey.of(listOf(null, "x")))
  }

  @Test
  fun `waiting policies are the three the generated classes name`() {
    assertEquals(Waiting.Cancellable(5000L), Waiting.cancellable(5000L))
    assertEquals(Waiting.EdtBounded(50L), Waiting.edtBounded(50L))
    assertEquals(Waiting.Cached, Waiting.cached())
  }
}
