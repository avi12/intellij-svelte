package com.avi12.intellijsvelte.bridge.session

import java.util.concurrent.CompletableFuture
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

/** A bridge call the app made while the IDE waits for its answer. */
internal interface NestedCall {
  /** Runs on the thread that waits. */
  fun runHere()

  /** Runs as any other bridge call, because nothing waits any more. */
  fun runElsewhere()
}

/** The calls of the platform that wait for the app right now, by the id the app's bridge calls carry. */
internal class Invocations {
  private val nextId = AtomicInteger()
  private val waiting = ConcurrentHashMap<Int, Invocation>()

  fun open(): Invocation {
    val id = nextId.getAndIncrement()
    val invocation = Invocation(id) { waiting.remove(id) }
    waiting[id] = invocation
    return invocation
  }

  /** Hands [call] to the thread waiting on [id]; false when none does. */
  fun offer(
    id: Int,
    call: NestedCall
  ): Boolean = waiting[id]?.offer(call) == true
}

/**
 * One call of the platform in flight. The thread that waits for the answer runs the app's bridge calls itself, so
 * they have its locks and its thread: handing them to another thread would deadlock against it.
 */
internal class Invocation(
  val id: Int,
  private val onClose: () -> Unit
) {
  private val calls = LinkedBlockingQueue<NestedCall>()
  private var isOpen = true

  @Synchronized
  fun offer(call: NestedCall): Boolean = isOpen && calls.add(call)

  /** The answer, or null when it failed or [timeoutMs] passed; [checkCanceled] may throw to give up. */
  fun <Value : Any> await(
    answer: CompletableFuture<Value>,
    timeoutMs: Long,
    checkCanceled: () -> Unit
  ): Value? {
    answer.whenComplete { _, _ -> close() }
    try {
      pump(answer, System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(timeoutMs), checkCanceled)
    } finally {
      close()
      generateSequence(calls::poll).forEach { it.runElsewhere() }
    }
    val hasAnswer = answer.isDone && !answer.isCompletedExceptionally
    return answer.takeIf { hasAnswer }?.getNow(null)
  }

  private fun pump(
    answer: CompletableFuture<*>,
    deadline: Long,
    checkCanceled: () -> Unit
  ) {
    var isOver = false
    while (!isOver) {
      checkCanceled()
      calls.poll(POLL_MS, TimeUnit.MILLISECONDS)?.runHere()
      val isSettled = answer.isDone && calls.isEmpty()
      isOver = isSettled || System.nanoTime() >= deadline
    }
  }

  @Synchronized
  private fun close() {
    if (!isOpen) {
      return
    }
    isOpen = false
    calls.add(Wake)
    onClose()
  }

  /** Ends the wait for the next call at once. */
  private object Wake : NestedCall {
    override fun runHere() = Unit

    override fun runElsewhere() = Unit
  }

  private companion object {
    const val POLL_MS = 10L
  }
}
