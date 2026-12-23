package com.avi12.intellijsvelte.shims

import com.avi12.intellijsvelte.bridge.values.HandleTable
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.language.RecentMap
import com.intellij.openapi.components.Service
import kotlinx.coroutines.CancellationException
import java.util.concurrent.CompletableFuture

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
  /** The project a call is marked with is not an argument, and its mark is new at each call. */
  fun of(arguments: List<Any?>): String =
    arguments.filterNot { it is OfProject }.joinToString("|") { given ->
      val argument = (given as? ByHandle)?.value ?: given
      when (argument) {
        null, is String, is Number, is Boolean, is Enum<*> -> argument.toString()
        else -> System.identityHashCode(argument).toString()
      }
    }
}

/**
 * The last answer of the app per question, for methods the platform asks over and over on the UI thread: [get]
 * returns at once, and [refresh] asks again in the background, at most once per [minIntervalMs] per question. The least
 * recently used questions are forgotten past [capacity]. Any thread; the app is never asked while the lock is held.
 */
internal class CachedAnswers(
  private val minIntervalMs: Long = MIN_INTERVAL_MS,
  capacity: Int = REMEMBERED,
  private val clock: () -> Long = System::nanoTime
) {
  private class Entry(
    val answer: Answer?,
    val askedAt: Long,
    val isPending: Boolean
  )

  private val entries = RecentMap<AnswerKey, Entry>(capacity)

  @Synchronized
  fun get(key: AnswerKey): Answer? = entries[key]?.answer

  /** Starts [fetch] unless it was started less than the interval ago or is still running. */
  fun refresh(
    key: AnswerKey,
    fetch: () -> CompletableFuture<Answer>
  ) {
    val isDue = begin(key)
    if (!isDue) {
      return
    }

    val asked =
      runCatching(fetch).getOrElse { failure ->
        end(key, null)
        if (failure is CancellationException) {
          throw failure
        }
        return
      }
    asked.whenComplete { answer, _ -> end(key, answer) }
  }

  /** Whether the question is to be asked now, which only one of the threads that want it is told. */
  @Synchronized
  private fun begin(key: AnswerKey): Boolean {
    val now = clock()
    val last = entries[key]
    val isRecent = last != null && now - last.askedAt < minIntervalMs * NANOS_PER_MS
    val isSkipped = isRecent || last?.isPending == true
    if (isSkipped) {
      return false
    }

    entries[key] = Entry(last?.answer, now, isPending = true)
    return true
  }

  /** The question is over; one that failed keeps the answer before it. */
  @Synchronized
  private fun end(
    key: AnswerKey,
    answer: Answer?
  ) {
    val asked = entries[key] ?: return
    entries[key] = Entry(answer ?: asked.answer, asked.askedAt, isPending = false)
  }

  private companion object {
    const val MIN_INTERVAL_MS = 1000L
    const val NANOS_PER_MS = 1_000_000L
    const val REMEMBERED = 512
  }
}

/**
 * The cached answers of one project's app. A question need not say which project it is about (an extension with no
 * arguments asks the same one in all of them), so each project keeps its own, and they go when it closes.
 */
@Service(Service.Level.PROJECT)
internal class ExtensionAnswers {
  val cache = CachedAnswers()
}
