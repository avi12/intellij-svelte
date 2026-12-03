package com.avi12.intellijsvelte.ide

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.wire.RequestHandler
import com.avi12.intellijsvelte.wire.describeFailure
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.launch

/** Answers one IDE request: takes its data, returns its answer, or throws with the reason it cannot. */
internal typealias IdeHandler = suspend (data: JsonValue) -> JsonValue

/** What an IDE handler uses to tell the app something later, outside an answer. */
internal typealias HostSender = (type: String, data: JsonValue) -> Unit

/** Runs IDE requests one at a time, in the order they arrived, off the thread that reads the wire. */
internal class IdeQueue(
  scope: CoroutineScope
) {
  private val jobs = Channel<suspend () -> Unit>(Channel.UNLIMITED)

  init {
    scope.launch {
      for (job in jobs) {
        job()
      }
    }
  }

  fun route(handler: IdeHandler): RequestHandler =
    RequestHandler { request, reply ->
      jobs.trySend {
        runCatching { handler(request.data) }
          .onSuccess(reply::succeed)
          .onFailure {
            reply.fail(describeFailure(it))
            // The IDE may cancel a handler by itself, say a read for a write: only the queue's own end stops it
            currentCoroutineContext().ensureActive()
          }
      }
    }
}
