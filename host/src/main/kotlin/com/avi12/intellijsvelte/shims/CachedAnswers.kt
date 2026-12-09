package com.avi12.intellijsvelte.shims

import com.avi12.intellijsvelte.bridge.values.HandleTable
import com.avi12.intellijsvelte.json.JsonValue
import java.util.concurrent.CompletableFuture
import java.util.concurrent.ConcurrentHashMap

/** What a cached answer is for: one extension's method, asked about the same arguments. */
internal data class AnswerKey(
  val extensionId: String,
  val method: String,
  val arguments: String
)

/** What the app answered, with the objects it named: they stay readable after the app lets go of them. */
internal data class Answer(
  val json: JsonValue,
  val objects: HandleTable
)

/** The answer with its objects, taken as it arrives: the app's release of them comes after it. */
internal fun held(
  asked: CompletableFuture<JsonValue>,
  handles: HandleTable
): CompletableFuture<Answer> = asked.thenApply { Answer(it, handles.keeping(it)) }

/** The arguments of a call as a key that is the same for the same objects: values by value, objects by identity. */
internal object ArgumentKey {
  fun of(arguments: List<Any?>): String =
    arguments.joinToString("|") { given ->
      val argument = (given as? ByHandle)?.value ?: given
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
  private val values = ConcurrentHashMap<AnswerKey, Answer>()
  private val startedAt = ConcurrentHashMap<AnswerKey, Long>()
  private val running = ConcurrentHashMap.newKeySet<AnswerKey>()

  fun get(key: AnswerKey): Answer? = values[key]

  /** Starts [fetch] unless it was started less than the interval ago or is still running. */
  fun refresh(
    key: AnswerKey,
    fetch: () -> CompletableFuture<Answer>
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
