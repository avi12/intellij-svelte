package com.avi12.intellijsvelte.wire

import com.avi12.intellijsvelte.capabilities.failureOf
import com.avi12.intellijsvelte.capabilities.toException
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import java.util.concurrent.CompletableFuture
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

/** Answers one request, once: later calls are ignored. Each says whether its answer is the one that was sent. */
internal class Reply(
  private val id: Int,
  private val sendFrame: (Frame) -> Unit
) {
  private val isAnswered = AtomicBoolean()

  fun succeed(value: JsonValue = JsonNull) = answer(ResponseFrame(id, response = value))

  fun fail(failure: Failure) = answer(ResponseFrame(id, failure = failure))

  /** Whoever asked is gone: whatever comes of the request, nothing is sent, as the next one may use the same id. */
  fun withdraw() = isAnswered.set(true)

  private fun answer(frame: ResponseFrame): Boolean {
    val isFirst = isAnswered.compareAndSet(false, true)
    if (isFirst) {
      sendFrame(frame)
    }
    return isFirst
  }
}

internal fun interface RequestHandler {
  fun handle(
    request: RequestFrame,
    reply: Reply
  )
}

internal fun describeFailure(failure: Throwable): String = failure.message ?: failure.javaClass.simpleName

/**
 * Numbers this end's requests and hands the other end's to [handler]. Requests sent before [open] wait in order
 * until the handshake is done; answers are never held back.
 */
internal class Messenger(
  private val sendLine: (String) -> Unit,
  @Volatile private var handler: RequestHandler,
  private val log: (String) -> Unit,
  firstId: Int = 0
) {
  private val nextId = AtomicInteger(firstId)
  private val answers = ConcurrentHashMap<Int, CompletableFuture<JsonValue>>()
  private val waiting = mutableListOf<String>()
  private var isOpen = false

  /** Hands every request from here on to [next]; one that is being answered is answered by whoever took it. */
  fun handleWith(next: RequestHandler) {
    handler = next
  }

  fun send(
    type: String,
    data: JsonValue
  ) = post(nextId.getAndIncrement(), type, data)

  /**
   * Sends a request whose answer the caller wants: the future completes with it, or fails with the reason the app
   * gave. A caller that stops waiting (a timeout, a cancel) completes the future itself, and a late answer is dropped.
   */
  fun request(
    type: String,
    data: JsonValue
  ): CompletableFuture<JsonValue> {
    val id = nextId.getAndIncrement()
    val answer = CompletableFuture<JsonValue>()
    answers[id] = answer
    answer.whenComplete { _, _ -> answers.remove(id) }
    post(id, type, data)
    return answer
  }

  private fun post(
    id: Int,
    type: String,
    data: JsonValue
  ) {
    val timestamp = System.currentTimeMillis().toDouble()
    val line = FrameCodec.encode(RequestFrame(id, type, data, timestamp))
    synchronized(waiting) {
      if (isOpen) {
        sendLine(line)
      } else {
        waiting += line
      }
    }
  }

  /** The other end is gone: what waits for its answer fails, and what is sent next waits for the one after it. */
  fun close() {
    synchronized(waiting) {
      isOpen = false
      waiting.clear()
    }
    answers.values.toList().forEach { it.completeExceptionally(IllegalStateException("The app's process ended")) }
  }

  fun open(sendFirst: () -> Unit) {
    synchronized(waiting) {
      isOpen = true
      sendFirst()
      waiting.forEach(sendLine)
      waiting.clear()
    }
  }

  fun receive(line: String) {
    val frame =
      runCatching { FrameCodec.decode(line) }.getOrElse {
        log("Dropped a line that is not a frame (${describeFailure(it)}): $line")
        return
      }
    when (frame) {
      is ResponseFrame -> settle(frame)
      is RequestFrame -> dispatch(frame)
    }
  }

  private fun settle(response: ResponseFrame) {
    val answer = answers.remove(response.id)
    val failure = response.failure
    when {
      answer == null -> failure?.let { log("Request ${response.id} was answered with an error: ${it.reason}") }
      failure == null -> answer.complete(response.response)
      else -> answer.completeExceptionally(failure.toException())
    }
  }

  private fun dispatch(request: RequestFrame) {
    val reply = Reply(request.id) { sendLine(FrameCodec.encode(it)) }
    runCatching { handler.handle(request, reply) }.onFailure { reply.fail(failureOf(it)) }
  }
}
