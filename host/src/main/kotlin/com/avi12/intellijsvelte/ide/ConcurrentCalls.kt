package com.avi12.intellijsvelte.ide

import com.avi12.intellijsvelte.wire.RequestHandler
import com.avi12.intellijsvelte.wire.describeFailure
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancelChildren
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.job
import kotlinx.coroutines.launch

/**
 * Answers each request in a coroutine of its own, side by side with every other. It is for calls that may wait long: in
 * the IDE queue, which runs one request at a time, one that waits holds up all that came after it. The order of the calls
 * is the app's to ask for, by awaiting one before the next.
 */
internal class ConcurrentCalls(
  owner: CoroutineScope
) {
  private val scope = CoroutineScope(owner.coroutineContext + SupervisorJob(owner.coroutineContext.job))

  fun route(handler: IdeHandler): RequestHandler =
    RequestHandler { request, reply ->
      scope.launch {
        val outcome = runCatching { handler(request.data) }
        // A cancelled call answers nobody: its app ended, and the next app may use the same request id by now
        ensureActive()
        outcome
          .onSuccess(reply::succeed)
          .onFailure { reply.fail(describeFailure(it)) }
      }
    }

  /** Ends what runs now; a request that comes later is answered as before. */
  fun cancelRunning() = scope.coroutineContext.cancelChildren(null)
}
