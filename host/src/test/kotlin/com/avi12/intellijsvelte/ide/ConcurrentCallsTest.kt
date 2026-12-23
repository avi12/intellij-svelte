package com.avi12.intellijsvelte.ide

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Frame
import com.avi12.intellijsvelte.wire.Reply
import com.avi12.intellijsvelte.wire.RequestFrame
import com.avi12.intellijsvelte.wire.RequestHandler
import com.avi12.intellijsvelte.wire.ResponseFrame
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.awaitCancellation
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class ConcurrentCallsTest {
  private val life = Job()
  private val calls = ConcurrentCalls(scopeOn())
  private val answers = mutableListOf<Frame>()

  private fun scopeOn(dispatcher: CoroutineDispatcher = Dispatchers.Unconfined) = CoroutineScope(life + dispatcher)

  private fun RequestHandler.ask(id: Int) = handle(RequestFrame(id, "ask", JsonNull, 0.0), Reply(id) { answers += it })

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
    assertEquals(listOf<Frame>(first), answers)
    isIndexed.complete(Unit)
    assertEquals(listOf<Frame>(first, ResponseFrame(1, response = "late".toJson())), answers)
  }

  @Test
  fun `a call that fails says why`() {
    calls.route { error("This plugin has no index named notes") }.ask(id = 1)
    assertEquals(listOf<Frame>(ResponseFrame(1, error = "This plugin has no index named notes")), answers)
  }

  @Test
  fun `a cancelled call answers nobody, and the next app's calls are answered`() {
    calls.route { awaitCancellation() }.ask(id = 1)
    calls.cancelRunning()
    assertEquals(emptyList<Frame>(), answers)
    calls.route { JsonNull }.ask(id = 1)
    assertEquals(listOf<Frame>(ResponseFrame(1, response = JsonNull)), answers)
  }
}
