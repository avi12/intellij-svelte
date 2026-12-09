package com.avi12.intellijsvelte.bridge.session

import com.avi12.intellijsvelte.bridge.call.NestedThread
import com.avi12.intellijsvelte.bridge.call.ThreadChoice
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.util.concurrent.CompletableFuture
import kotlin.concurrent.thread

private const val LONG_MS = 5000L

class InvocationsTest {
  private val invocations = Invocations()

  private class Recorded(
    private val action: () -> Unit = {}
  ) : NestedCall {
    var ranOn: Thread? = null
    var isDispatched = false

    override fun runHere() {
      ranOn = Thread.currentThread()
      action()
    }

    override fun runElsewhere() {
      isDispatched = true
    }
  }

  @Test
  fun `a call made while the platform waits runs on the waiting thread, before the answer is read`() {
    val invocation = invocations.open()
    val answer = CompletableFuture<String>()
    val call = Recorded { answer.complete("done") }
    val app = thread { assertTrue(invocations.offer(invocation.id, call)) }
    assertEquals("done", invocation.await(answer, LONG_MS) {})
    app.join()
    assertSame(Thread.currentThread(), call.ranOn)
  }

  @Test
  fun `once answered, a call is no longer taken, and one queued before the answer still runs here`() {
    val invocation = invocations.open()
    val call = Recorded()
    assertTrue(invocations.offer(invocation.id, call))
    assertEquals("done", invocation.await(CompletableFuture.completedFuture("done"), LONG_MS) {})
    assertFalse(invocations.offer(invocation.id, Recorded()))
  }

  @Test
  fun `a wait that is cancelled hands what is queued to the usual threads`() {
    val invocation = invocations.open()
    val call = Recorded()
    invocations.offer(invocation.id, call)
    runCatching { invocation.await(CompletableFuture<String>(), LONG_MS) { error("cancelled") } }
    assertTrue(call.isDispatched)
    assertFalse(invocations.offer(invocation.id, Recorded()))
  }

  @Test
  fun `no answer in time is nothing`() {
    assertNull(invocations.open().await(CompletableFuture<String>(), 1) {})
  }

  @Test
  fun `a thread only the UI has is refused or sent away from a waiting background thread`() {
    val write = ThreadChoice.WRITE_COMMAND
    assertEquals(NestedThread.HERE, NestedThread.of(ThreadChoice.BACKGROUND, false, true))
    assertEquals(NestedThread.HERE, NestedThread.of(write, true, true))
    assertEquals(NestedThread.REFUSED, NestedThread.of(write, false, true))
    assertEquals(NestedThread.ELSEWHERE, NestedThread.of(write, false, false))
    assertEquals(NestedThread.ELSEWHERE, NestedThread.of(ThreadChoice.EDT, false, true))
  }
}
