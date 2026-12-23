package com.avi12.intellijsvelte.ide

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.wire.Failure
import com.avi12.intellijsvelte.wire.Frame
import com.avi12.intellijsvelte.wire.Reply
import com.avi12.intellijsvelte.wire.RequestFrame
import com.avi12.intellijsvelte.wire.ResponseFrame
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.cancel
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class IdeQueueTest {
  private val answered = mutableListOf<Frame>()

  @Test
  fun `a request the IDE cancels leaves the ones after it answered`() {
    val scope = unconfinedScope()
    val queue = IdeQueue(scope)
    ask(queue, 1) { throw CancellationException("a write action cancelled the read") }
    ask(queue, 2) { JsonNull }
    scope.cancel()

    assertEquals(
      listOf(
        ResponseFrame(1, failure = Failure("a write action cancelled the read")),
        ResponseFrame(2, response = JsonNull)
      ),
      answered
    )
  }

  private fun ask(
    queue: IdeQueue,
    id: Int,
    handler: IdeHandler
  ) = queue.route(handler).handle(RequestFrame(id, "anything"), Reply(id) { answered += it })

  private fun unconfinedScope(dispatcher: CoroutineDispatcher = Dispatchers.Unconfined) = CoroutineScope(dispatcher)
}
