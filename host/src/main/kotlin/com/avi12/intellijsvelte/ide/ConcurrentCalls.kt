package com.avi12.intellijsvelte.ide

import com.avi12.intellijsvelte.capabilities.failureOf
import com.avi12.intellijsvelte.capabilities.settle
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.Reply
import com.avi12.intellijsvelte.wire.RequestFrame
import com.avi12.intellijsvelte.wire.RequestHandler
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.job
import kotlinx.coroutines.launch
import java.util.concurrent.ConcurrentHashMap

private class RunningCall(
  val job: Job,
  val reply: Reply
)

/**
 * Answers each request in a coroutine of its own, side by side with every other. It is for calls that may wait long: in
 * the IDE queue, which runs one request at a time, one that waits holds up all that came after it. The order of the calls
 * is the app's to ask for, by awaiting one before the next. The app may give a call up by the id of its request.
 */
internal class ConcurrentCalls(
  owner: CoroutineScope
) {
  private val scope = CoroutineScope(owner.coroutineContext + SupervisorJob(owner.coroutineContext.job))

  /**
   * Every call that has not ended, by the id of its request. A call takes out only itself, so one that ends late leaves
   * alone the call of a next app, which counts from the same ids.
   */
  private val running = ConcurrentHashMap<Int, RunningCall>()

  fun route(handler: IdeHandler): RequestHandler =
    RequestHandler { request, reply -> prepare(request, reply) { handler(request.data) }.start() }

  /**
   * The call of [request], which runs [work] once it is started, and which [cancelRoute] ends before that too. It answers
   * once whatever its end: one that was done before it heard of the cancel says what it did, so the app can let go of
   * what the answer holds. When nobody hears it, [onUnheard] does.
   */
  fun prepare(
    request: RequestFrame,
    reply: Reply,
    onUnheard: () -> Unit = {},
    work: suspend () -> JsonValue
  ): Job {
    val job =
      scope.launch(start = CoroutineStart.LAZY) {
        // The answer is the last thing it does, so a cancellation caught here is over with it
        val isHeard = reply.settle(runCatching { work() })
        if (!isHeard) {
          onUnheard()
        }
      }
    val call = RunningCall(job, reply)
    running[request.id] = call
    job.invokeOnCompletion { cancelled ->
      running.remove(request.id, call)
      // A call that was cancelled before it started has not answered
      cancelled?.let { reply.fail(failureOf(it)) }
    }
    return job
  }

  /** The app gives one of its requests up. Nothing ends when it was answered meanwhile, or runs in the IDE queue. */
  fun cancelRoute(): RequestHandler =
    RequestHandler { request, reply ->
      running[request.data.requireInt(Field.REQUEST_ID)]?.job?.cancel(null)
      reply.succeed()
    }

  /** The app ended: ends what runs now and answers nobody, as the next app may use the same ids by then. */
  fun cancelRunning() =
    running.values.forEach { call ->
      call.reply.withdraw()
      call.job.cancel(null)
    }
}
