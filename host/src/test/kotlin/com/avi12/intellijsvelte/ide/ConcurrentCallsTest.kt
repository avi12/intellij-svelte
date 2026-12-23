package com.avi12.intellijsvelte.ide

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Failure
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.Reply
import com.avi12.intellijsvelte.wire.RequestFrame
import com.avi12.intellijsvelte.wire.RequestHandler
import com.avi12.intellijsvelte.wire.ResponseFrame
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.withContext
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.util.concurrent.ConcurrentLinkedQueue
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import kotlin.concurrent.thread

private const val THREADS = 4
private const val CALLS_EACH = 1000
private const val PATIENCE_SECONDS = 20L

/** The ids of the messages that give a call up, clear of those of the calls. */
private const val FIRST_CANCEL_ID = 1_000_000

class ConcurrentCallsTest {
  private val life = Job()
  private val calls = ConcurrentCalls(scopeOn())
  private val answers = ConcurrentLinkedQueue<ResponseFrame>()

  private fun scopeOnManyThreads(dispatcher: CoroutineDispatcher = Dispatchers.Default) = scopeOn(dispatcher)

  private fun scopeOn(dispatcher: CoroutineDispatcher = Dispatchers.Unconfined) = CoroutineScope(life + dispatcher)

  private fun replyTo(id: Int) = Reply(id) { answers += it as ResponseFrame }

  private fun RequestHandler.ask(
    id: Int,
    data: JsonValue = JsonNull
  ) = handle(RequestFrame(id, "ask", data, 0.0), replyTo(id))

  private fun ConcurrentCalls.giveUp(requestId: Int) =
    cancelRoute().ask(FIRST_CANCEL_ID + requestId, jsonObject(Field.REQUEST_ID to requestId.toJson()))

  private fun answersTo(id: Int) = answers.filter { it.id == id }

  @Test
  fun `a call that waits holds up no other`() {
    val isIndexed = CompletableDeferred<Unit>()
    calls
      .route {
        isIndexed.await()
        "late".toJson()
      }.ask(id = 1)
    calls.route { "at once".toJson() }.ask(id = 2)
    val first = ResponseFrame(2, response = "at once".toJson())
    assertEquals(listOf(first), answers.toList())
    isIndexed.complete(Unit)
    assertEquals(listOf(first, ResponseFrame(1, response = "late".toJson())), answers.toList())
  }

  @Test
  fun `a call that fails says why`() {
    calls.route { error("This plugin has no index named notes") }.ask(id = 1)
    val failure = Failure("This plugin has no index named notes")
    assertEquals(listOf(ResponseFrame(1, failure = failure)), answers.toList())
  }

  @Test
  fun `the app gives up one call, which ends its work and no other`() {
    val isIndexed = CompletableDeferred<Unit>()
    val ended = mutableListOf<Int>()
    listOf(1, 2).forEach { id ->
      calls
        .route {
          try {
            isIndexed.await()
          } finally {
            ended += id
          }
          JsonNull
        }.ask(id)
    }
    calls.giveUp(requestId = 1)
    assertEquals(listOf(1), ended)
    assertNotNull(answersTo(1).single().failure)
    isIndexed.complete(Unit)
    assertEquals(listOf(ResponseFrame(2)), answersTo(2))
  }

  @Test
  fun `giving up a call that has answered, or never was, changes nothing`() {
    calls.route { "found".toJson() }.ask(id = 1)
    calls.giveUp(requestId = 1)
    calls.giveUp(requestId = 9)
    assertEquals(listOf(ResponseFrame(1, response = "found".toJson())), answersTo(1))
    assertEquals(emptyList<ResponseFrame>(), answersTo(9))
  }

  @Test
  fun `a call that is given up before it starts never runs, and is answered`() {
    var hasRun = false
    val call =
      calls.prepare(RequestFrame(1, "ask"), replyTo(1)) {
        hasRun = true
        JsonNull
      }
    calls.giveUp(requestId = 1)
    assertFalse(call.start())
    assertFalse(hasRun)
    assertNotNull(answersTo(1).single().failure)
  }

  @Test
  fun `an app that ended is not answered, and the next app's calls are its own`() {
    val isOver = CompletableDeferred<Unit>()
    var hasLetGo = false
    calls
      .prepare(RequestFrame(1, "ask"), replyTo(1), onUnheard = { hasLetGo = true }) {
        withContext(NonCancellable) { isOver.await() }
        "to the app that ended".toJson()
      }.start()
    calls.cancelRunning()
    // The next app counts from the same ids, and the last of the old calls ends only now
    calls.route { awaitCancellation() }.ask(id = 1)
    isOver.complete(Unit)
    assertTrue(hasLetGo)
    assertEquals(emptyList<ResponseFrame>(), answersTo(1))
    calls.giveUp(requestId = 1)
    assertNotNull(answersTo(1).single().failure)
  }

  @Test
  fun `calls started and given up from many threads each answer once`() {
    val concurrent = ConcurrentCalls(scopeOnManyThreads())
    val nextId = AtomicInteger()
    // Each call and each message that gives one up is a request with one answer
    val isAnswered = CountDownLatch(THREADS * CALLS_EACH * 2)
    val counted = ConcurrentLinkedQueue<Int>()

    fun RequestHandler.askCounted(
      id: Int,
      data: JsonValue = JsonNull
    ) = handle(
      RequestFrame(id, "ask", data),
      Reply(id) {
        counted += id
        isAnswered.countDown()
      }
    )
    val threads =
      List(THREADS) {
        thread {
          repeat(CALLS_EACH) {
            val id = nextId.incrementAndGet()
            val isEndless = id % 2 == 0
            concurrent
              .route {
                if (isEndless) {
                  awaitCancellation()
                }
                JsonNull
              }.askCounted(id)
            concurrent.cancelRoute().askCounted(FIRST_CANCEL_ID + id, jsonObject(Field.REQUEST_ID to id.toJson()))
          }
        }
      }
    threads.forEach(Thread::join)
    assertTrue(isAnswered.await(PATIENCE_SECONDS, TimeUnit.SECONDS))
    assertEquals(counted.size, counted.toSet().size)
  }
}
