package com.avi12.intellijsvelte.bridge.call

import com.avi12.intellijsvelte.bridge.BridgeFailure
import com.avi12.intellijsvelte.bridge.describeCallFailure
import com.avi12.intellijsvelte.bridge.values.ValueEncoder
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive

/** Runs a block on one of the platform's threads and returns what it computed; the one place that knows them. */
internal interface ThreadRunner {
  suspend fun <Result> run(
    thread: ThreadChoice,
    block: () -> Result
  ): Result
}

/**
 * Runs a batch of calls in order: later calls may reference earlier results, consecutive calls on the same thread
 * share one hop to it, and a call that fails ends the batch with the reason, the member and the position.
 */
internal class CallRunner(
  private val engine: CallEngine,
  private val encoder: ValueEncoder,
  private val threads: ThreadRunner
) {
  suspend fun run(specs: List<CallSpec>): List<JsonValue> {
    val results = ArrayList<Any?>(specs.size)
    val answers = ArrayList<JsonValue>(specs.size)
    var position = 0
    var thread = ThreadChoice.BACKGROUND

    fun hasSpec() = position < specs.size
    while (hasSpec()) {
      currentCoroutineContext().ensureActive()
      thread = specs[position].thread ?: engine.suggestedThread(specs[position]) ?: thread
      val end = chunkEnd(specs, position, thread)
      val chunk = specs.subList(position, end)
      val first = position
      val done =
        threads.run(thread) {
          chunk.mapIndexed {
            index,
            spec
            ->
            callOne(spec, first + index, specs.size, results)
          }
        }
      answers += done
      position = end
    }
    return answers
  }

  fun threadOf(spec: CallSpec): ThreadChoice = spec.thread ?: engine.suggestedThread(spec) ?: ThreadChoice.BACKGROUND

  /** [run] on the current thread, which [on] gives the lock each call's thread choice asks for. */
  fun runHere(
    specs: List<CallSpec>,
    on: (ThreadChoice, () -> JsonValue) -> JsonValue
  ): List<JsonValue> {
    val results = ArrayList<Any?>(specs.size)
    return specs.mapIndexed { index, spec -> on(threadOf(spec)) { callOne(spec, index, specs.size, results) } }
  }

  private fun chunkEnd(
    specs: List<CallSpec>,
    start: Int,
    thread: ThreadChoice
  ): Int {
    var end = start + 1

    fun isInChunk() = end < specs.size && sameThread(specs[end], thread)
    while (isInChunk()) {
      end++
    }
    return end
  }

  private fun sameThread(
    spec: CallSpec,
    thread: ThreadChoice
  ) = (spec.thread ?: engine.suggestedThread(spec) ?: thread) == thread

  private fun callOne(
    spec: CallSpec,
    index: Int,
    count: Int,
    results: MutableList<Any?>
  ): JsonValue {
    val value =
      runCatching { engine.invoke(spec, results) }.getOrElse {
        throw BridgeFailure(failureText(it, spec, index, count), it)
      }
    results += value
    return when {
      spec.isKept -> encoder.encode(value)
      else -> JsonNull
    }
  }

  private fun failureText(
    failure: Throwable,
    spec: CallSpec,
    index: Int,
    count: Int
  ): String {
    val member = "${spec.className ?: spec.kind.wireName}#${spec.member.orEmpty()}"
    val position =
      when {
        count > 1 -> "call ${index + 1} of $count: "
        else -> ""
      }
    val hint = ThreadChoice.hintFor(failure.cause ?: failure)?.let { " ($it)" }.orEmpty()
    return position + describeCallFailure(failure, member) + hint
  }
}
