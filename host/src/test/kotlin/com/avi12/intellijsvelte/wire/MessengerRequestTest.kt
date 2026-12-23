package com.avi12.intellijsvelte.wire

import com.avi12.intellijsvelte.capabilities.failureOf
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.toJson
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.util.concurrent.ExecutionException

class MessengerRequestTest {
  private val sent = mutableListOf<Frame>()
  private val logged = mutableListOf<String>()
  private val messenger =
    Messenger({ line -> sent += FrameCodec.decode(line) }, { _, reply -> reply.succeed() }, logged::add).also {
      it.open {}
    }

  private fun idOf(index: Int) = sent.filterIsInstance<RequestFrame>()[index].id

  @Test
  fun `a request completes with the answer that carries its id`() {
    val first = messenger.request("hover", JsonNull)
    val second = messenger.request("hover", JsonNull)
    messenger.receive("""{"id":${idOf(1)},"response":2}""")
    assertEquals(false, first.isDone)
    assertEquals(2.toJson(), second.get())
    messenger.receive("""{"id":${idOf(0)},"response":1}""")
    assertEquals(1.toJson(), first.get())
  }

  @Test
  fun `an error answer fails the request with the reason and is not logged`() {
    val answer = messenger.request("diagnose", JsonNull)
    messenger.receive("""{"id":${idOf(0)},"error":"no provider"}""")
    val failure = assertThrows(ExecutionException::class.java) { answer.get() }
    assertEquals("no provider", failure.cause?.message)
    assertTrue(logged.isEmpty())
  }

  @Test
  fun `an error answer that names a capability fails the request naming it`() {
    val answer = messenger.request("diagnose", JsonNull)
    messenger.receive("""{"id":${idOf(0)},"error":"no index now","missing":"index"}""")
    val failure = assertThrows(ExecutionException::class.java) { answer.get() }
    assertEquals(Failure("no index now", Capability.INDEX), failureOf(checkNotNull(failure.cause)))
  }

  @Test
  fun `an answer nobody waits for any more is dropped`() {
    val answer = messenger.request("complete", JsonNull)
    answer.cancel(false)
    messenger.receive("""{"id":${idOf(0)},"response":1}""")
    assertTrue(answer.isCancelled)
    assertTrue(logged.isEmpty())
  }
}
