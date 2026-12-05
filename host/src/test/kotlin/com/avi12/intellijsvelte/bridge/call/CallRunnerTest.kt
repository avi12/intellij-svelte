package com.avi12.intellijsvelte.bridge.call

import com.avi12.intellijsvelte.bridge.BridgeFailure
import com.avi12.intellijsvelte.bridge.resolve.ApiPolicy
import com.avi12.intellijsvelte.bridge.resolve.MemberResolver
import com.avi12.intellijsvelte.bridge.values.HandleTable
import com.avi12.intellijsvelte.bridge.values.ValueEncoder
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import kotlinx.coroutines.runBlocking
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

private class RecordingThreads : ThreadRunner {
  val hops = mutableListOf<ThreadChoice>()

  override suspend fun <Result> run(
    thread: ThreadChoice,
    block: () -> Result
  ): Result {
    hops += thread
    return block()
  }
}

class CallRunnerTest {
  private val handles = HandleTable()
  private val threads = RecordingThreads()
  private val resolver = MemberResolver { CallRunnerTest::class.java.classLoader }
  private val engine = CallEngine(handles, resolver, ApiPolicy(isInternalAllowed = false) { null }) { null }
  private val runner = CallRunner(engine, ValueEncoder(handles), threads)

  private fun call(
    kind: String,
    vararg members: Pair<String, JsonValue>
  ): JsonValue = jsonObject(Field.KIND to JsonString(kind), *members)

  private fun run(vararg calls: JsonValue): List<JsonValue> = runBlocking { runner.run(calls.map(CallSpec::parse)) }

  private fun ref(index: Int) = jsonObject(Field.REF_TAG to index.toJson())

  @Test
  fun `a constructor, a method and a static call chain in one batch by reference`() {
    val answers =
      run(
        call(
          "new",
          Field.CLASS to JsonString("java.lang.StringBuilder"),
          Field.ARGS to JsonArray(listOf(JsonString("ab")))
        ),
        call(
          "method",
          Field.TARGET to ref(0),
          Field.MEMBER to JsonString("append"),
          Field.ARGS to JsonArray(listOf(JsonString("cd"))),
          Field.IS_KEPT to
            com.avi12.intellijsvelte.json
              .JsonBoolean(false)
        ),
        call("method", Field.TARGET to ref(0), Field.MEMBER to JsonString("toString")),
        call(
          "static",
          Field.CLASS to JsonString("java.lang.Math"),
          Field.MEMBER to JsonString("max"),
          Field.ARGS to JsonArray(listOf(3.toJson(), 7.toJson())),
          Field.DESCRIPTOR to JsonString("(II)I")
        )
      )
    assertEquals(JsonString("java.lang.StringBuilder"), answers[0].member(Field.CLASS))
    assertEquals(JsonNull, answers[1])
    assertEquals(JsonString("abcd"), answers[2])
    assertEquals(7.toJson(), answers[3])
    assertEquals(1, threads.hops.size)
  }

  @Test
  fun `a thread directive splits the batch into hops`() {
    run(
      call(
        "static",
        Field.CLASS to JsonString("java.lang.Math"),
        Field.MEMBER to JsonString("abs"),
        Field.ARGS to JsonArray(listOf(1.toJson())),
        Field.DESCRIPTOR to JsonString("(I)I")
      ),
      call(
        "static",
        Field.CLASS to JsonString("java.lang.Math"),
        Field.MEMBER to JsonString("abs"),
        Field.ARGS to JsonArray(listOf(1.toJson())),
        Field.DESCRIPTOR to JsonString("(I)I"),
        Field.THREAD to JsonString("edt")
      )
    )
    assertEquals(listOf(ThreadChoice.BACKGROUND, ThreadChoice.EDT), threads.hops)
  }

  @Test
  fun `an overload that arity cannot tell apart is an error that lists the descriptors`() {
    val failure =
      assertThrows(BridgeFailure::class.java) {
        run(
          call(
            "static",
            Field.CLASS to JsonString("java.lang.Math"),
            Field.MEMBER to JsonString("abs"),
            Field.ARGS to JsonArray(listOf(1.toJson()))
          )
        )
      }
    assertTrue(failure.message.orEmpty().contains("(I)I"), failure.message)
  }

  @Test
  fun `a java exception reaches the app with its class, message and member`() {
    val failure =
      assertThrows(BridgeFailure::class.java) {
        run(
          call(
            "static",
            Field.CLASS to JsonString("java.lang.Integer"),
            Field.MEMBER to JsonString("parseInt"),
            Field.ARGS to JsonArray(listOf(JsonString("x"))),
            Field.DESCRIPTOR to JsonString("(Ljava/lang/String;)I")
          )
        )
      }
    val text = failure.message.orEmpty()
    assertTrue(text.contains("java.lang.NumberFormatException"), text)
    assertTrue(text.contains("java.lang.Integer#parseInt"), text)
  }

  @Test
  fun `a failing call in a batch says which one`() {
    val failure =
      assertThrows(BridgeFailure::class.java) {
        run(
          call(
            "static",
            Field.CLASS to JsonString("java.lang.Math"),
            Field.MEMBER to JsonString("nope")
          ),
          call(
            "root",
            Field.MEMBER to JsonString("project")
          )
        )
      }
    assertTrue(failure.message.orEmpty().startsWith("call 1 of 2"), failure.message)
  }

  @Test
  fun `an abstract class cannot be constructed`() {
    val failure =
      assertThrows(BridgeFailure::class.java) {
        run(
          call(
            "new",
            Field.CLASS to JsonString("java.util.AbstractList")
          )
        )
      }
    assertTrue(failure.message.orEmpty().contains("abstract"), failure.message)
  }

  @Test
  fun `a public method of a non-public implementation is reached through its public interface`() {
    val answers =
      run(
        call(
          "static",
          Field.CLASS to JsonString("java.util.Collections"),
          Field.MEMBER to JsonString("unmodifiableList"),
          Field.ARGS to JsonArray(listOf(JsonArray(listOf(1.toJson(), 2.toJson()))))
        ),
        call("method", Field.TARGET to ref(0), Field.MEMBER to JsonString("size"))
      )
    assertEquals(2.toJson(), answers[1])
  }

  @Test
  fun `static fields are read`() {
    val answers =
      run(
        call(
          "getField",
          Field.CLASS to JsonString("java.lang.Integer"),
          Field.MEMBER to JsonString("MAX_VALUE")
        )
      )
    assertEquals(Int.MAX_VALUE.toJson(), answers[0])
  }
}
