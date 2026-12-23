package com.avi12.intellijsvelte.language.documents

import com.avi12.intellijsvelte.capabilities.ProjectCapabilities
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.process.HostService
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.progress.ProgressManager
import com.intellij.openapi.project.Project
import java.util.concurrent.CompletableFuture
import java.util.concurrent.ExecutionException
import java.util.concurrent.TimeUnit
import java.util.concurrent.TimeoutException

/**
 * What an answer is valid for: the document's version, the run of the app that gave it, the refreshes of the kind (of
 * the one provider that gave it, when it is named), and how often the project got something it lacked, such as its
 * index: a provider that could not look answers nothing, which must not outlive the lack.
 */
internal data class Stamp(
  val version: Long,
  val generation: Int,
  val refreshes: Int,
  val arrivals: Int
) {
  companion object {
    fun of(
      project: Project,
      kind: LanguageKind,
      version: Long,
      provider: String? = null
    ): Stamp {
      val refreshes = provider?.let(kind::refreshesOf) ?: kind.refreshes
      return Stamp(
        version,
        generation = project.service<HostService>().generation,
        refreshes = refreshes,
        arrivals = project.service<ProjectCapabilities>().arrivals
      )
    }

    fun of(
      project: Project,
      kind: LanguageKind,
      document: Document,
      provider: String? = null
    ): Stamp = of(project, kind, document.modificationStamp, provider)
  }
}

/** A file and the provider asked about it: what an answer is cached under. */
internal data class ProviderKey(
  val path: String,
  val provider: String
)

/** The one way the host asks the app about a document, whatever the language feature. */
internal object NodeQuery {
  private const val POLL_MS = 10L

  /** Asks one provider; the app is started when it was not. Any thread, never waits. */
  fun ask(
    project: Project,
    kind: LanguageKind,
    spec: ProviderSpec,
    snapshot: DocumentSnapshot,
    offset: Int? = null
  ): CompletableFuture<JsonValue> = request(project, kind.messageType, snapshot.toRequest(spec.provider, offset))

  /** Sends any question about a provider; the app is started when it was not. Any thread, never waits. */
  fun request(
    project: Project,
    messageType: String,
    data: JsonValue
  ): CompletableFuture<JsonValue> {
    val host = project.service<HostService>()
    host.ensureStarted()
    return host.messenger.request(messageType, data)
  }

  /** The answer as [await] gives it, or, on the UI thread, only one that has already arrived. */
  fun <Value : Any> arrived(
    answer: CompletableFuture<Value>,
    isOnUiThread: Boolean,
    timeoutMs: Long
  ): Value? {
    if (!isOnUiThread) {
      return await(answer, timeoutMs)
    }
    val hasAnswer = answer.isDone && !answer.isCompletedExceptionally
    return answer.takeIf { hasAnswer }?.getNow(null)
  }

  /**
   * Waits for an answer without holding up the IDE: it gives up when the caller's progress is cancelled (the user
   * typed, a write action is waiting) by throwing as `checkCanceled` does, and returns null after [timeoutMs] or
   * when the app failed to answer. Never call it on the UI thread.
   */
  fun <Value : Any> await(
    answer: CompletableFuture<Value>,
    timeoutMs: Long
  ): Value? {
    val deadline = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(timeoutMs)
    while (true) {
      ProgressManager.checkCanceled()
      try {
        return answer.get(POLL_MS, TimeUnit.MILLISECONDS)
      } catch (_: TimeoutException) {
        val isExpired = System.nanoTime() >= deadline
        if (isExpired) {
          return null
        }
      } catch (_: ExecutionException) {
        return null
      }
    }
  }
}
