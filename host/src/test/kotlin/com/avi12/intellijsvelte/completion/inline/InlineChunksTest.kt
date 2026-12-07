package com.avi12.intellijsvelte.completion.inline

import com.avi12.intellijsvelte.json.JsonBoolean
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.util.concurrent.CompletableFuture

class InlineChunksTest {
  private val asked = mutableListOf<String>()

  private fun chunk(
    text: String?,
    isDone: Boolean
  ): JsonValue = JsonObject(mapOf(Field.TEXT to (text?.toJson() ?: JsonNull), Field.IS_DONE to JsonBoolean(isDone)))

  private fun answering(vararg answers: JsonValue): AskApp {
    val remaining = ArrayDeque(answers.toList())
    return { type, _ ->
      asked += type
      CompletableFuture.completedFuture(remaining.removeFirstOrNull() ?: JsonNull)
    }
  }

  @Test
  fun `pieces are asked for one at a time until the last`() =
    runBlocking {
      val ask = answering(chunk("al", false), chunk("pha", false), chunk(null, true))
      assertEquals(listOf("al", "pha"), inlineChunks("1", JsonNull, ask).toList())
      val next = MessageType.NEXT_INLINE_COMPLETION
      assertEquals(listOf(MessageType.INLINE_COMPLETE, next, next), asked)
    }

  @Test
  fun `a cancelled wait cancels the suggestion in the app`() =
    runBlocking {
      val pending = CompletableFuture<JsonValue>()
      val job =
        launch(start = CoroutineStart.UNDISPATCHED) {
          inlineChunks("1", JsonNull) { type, _ ->
            asked += type
            pending
          }.toList()
        }
      job.cancel()
      job.join()
      assertEquals(listOf(MessageType.INLINE_COMPLETE, MessageType.CANCEL_INLINE_COMPLETION), asked)
    }

  @Test
  fun `a collector that stops early cancels the rest`() =
    runBlocking {
      inlineChunks("1", JsonNull, answering(chunk("a", false))).first()
      assertEquals(listOf(MessageType.INLINE_COMPLETE, MessageType.CANCEL_INLINE_COMPLETION), asked)
    }

  @Test
  fun `a failed question ends the text`() =
    runBlocking {
      val failed = CompletableFuture.failedFuture<JsonValue>(IllegalStateException("gone"))
      assertEquals(emptyList<String>(), inlineChunks("1", JsonNull) { _, _ -> failed }.toList())
    }

  @Test
  fun `the first provider with text wins and the ones after it are not asked`() =
    runBlocking {
      val providers =
        listOf(
          inlineChunks("1", JsonNull, answering(chunk(null, true))),
          inlineChunks("2", JsonNull, answering(chunk("two", true))),
          inlineChunks("3", JsonNull, answering(chunk("three", true)))
        )
      assertEquals(listOf("two"), firstWithText(providers).toList())
      assertEquals(2, asked.size)
    }
}
