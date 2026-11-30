package com.avi12.intellijsvelte.shims

import com.avi12.intellijsvelte.json.JsonValue
import java.util.concurrent.CompletableFuture
import java.util.concurrent.ConcurrentHashMap

/** What a cached answer is for: one extension's method, asked about the same arguments. */
internal data class AnswerKey(
  val extensionId: String,
  val method: String,
  val arguments: String
)

/** The arguments of a call as a key that is the same for the same objects: values by value, objects by identity. */
internal object ArgumentKey {
  fun of(arguments: List<Any?>): String =
    arguments.joinToString("|") { argument ->
      when (argument) {
        null, is String, is Number, is Boolean, is Enum<*> -> argument.toString()
        else -> System.identityHashCode(argument).toString()
      }
    }
}

/**
 * The last answer of the app per question, for methods the platform asks over and over on the UI thread: [get]
 * returns at once, and [refresh] asks again in the background, at most once per [minIntervalMs] per question.
 */
internal class CachedAnswers(
  private val minIntervalMs: Long = MIN_INTERVAL_MS,
  private val clock: () -> Long = System::nanoTime
) {
  private val values = ConcurrentHashMap<AnswerKey, JsonValue>()
  private val startedAt = ConcurrentHashMap<AnswerKey, Long>()
  private val running = ConcurrentHashMap.newKeySet<AnswerKey>()

  fun get(key: AnswerKey): JsonValue? = values[key]

  /** Starts [fetch] unless it was started less than the interval ago or is still running. */
  fun refresh(
    key: AnswerKey,
    fetch: () -> CompletableFuture<JsonValue>
  ) {
    val now = clock()
    val last = startedAt[key]
    val isRecent = last != null && now - last < minIntervalMs * NANOS_PER_MS
    val isSkipped = isRecent || !running.add(key)
    if (isSkipped) {
      return
    }

    startedAt[key] = now
    val asked = runCatching(fetch).getOrNull()
    val hasFailed = asked == null
    if (hasFailed) {
      running.remove(key)
      return
    }

    asked.whenComplete { value, _ ->
      val hasValue = value != null
      if (hasValue) {
        values[key] = value
      }
      running.remove(key)
    }
  }

  private companion object {
    const val MIN_INTERVAL_MS = 1000L
    const val NANOS_PER_MS = 1_000_000L
  }
}
